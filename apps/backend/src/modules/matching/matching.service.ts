import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { MatchResult, Prisma, SkillImportance } from '@prisma/client';
import { PrismaService } from '../../database/prisma.service';
import { MlClientService } from '../../integrations/ml/ml-client.service';
import { MlProfileInput, MlVacancyInput } from '../../integrations/ml/ml.types';
import { PROFILE_INCLUDE, FullProfile } from '../job-seekers/job-seekers.service';
import { publiclyVisibleWhere } from '../vacancies/vacancies.service';
import { PUBLIC_VACANCY_INCLUDE, toVacancySummary, VacancyWithRelations } from '../vacancies/vacancy.mapper';

const CANDIDATE_POOL = 300;

export const MATCH_DISCLAIMER =
  'The match score measures how similar your profile is to the vacancy. It is not a prediction of being hired and is never used to reject applicants.';

@Injectable()
export class MatchingService {
  private readonly logger = new Logger(MatchingService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ml: MlClientService,
  ) {}

  /** Recommended jobs for a job seeker, best matches first. */
  async recommendations(userId: string, limit: number, minScore = 0) {
    const profile = await this.loadProfile(userId);
    const vacancies = await this.prisma.vacancy.findMany({
      where: publiclyVisibleWhere(),
      include: PUBLIC_VACANCY_INCLUDE,
      orderBy: { publishedAt: 'desc' },
      take: CANDIDATE_POOL,
    });
    if (vacancies.length === 0) return { disclaimer: MATCH_DISCLAIMER, items: [] };

    const results = await this.ensureMatches(profile, vacancies);
    const byId = new Map(vacancies.map((v) => [v.id, v]));
    const items = results
      .filter((r) => r.score >= minScore)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit)
      .map((r) => ({ match: presentMatch(r), vacancy: toVacancySummary(byId.get(r.vacancyId)!) }));
    return { disclaimer: MATCH_DISCLAIMER, items };
  }

  /** Match between the current job seeker and a single (public) vacancy. */
  async matchForVacancy(userId: string, vacancyId: string) {
    const profile = await this.loadProfile(userId);
    const vacancy = await this.prisma.vacancy.findFirst({ where: { id: vacancyId, ...publiclyVisibleWhere() }, include: PUBLIC_VACANCY_INCLUDE });
    if (!vacancy) throw new NotFoundException('Job not found');
    const [result] = await this.ensureMatches(profile, [vacancy]);
    return { disclaimer: MATCH_DISCLAIMER, match: presentMatch(result) };
  }

  /** Match of an applicant against a vacancy, for the employer view (any vacancy status). */
  async matchForApplicant(profileId: string, vacancyId: string) {
    const profile = await this.prisma.jobSeekerProfile.findUniqueOrThrow({ where: { id: profileId }, include: PROFILE_INCLUDE });
    const vacancy = await this.prisma.vacancy.findUniqueOrThrow({ where: { id: vacancyId }, include: PUBLIC_VACANCY_INCLUDE });
    const [result] = await this.ensureMatches(profile, [vacancy]);
    return presentMatch(result);
  }

  /** Best-effort score snapshot for an application; never blocks applying. */
  async trySnapshotScore(profileId: string, vacancyId: string): Promise<number | null> {
    try {
      return (await this.matchForApplicant(profileId, vacancyId)).score;
    } catch (err) {
      this.logger.warn(`Match snapshot unavailable: ${(err as Error).message}`);
      return null;
    }
  }

  // ------------------------------------------------------------------------

  private async loadProfile(userId: string): Promise<FullProfile> {
    const profile = await this.prisma.jobSeekerProfile.findUnique({ where: { userId }, include: PROFILE_INCLUDE });
    if (!profile) throw new NotFoundException('Job seeker profile not found');
    return profile;
  }

  /**
   * Returns a match for every vacancy, reusing cached results that are newer
   * than both the profile and the vacancy, and computing the rest in one
   * batch call to the ML service.
   */
  private async ensureMatches(profile: FullProfile, vacancies: VacancyWithRelations[]): Promise<MatchResult[]> {
    const cached = await this.prisma.matchResult.findMany({
      where: { profileId: profile.id, vacancyId: { in: vacancies.map((v) => v.id) } },
    });
    const cacheById = new Map(cached.map((c) => [c.vacancyId, c]));
    const fresh: MatchResult[] = [];
    const stale: VacancyWithRelations[] = [];
    for (const v of vacancies) {
      const c = cacheById.get(v.id);
      if (c && c.calculatedAt >= profile.updatedAt && c.calculatedAt >= v.updatedAt) fresh.push(c);
      else stale.push(v);
    }
    if (stale.length === 0) return fresh;

    const response = await this.ml.calculateMatches(toProfileInput(profile), stale.map(toVacancyInput));
    const computed: MatchResult[] = [];
    for (const r of response.results) {
      const data = {
        score: r.score,
        matchedSkills: r.matched_skills,
        missingSkills: r.missing_skills,
        explanation: r.explanation,
        breakdown: r.breakdown as Prisma.InputJsonValue,
        engineVersion: response.engine_version,
        calculatedAt: new Date(r.calculated_at),
      };
      computed.push(
        await this.prisma.matchResult.upsert({
          where: { profileId_vacancyId: { profileId: profile.id, vacancyId: r.vacancy_id } },
          create: { profileId: profile.id, vacancyId: r.vacancy_id, ...data },
          update: data,
        }),
      );
    }
    return [...fresh, ...computed];
  }
}

export function toProfileInput(p: FullProfile): MlProfileInput {
  return {
    id: p.id,
    headline: p.headline,
    summary: p.summary,
    skills: p.skills.map((s) => s.skill.name),
    education_level: p.highestEducationLevel ?? maxEducation(p.educations.map((e) => e.level)),
    years_of_experience: p.yearsOfExperience,
    experience_titles: p.experiences.map((e) => [e.jobTitle, e.description].filter(Boolean).join('. ')),
    region: p.region,
    preferred_regions: p.preferredRegions,
    preferred_category_ids: p.preferredCategories.map((c) => c.categoryId),
    willing_to_relocate: p.willingToRelocate,
    credentials: [
      ...p.certifications.map((c) => c.name),
      ...p.educations.map((e) => [e.qualification, e.fieldOfStudy].filter(Boolean).join(' ')).filter(Boolean),
    ],
  };
}

export function toVacancyInput(v: VacancyWithRelations): MlVacancyInput {
  return {
    id: v.id,
    title: v.title,
    description: [v.description, v.responsibilities, ...v.mandatoryRequirements].filter(Boolean).join('\n'),
    category_id: v.categoryId,
    category_name: v.category?.name ?? null,
    required_skills: v.skills.filter((s) => s.importance === SkillImportance.REQUIRED).map((s) => s.skill.name),
    preferred_skills: v.skills.filter((s) => s.importance === SkillImportance.PREFERRED).map((s) => s.skill.name),
    education_requirement: v.educationRequirement,
    education_requirement_mandatory: v.educationRequirementMandatory,
    min_experience_years: v.minExperienceYears,
    region: v.region,
    is_remote: v.isRemote,
    job_type: v.jobType,
  };
}

const EDUCATION_ORDER = ['NONE', 'NON_FORMAL', 'MADRASSA', 'PRIMARY', 'LOWER_SECONDARY', 'UPPER_SECONDARY', 'VOCATIONAL', 'DIPLOMA', 'HIGHER_DIPLOMA', 'BACHELORS', 'MASTERS', 'DOCTORATE'];

function maxEducation(levels: string[]): string | null {
  if (!levels.length) return null;
  return levels.reduce((a, b) => (EDUCATION_ORDER.indexOf(b) > EDUCATION_ORDER.indexOf(a) ? b : a));
}

export function presentMatch(r: MatchResult) {
  return {
    vacancyId: r.vacancyId,
    score: r.score,
    matchedSkills: r.matchedSkills,
    missingSkills: r.missingSkills,
    explanation: r.explanation,
    breakdown: r.breakdown,
    engineVersion: r.engineVersion,
    calculatedAt: r.calculatedAt,
  };
}
