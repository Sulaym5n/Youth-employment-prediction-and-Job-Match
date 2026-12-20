import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Users } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { MatchRing } from '@/components/MatchScore';
import { ApplicationStatusBadge, Badge, Card, EmptyState, ErrorState, LoadingBlock, PageHeader, Pagination, Select, Tabs } from '@/components/ui';
import { timeAgo } from '@/lib/format';
import { EDUCATION_LABEL, REGION_LABEL } from '@/lib/labels';
import { getPage } from '@/services/api';
import type { ApplicationStatus, EmployerApplicationSummary, EmployerVacancy } from '@/types/api';

export function ApplicantsPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') ?? '') as '' | ApplicationStatus;
  const vacancyId = params.get('vacancyId') ?? '';
  const sort = params.get('sort') ?? 'newest';
  const page = Number(params.get('page') ?? 1);
  const set = (k: string, v: string) => setParams((p) => { if (v) p.set(k, v); else p.delete(k); if (k !== 'page') p.delete('page'); return p; });

  const vacancies = useQuery({ queryKey: ['employer-vacancies', 'all-for-filter'], queryFn: () => getPage<EmployerVacancy>('/employer/jobs', { pageSize: 100 }) });
  const apps = useQuery({
    queryKey: ['employer-applications', status, vacancyId, sort, page],
    queryFn: () => getPage<EmployerApplicationSummary>('/employer/applications', { status, vacancyId, sort, page, pageSize: 20 }),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <PageHeader
        title="Applicants"
        description="Review applications, shortlist candidates and schedule interviews."
        actions={
          <>
            <Select aria-label="Vacancy" value={vacancyId} onChange={(e) => set('vacancyId', e.target.value)} options={(vacancies.data?.data ?? []).map((v) => ({ value: v.id, label: v.title }))} placeholder="All vacancies" wrapperClassName="w-56" />
            <Select aria-label="Sort" value={sort} onChange={(e) => set('sort', e.target.value === 'newest' ? '' : e.target.value)} options={[{ value: 'newest', label: 'Newest first' }, { value: 'match', label: 'Highest match first' }]} wrapperClassName="w-48" />
          </>
        }
      />
      <Tabs
        value={status}
        onChange={(v) => set('status', v)}
        tabs={[
          { value: '', label: 'All' },
          { value: 'SUBMITTED', label: 'New' },
          { value: 'UNDER_REVIEW', label: 'Under review' },
          { value: 'SHORTLISTED', label: 'Shortlisted' },
          { value: 'INTERVIEW_SCHEDULED', label: 'Interview' },
          { value: 'ACCEPTED', label: 'Accepted' },
          { value: 'REJECTED', label: 'Rejected' },
        ]}
      />
      <p className="mb-4 text-xs text-slate-500">Match scores indicate profile similarity only. Review each applicant yourself — nobody is rejected automatically.</p>
      {apps.isLoading && <LoadingBlock />}
      {apps.isError && <ErrorState error={apps.error} onRetry={() => apps.refetch()} />}
      {apps.data?.data.length === 0 && <EmptyState icon={<Users className="h-6 w-6" />} title="No applicants yet" description="Applications will appear here as job seekers apply." />}
      {apps.data && apps.data.data.length > 0 && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {apps.data.data.map((a) => (
            <Link key={a.id} to={`/employer/applications/${a.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50">
              {a.matchScore != null ? <MatchRing score={a.matchScore} size={44} /> : <div className="h-11 w-11 rounded-full bg-slate-100 dark:bg-slate-800" />}
              <div className="min-w-0 flex-1">
                <p className="font-medium">{a.applicant.name}</p>
                <p className="truncate text-sm text-slate-500">{a.applicant.headline ?? a.vacancy.title}</p>
                <div className="mt-1 flex flex-wrap gap-1.5 text-xs text-slate-500">
                  <span>{a.vacancy.title}</span>·<span>{a.applicant.yearsOfExperience} yrs exp.</span>
                  {a.applicant.region && <>·<span>{REGION_LABEL[a.applicant.region]}</span></>}
                  {a.applicant.highestEducationLevel && <>·<span>{EDUCATION_LABEL[a.applicant.highestEducationLevel]}</span></>}
                </div>
                {a.applicant.topSkills.length > 0 && <div className="mt-1.5 flex flex-wrap gap-1">{a.applicant.topSkills.map((s) => <Badge key={s}>{s}</Badge>)}</div>}
              </div>
              <div className="flex flex-col items-end gap-1">
                <ApplicationStatusBadge status={a.status} />
                <span className="text-xs text-slate-500">{timeAgo(a.submittedAt)}</span>
              </div>
            </Link>
          ))}
        </Card>
      )}
      <Pagination meta={apps.data?.meta} onPage={(p) => set('page', String(p))} />
    </>
  );
}
