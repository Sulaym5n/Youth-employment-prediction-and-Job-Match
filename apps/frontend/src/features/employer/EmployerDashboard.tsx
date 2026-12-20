import { useQuery } from '@tanstack/react-query';
import { Briefcase, CalendarClock, FileText, Plus, Users } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { ColumnChart, HBarList } from '@/components/BarChart';
import { Alert, ApplicationStatusBadge, ButtonLink, Card, CardBody, CardHeader, CompanyStatusBadge, ErrorState, LoadingBlock, PageHeader, StatCard } from '@/components/ui';
import { formatDate, formatDateTime, timeAgo } from '@/lib/format';
import { APPLICATION_STATUS_LABEL } from '@/lib/labels';
import { get } from '@/services/api';
import type { ApplicationStatus, CompanyStatus, InterviewMode, VacancyStatus } from '@/types/api';

interface Dashboard {
  company: { id: string; name: string; status: CompanyStatus; statusReason: string | null; hasLogo: boolean };
  vacancyCounts: Record<VacancyStatus, number>;
  applicationCounts: Record<ApplicationStatus, number>;
  totalApplications: number;
  recentApplications: { id: string; status: ApplicationStatus; submittedAt: string; matchScore: number | null; vacancy: { id: string; title: string }; applicantName: string }[];
  topVacancies: { id: string; title: string; views: number; deadline: string | null; applications: number }[];
  applicationsLast30Days: { date: string; count: number }[];
  upcomingInterviews: { id: string; scheduledAt: string; mode: InterviewMode; applicationId: string; vacancyTitle: string; applicantName: string }[];
}

export function CompanyStatusNotice({ status, reason }: { status: CompanyStatus; reason: string | null }) {
  if (status === 'APPROVED') return null;
  if (status === 'PENDING') return <Alert tone="info" className="mb-6" title="Your company is awaiting approval">An administrator is reviewing your registration. You can prepare vacancy drafts now and publish them once approved. Completing your company profile speeds this up.</Alert>;
  if (status === 'REJECTED') return <Alert tone="error" className="mb-6" title="Your company registration was not approved">{reason} — update your <Link to="/employer/company" className="underline">company profile</Link> to resubmit it for review.</Alert>;
  return <Alert tone="error" className="mb-6" title="Your company account is suspended">{reason} Your vacancies are hidden from job seekers. Contact support for help.</Alert>;
}

export function EmployerDashboard() {
  const [params] = useSearchParams();
  const d = useQuery({ queryKey: ['employer-dashboard'], queryFn: () => get<Dashboard>('/employer/dashboard') });
  if (d.isLoading) return <LoadingBlock />;
  if (d.isError) return <ErrorState error={d.error} onRetry={() => d.refetch()} />;
  const data = d.data!;
  const pipeline = (Object.keys(APPLICATION_STATUS_LABEL) as ApplicationStatus[]).map((s) => ({ label: APPLICATION_STATUS_LABEL[s], value: data.applicationCounts[s] }));

  return (
    <>
      <PageHeader
        title={data.company.name}
        description={<span className="flex items-center gap-2">Recruitment overview <CompanyStatusBadge status={data.company.status} /></span>}
        actions={<ButtonLink to="/employer/jobs/new" icon={<Plus className="h-4 w-4" />}>Post a vacancy</ButtonLink>}
      />
      {params.get('welcome') && data.company.status === 'PENDING' && <Alert tone="success" className="mb-4" title="Company registered">Thank you for registering. Add your logo and company details while we review your account.</Alert>}
      <CompanyStatusNotice status={data.company.status} reason={data.company.statusReason} />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Published vacancies" value={data.vacancyCounts.PUBLISHED} icon={<Briefcase className="h-5 w-5" />} hint={`${data.vacancyCounts.DRAFT} drafts · ${data.vacancyCounts.CLOSED} closed`} />
        <StatCard label="Total applications" value={data.totalApplications} icon={<FileText className="h-5 w-5" />} tone="blue" />
        <StatCard label="Shortlisted" value={data.applicationCounts.SHORTLISTED} icon={<Users className="h-5 w-5" />} tone="amber" />
        <StatCard label="Upcoming interviews" value={data.upcomingInterviews.length} icon={<CalendarClock className="h-5 w-5" />} tone="slate" />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Applications in the last 30 days" />
          <CardBody><ColumnChart data={data.applicationsLast30Days.map((x) => ({ label: formatDate(x.date), value: x.count }))} label="Applications per day over the last 30 days" /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Recruitment pipeline" />
          <CardBody><HBarList data={pipeline} /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Recent applicants" action={<Link to="/employer/applications" className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">View all</Link>} />
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.recentApplications.length === 0 && <p className="p-5 text-sm text-slate-500">No applications yet.</p>}
            {data.recentApplications.map((a) => (
              <Link key={a.id} to={`/employer/applications/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{a.applicantName}</p>
                  <p className="truncate text-xs text-slate-500">{a.vacancy.title} · {timeAgo(a.submittedAt)}</p>
                </div>
                <ApplicationStatusBadge status={a.status} />
              </Link>
            ))}
          </div>
        </Card>
        <Card>
          <CardHeader title="Top vacancies" />
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {data.topVacancies.length === 0 && <p className="p-5 text-sm text-slate-500">No published vacancies.</p>}
            {data.topVacancies.map((v) => (
              <Link key={v.id} to={`/employer/applications?vacancyId=${v.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{v.title}</p>
                  <p className="text-xs text-slate-500">{v.views} views · closes {v.deadline ? formatDate(v.deadline) : 'when filled'}</p>
                </div>
                <span className="text-sm font-semibold">{v.applications} applicants</span>
              </Link>
            ))}
          </div>
        </Card>
        {data.upcomingInterviews.length > 0 && (
          <Card className="lg:col-span-2">
            <CardHeader title="Upcoming interviews" />
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {data.upcomingInterviews.map((i) => (
                <Link key={i.id} to={`/employer/applications/${i.applicationId}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50">
                  <span className="text-sm"><strong>{i.applicantName}</strong> — {i.vacancyTitle}</span>
                  <span className="text-sm text-slate-600 dark:text-slate-400">{formatDateTime(i.scheduledAt)}</span>
                </Link>
              ))}
            </div>
          </Card>
        )}
      </div>
    </>
  );
}
