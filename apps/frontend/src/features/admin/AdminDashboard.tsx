import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, Briefcase, Building2, FileText, Hourglass, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { ColumnChart, HBarList } from '@/components/BarChart';
import { Card, CardBody, CardHeader, ErrorState, LoadingBlock, PageHeader, StatCard } from '@/components/ui';
import { formatDate, timeAgo } from '@/lib/format';
import { APPLICATION_STATUS_LABEL } from '@/lib/labels';
import { get } from '@/services/api';
import type { ApplicationStatus, AuditEntry } from '@/types/api';

interface Dashboard {
  totals: { jobSeekers: number; employers: number; pendingCompanies: number; activeVacancies: number; applications: number; failedDeliveries: number };
  applicationsByStatus: Partial<Record<ApplicationStatus, number>>;
  registrationsLast30Days: { date: string; jobSeekers: number; employers: number }[];
  recentActivity: AuditEntry[];
}

export function AdminDashboard() {
  const d = useQuery({ queryKey: ['admin-dashboard'], queryFn: () => get<Dashboard>('/admin/dashboard'), refetchInterval: 60_000 });
  if (d.isLoading) return <LoadingBlock />;
  if (d.isError) return <ErrorState error={d.error} onRetry={() => d.refetch()} />;
  const t = d.data!.totals;
  return (
    <>
      <PageHeader title="Platform overview" description="Live statistics across the platform." />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard label="Job seekers" value={t.jobSeekers} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Employers" value={t.employers} icon={<Building2 className="h-5 w-5" />} tone="blue" />
        <Link to="/admin/employers?status=PENDING"><StatCard label="Pending approvals" value={t.pendingCompanies} icon={<Hourglass className="h-5 w-5" />} tone="amber" hint="Click to review" /></Link>
        <StatCard label="Active vacancies" value={t.activeVacancies} icon={<Briefcase className="h-5 w-5" />} tone="slate" />
        <StatCard label="Applications" value={t.applications} icon={<FileText className="h-5 w-5" />} tone="blue" />
        <Link to="/admin/notifications?status=FAILED"><StatCard label="Failed e-mails" value={t.failedDeliveries} icon={<AlertTriangle className="h-5 w-5" />} tone={t.failedDeliveries ? 'red' : 'slate'} /></Link>
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="New registrations (30 days)" description="Job seekers and employers combined" />
          <CardBody><ColumnChart data={d.data!.registrationsLast30Days.map((r) => ({ label: formatDate(r.date), value: r.jobSeekers + r.employers }))} label="Registrations per day" /></CardBody>
        </Card>
        <Card>
          <CardHeader title="Applications by status" />
          <CardBody><HBarList data={(Object.keys(APPLICATION_STATUS_LABEL) as ApplicationStatus[]).map((s) => ({ label: APPLICATION_STATUS_LABEL[s], value: d.data!.applicationsByStatus[s] ?? 0 }))} /></CardBody>
        </Card>
        <Card className="lg:col-span-2">
          <CardHeader title="Recent system activity" action={<Link to="/admin/audit" className="text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">Full audit history</Link>} />
          <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {d.data!.recentActivity.map((a) => (
              <li key={a.id} className="flex flex-wrap justify-between gap-2 px-5 py-2.5">
                <span><code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">{a.action}</code> <span className="text-slate-500">{a.actor?.email ?? 'anonymous'}</span></span>
                <span className="text-xs text-slate-500">{timeAgo(a.createdAt)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
