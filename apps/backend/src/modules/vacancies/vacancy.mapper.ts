import { Prisma, SkillImportance } from '@prisma/client';

export const PUBLIC_VACANCY_INCLUDE = {
  company: { select: { id: true, name: true, logoFileId: true, region: true, industry: true, status: true } },
  category: { select: { id: true, name: true, slug: true } },
  skills: { include: { skill: { select: { id: true, name: true, type: true } } } },
} satisfies Prisma.VacancyInclude;

export type VacancyWithRelations = Prisma.VacancyGetPayload<{ include: typeof PUBLIC_VACANCY_INCLUDE }>;

/** Public representation of a vacancy: no internal moderation fields. */
export function toVacancySummary(v: VacancyWithRelations) {
  return {
    id: v.id,
    title: v.title,
    description: v.description,
    responsibilities: v.responsibilities,
    region: v.region,
    location: v.location,
    isRemote: v.isRemote,
    employmentType: v.employmentType,
    jobType: v.jobType,
    mandatoryRequirements: v.mandatoryRequirements,
    educationRequirement: v.educationRequirement,
    educationRequirementMandatory: v.educationRequirementMandatory,
    minExperienceYears: v.minExperienceYears,
    salaryMin: v.salaryMin,
    salaryMax: v.salaryMax,
    salaryCurrency: v.salaryCurrency,
    salaryPeriod: v.salaryPeriod,
    positions: v.positions,
    applicationDeadline: v.applicationDeadline,
    applicationMethod: v.applicationMethod,
    externalApplicationUrl: v.externalApplicationUrl,
    status: v.status,
    publishedAt: v.publishedAt,
    createdAt: v.createdAt,
    updatedAt: v.updatedAt,
    category: v.category,
    company: {
      id: v.company.id,
      name: v.company.name,
      region: v.company.region,
      industry: v.company.industry,
      hasLogo: !!v.company.logoFileId,
    },
    requiredSkills: v.skills.filter((s) => s.importance === SkillImportance.REQUIRED).map((s) => s.skill.name),
    preferredSkills: v.skills.filter((s) => s.importance === SkillImportance.PREFERRED).map((s) => s.skill.name),
  };
}

export type VacancySummary = ReturnType<typeof toVacancySummary>;
