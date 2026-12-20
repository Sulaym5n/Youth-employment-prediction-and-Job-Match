import type { ReactNode } from 'react';
import { cn } from '@/lib/format';
import { APPLICATION_STATUS_LABEL, COMPANY_STATUS_LABEL, VACANCY_STATUS_LABEL } from '@/lib/labels';
import type { ApplicationStatus, CompanyStatus, VacancyStatus } from '@/types/api';

export type Tone = 'slate' | 'brand' | 'blue' | 'amber' | 'red' | 'violet' | 'emerald';

const tones: Record<Tone, string> = {
  slate: 'bg-slate-100 text-slate-700 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-slate-700',
  brand: 'bg-brand-50 text-brand-700 ring-brand-200 dark:bg-brand-950 dark:text-brand-300 dark:ring-brand-800',
  blue: 'bg-blue-50 text-blue-700 ring-blue-200 dark:bg-blue-950 dark:text-blue-300 dark:ring-blue-900',
  amber: 'bg-amber-50 text-amber-800 ring-amber-200 dark:bg-amber-950 dark:text-amber-300 dark:ring-amber-900',
  red: 'bg-red-50 text-red-700 ring-red-200 dark:bg-red-950 dark:text-red-300 dark:ring-red-900',
  violet: 'bg-violet-50 text-violet-700 ring-violet-200 dark:bg-violet-950 dark:text-violet-300 dark:ring-violet-900',
  emerald: 'bg-emerald-50 text-emerald-700 ring-emerald-200 dark:bg-emerald-950 dark:text-emerald-300 dark:ring-emerald-900',
};

export function Badge({ tone = 'slate', children, className, icon }: { tone?: Tone; children: ReactNode; className?: string; icon?: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset', tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

const APP_TONE: Record<ApplicationStatus, Tone> = {
  SUBMITTED: 'slate',
  UNDER_REVIEW: 'blue',
  SHORTLISTED: 'violet',
  INTERVIEW_SCHEDULED: 'amber',
  ACCEPTED: 'emerald',
  REJECTED: 'red',
  WITHDRAWN: 'slate',
};
export const ApplicationStatusBadge = ({ status }: { status: ApplicationStatus }) => <Badge tone={APP_TONE[status]}>{APPLICATION_STATUS_LABEL[status]}</Badge>;

const VAC_TONE: Record<VacancyStatus, Tone> = { DRAFT: 'slate', PUBLISHED: 'emerald', CLOSED: 'amber', REMOVED: 'red' };
export const VacancyStatusBadge = ({ status }: { status: VacancyStatus }) => <Badge tone={VAC_TONE[status]}>{VACANCY_STATUS_LABEL[status]}</Badge>;

const COMPANY_TONE: Record<CompanyStatus, Tone> = { PENDING: 'amber', APPROVED: 'emerald', REJECTED: 'red', SUSPENDED: 'red' };
export const CompanyStatusBadge = ({ status }: { status: CompanyStatus }) => <Badge tone={COMPANY_TONE[status]}>{COMPANY_STATUS_LABEL[status]}</Badge>;
