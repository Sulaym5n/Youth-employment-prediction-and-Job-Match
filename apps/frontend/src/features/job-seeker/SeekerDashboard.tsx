import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bookmark, CalendarClock, ClipboardList, Sparkles, TrendingUp } from 'lucide-react';
import { Link } from 'react-router-dom';
import { JobCard } from '@/components/JobCard';
import { ApplicationStatusBadge, Alert, ButtonLink, Card, CardBody, CardHeader, EmptyState, ErrorState, PageHeader, ProgressBar, Skeleton, StatCard } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { formatDateTime, timeAgo } from '@/lib/format';
import { getPage, get, errorMessage } from '@/services/api';
import type { SeekerApplicationSummary } from '@/types/api';
import { useProfile, useRecommendations } from './hooks';

export function SeekerDashboard() {
  const { user } = useAuth();
  const profile = useProfile();
  const recs = useRecommendations(4);
  const apps = useQuery({ queryKey: ['applications', 'recent'], queryFn: () => getPage<SeekerApplicationSummary>('/job-seekers/me/applications', { pageSize: 5 }) });
  const saved = useQuery({ queryKey: ['saved-jobs'], queryFn: () => get<unknown[]>('/job-seekers/me/saved-jobs') });

  const completion = profile.data?.completion;
  const interviews = apps.data?.data.filter((a) => a.nextInterview) ?? [];

  return (
    <>
      <PageHeader title={`Welcome, ${user?.firstName}`} description="Here is what is happening with your job search." actions={<ButtonLink to="/jobs" variant="outline">Browse all jobs</ButtonLink>} />

      {completion && completion.percentage < 100 && (
        <Card className="mb-6">
          <CardBody className="flex flex-col gap-4 md:flex-row md:items-center">
            <div className="flex-1">
              <p className="font-semibold">Your profile is {completion.percentage}% complete</p>
              <ProgressBar value={completion.percentage} className="mt-2" tone={completion.percentage < 50 ? 'amber' : 'brand'} />
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">Next: {completion.missing.slice(0, 2).join(' · ')}. Complete profiles get better matches.</p>
            </div>
            <ButtonLink to="/seeker/profile">Complete profile</ButtonLink>
          </CardBody>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Applications" value={apps.data?.meta.total ?? '—'} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Upcoming interviews" value={apps.data ? interviews.length : '—'} icon={<CalendarClock className="h-5 w-5" />} tone="amber" />
        <StatCard label="Saved jobs" value={saved.data?.length ?? '—'} icon={<Bookmark className="h-5 w-5" />} tone="blue" />
        <StatCard label="Profile completion" value={completion ? `${completion.percentage}%` : '—'} icon={<TrendingUp className="h-5 w-5" />} tone="slate" />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <Card>
          <CardHeader title={<span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand-600" />Recommended for you</span>} action={<Link to="/seeker/recommendations" className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">See all</Link>} />
          <CardBody className="space-y-4">
            {recs.isLoading && Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-36" />)}
            {recs.isError && <Alert tone="warning">{errorMessage(recs.error, 'Recommendations are unavailable right now.')}</Alert>}
            {recs.data?.items.length === 0 && <EmptyState title="No recommendations yet" description="Add skills and preferences to your profile so we can match you with jobs." action={<ButtonLink to="/seeker/qualifications">Add skills</ButtonLink>} />}
            {recs.data?.items.map((r) => <JobCard key={r.vacancy.id} job={r.vacancy} match={r.match} />)}
          </CardBody>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader title="Recent applications" action={<Link to="/seeker/applications" className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">View all</Link>} />
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {apps.isLoading && <div className="p-5"><Skeleton className="h-16" /></div>}
              {apps.isError && <div className="p-5"><ErrorState error={apps.error} onRetry={() => apps.refetch()} /></div>}
              {apps.data?.data.length === 0 && <p className="p-5 text-sm text-slate-500">You have not applied for any jobs yet.</p>}
              {apps.data?.data.map((a) => (
                <Link key={a.id} to={`/seeker/applications/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium">{a.vacancy.title}</p>
                    <p className="truncate text-xs text-slate-500">{a.vacancy.company.name} · {timeAgo(a.updatedAt)}</p>
                    {a.nextInterview && <p className="mt-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">Interview {formatDateTime(a.nextInterview.scheduledAt)}</p>}
                  </div>
                  <ApplicationStatusBadge status={a.status} />
                </Link>
              ))}
            </div>
          </Card>
          <Card className="bg-gradient-to-br from-brand-600 to-brand-800 text-white">
            <CardBody>
              <TrendingUp className="h-6 w-6" />
              <p className="mt-2 font-semibold">Employment outlook</p>
              <p className="mt-1 text-sm text-brand-100">See how people with a similar background fared in the 2018 Labour Force Survey.</p>
              <Link to="/seeker/prediction" className="mt-3 inline-flex items-center gap-1 text-sm font-semibold hover:underline">
                View outlook <ArrowRight className="h-4 w-4" />
              </Link>
            </CardBody>
          </Card>
        </div>
      </div>
    </>
  );
}
