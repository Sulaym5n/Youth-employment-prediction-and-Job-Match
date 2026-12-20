import { Banknote, Briefcase, CalendarClock, MapPin, Wifi } from 'lucide-react';
import { Link } from 'react-router-dom';
import { daysUntil, formatSalary, timeAgo } from '@/lib/format';
import { EMPLOYMENT_TYPE_LABEL, JOB_TYPE_LABEL, REGION_LABEL } from '@/lib/labels';
import type { Match, Vacancy } from '@/types/api';
import { CompanyLogo } from './CompanyLogo';
import { MatchRing } from './MatchScore';
import { Badge, Card } from './ui';

export function JobCard({ job, match, actions }: { job: Vacancy; match?: Pick<Match, 'score' | 'matchedSkills' | 'missingSkills'>; actions?: React.ReactNode }) {
  const salary = formatSalary(job);
  const days = daysUntil(job.applicationDeadline);
  return (
    <Card className="group relative p-5 transition hover:border-brand-300 hover:shadow-md dark:hover:border-brand-800">
      <div className="flex gap-4">
        <CompanyLogo company={job.company} />
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <Link to={`/jobs/${job.id}`} className="text-base font-semibold text-slate-900 after:absolute after:inset-0 hover:text-brand-700 dark:text-white dark:hover:text-brand-300">
                {job.title}
              </Link>
              <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-400">{job.company.name}</p>
            </div>
            {match && <MatchRing score={match.score} size={48} />}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-slate-600 dark:text-slate-400">
            <span className="flex items-center gap-1.5">
              {job.isRemote ? <Wifi className="h-4 w-4" /> : <MapPin className="h-4 w-4" />}
              {job.isRemote ? 'Remote' : [job.location, job.region && REGION_LABEL[job.region]].filter(Boolean).join(', ') || 'The Gambia'}
            </span>
            <span className="flex items-center gap-1.5">
              <Briefcase className="h-4 w-4" />
              {EMPLOYMENT_TYPE_LABEL[job.employmentType]}
            </span>
            {salary && (
              <span className="flex items-center gap-1.5">
                <Banknote className="h-4 w-4" />
                {salary}
              </span>
            )}
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {job.category && <Badge tone="brand">{job.category.name}</Badge>}
            <Badge>{JOB_TYPE_LABEL[job.jobType]}</Badge>
            {!job.educationRequirement && <Badge tone="emerald">No formal education required</Badge>}
            {job.minExperienceYears === 0 && <Badge tone="blue">No experience needed</Badge>}
            {match && match.missingSkills.length > 0 && <span className="text-xs text-slate-500">{match.missingSkills.length} skill{match.missingSkills.length > 1 ? 's' : ''} to develop</span>}
          </div>
          <div className="mt-3 flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>{job.publishedAt ? `Posted ${timeAgo(job.publishedAt)}` : ''}</span>
            {days !== null && (
              <span className={days <= 3 ? 'flex items-center gap-1 font-medium text-red-600' : 'flex items-center gap-1'}>
                <CalendarClock className="h-3.5 w-3.5" />
                {days <= 0 ? 'Closes today' : `Closes in ${days} day${days > 1 ? 's' : ''}`}
              </span>
            )}
          </div>
          {actions && <div className="relative z-10 mt-3 flex gap-2">{actions}</div>}
        </div>
      </div>
    </Card>
  );
}
