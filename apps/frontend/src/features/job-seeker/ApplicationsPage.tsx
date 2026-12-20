import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { ClipboardList } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CompanyLogo } from '@/components/CompanyLogo';
import { ApplicationStatusBadge, ButtonLink, Card, EmptyState, ErrorState, LoadingBlock, PageHeader, Pagination, Tabs } from '@/components/ui';
import { formatDate, formatDateTime } from '@/lib/format';
import { getPage } from '@/services/api';
import type { ApplicationStatus, SeekerApplicationSummary } from '@/types/api';

const TABS: { value: '' | ApplicationStatus; label: string }[] = [
  { value: '', label: 'All' },
  { value: 'SUBMITTED', label: 'Submitted' },
  { value: 'UNDER_REVIEW', label: 'Under review' },
  { value: 'SHORTLISTED', label: 'Shortlisted' },
  { value: 'INTERVIEW_SCHEDULED', label: 'Interview' },
  { value: 'ACCEPTED', label: 'Accepted' },
  { value: 'REJECTED', label: 'Not selected' },
];

export function ApplicationsPage() {
  const [status, setStatus] = useState<'' | ApplicationStatus>('');
  const [page, setPage] = useState(1);
  const apps = useQuery({
    queryKey: ['applications', status, page],
    queryFn: () => getPage<SeekerApplicationSummary>('/job-seekers/me/applications', { status, page, pageSize: 15 }),
    placeholderData: keepPreviousData,
  });
  return (
    <>
      <PageHeader title="My applications" description="Track every application and its current status." />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} tabs={TABS} />
      {apps.isLoading && <LoadingBlock />}
      {apps.isError && <ErrorState error={apps.error} onRetry={() => apps.refetch()} />}
      {apps.data?.data.length === 0 && <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No applications here" description="When you apply for jobs they will appear here." action={<ButtonLink to="/seeker/recommendations">See recommended jobs</ButtonLink>} />}
      {apps.data && apps.data.data.length > 0 && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {apps.data.data.map((a) => (
            <Link key={a.id} to={`/seeker/applications/${a.id}`} className="flex flex-wrap items-center gap-4 px-5 py-4 hover:bg-slate-50 dark:hover:bg-slate-800/50">
              <CompanyLogo company={a.vacancy.company} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{a.vacancy.title}</p>
                <p className="truncate text-sm text-slate-500">{a.vacancy.company.name} · Applied {formatDate(a.submittedAt)}</p>
                {a.nextInterview && <p className="text-xs font-medium text-amber-700 dark:text-amber-400">Interview: {formatDateTime(a.nextInterview.scheduledAt)}</p>}
              </div>
              {a.vacancy.status !== 'PUBLISHED' && <span className="text-xs text-slate-500">Vacancy closed</span>}
              <ApplicationStatusBadge status={a.status} />
            </Link>
          ))}
        </Card>
      )}
      <Pagination meta={apps.data?.meta} onPage={setPage} />
    </>
  );
}
