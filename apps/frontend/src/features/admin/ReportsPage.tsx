import { useQuery } from '@tanstack/react-query';
import { Download } from 'lucide-react';
import { useState } from 'react';
import { HBarList } from '@/components/BarChart';
import { Button, Card, CardBody, CardHeader, ErrorState, Input, LoadingBlock, PageHeader } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { APPLICATION_STATUS_LABEL, EDUCATION_LABEL, JOB_TYPE_LABEL, REGION_LABEL } from '@/lib/labels';
import { get } from '@/services/api';
import type { ApplicationStatus, EducationLevel, JobType, Region } from '@/types/api';

interface Report {
  period: { from: string; to: string };
  registrationsByRole: { role: string; count: number }[];
  vacanciesByCategory: { category: string; count: number }[];
  vacanciesByRegion: { region: string; count: number }[];
  vacanciesByJobType: { jobType: JobType; count: number }[];
  applicationsByStatus: { status: ApplicationStatus; count: number }[];
  jobSeekersByRegion: { region: string; count: number }[];
  jobSeekersByEducation: { level: string; count: number }[];
  skillsGap: { skill: string; vacanciesRequiring: number; jobSeekersWithSkill: number }[];
}

const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const regionLabel = (r: string) => REGION_LABEL[r as Region] ?? r;
const eduLabel = (l: string) => EDUCATION_LABEL[l as EducationLevel] ?? l;

export function ReportsPage() {
  const today = new Date();
  const [from, setFrom] = useState(isoDay(new Date(today.getTime() - 90 * 86400000)));
  const [to, setTo] = useState(isoDay(today));
  const r = useQuery({
    queryKey: ['admin-report', from, to],
    queryFn: () => get<Report>('/admin/reports', { from: new Date(`${from}T00:00:00Z`).toISOString(), to: new Date(`${to}T23:59:59Z`).toISOString() }),
    enabled: !!from && !!to && from <= to,
  });

  const exportCsv = () => {
    if (!r.data) return;
    const rows: (string | number)[][] = [['section', 'label', 'value', 'value2']];
    const d = r.data;
    d.registrationsByRole.forEach((x) => rows.push(['registrations', x.role, x.count, '']));
    d.vacanciesByCategory.forEach((x) => rows.push(['vacancies_by_category', x.category, x.count, '']));
    d.vacanciesByRegion.forEach((x) => rows.push(['vacancies_by_region', x.region, x.count, '']));
    d.vacanciesByJobType.forEach((x) => rows.push(['vacancies_by_job_type', x.jobType, x.count, '']));
    d.applicationsByStatus.forEach((x) => rows.push(['applications_by_status', x.status, x.count, '']));
    d.jobSeekersByRegion.forEach((x) => rows.push(['job_seekers_by_region', x.region, x.count, '']));
    d.jobSeekersByEducation.forEach((x) => rows.push(['job_seekers_by_education', x.level, x.count, '']));
    d.skillsGap.forEach((x) => rows.push(['skills_gap', x.skill, x.vacanciesRequiring, x.jobSeekersWithSkill]));
    const csv = rows.map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `labour-market-report_${from}_${to}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <>
      <PageHeader
        title="Labour-market reports"
        description="Supply (job seekers) versus demand (published vacancies). Vacancy and application figures use the selected period; job-seeker figures are current totals."
        actions={<Button variant="outline" icon={<Download className="h-4 w-4" />} disabled={!r.data} onClick={exportCsv}>Export CSV</Button>}
      />
      <div className="mb-6 flex flex-wrap items-end gap-3">
        <Input label="From" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} className="w-44" />
        <Input label="To" type="date" value={to} min={from} max={isoDay(today)} onChange={(e) => setTo(e.target.value)} className="w-44" />
      </div>
      {r.isLoading && <LoadingBlock />}
      {r.isError && <ErrorState error={r.error} onRetry={() => r.refetch()} />}
      {r.data && (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="lg:col-span-2">
            <CardHeader title="Skills gap" description={`Most-required skills in vacancies published ${formatDate(r.data.period.from)} – ${formatDate(r.data.period.to)}, against how many job seekers list them.`} />
            <CardBody>
              {r.data.skillsGap.length === 0 ? <p className="text-sm text-slate-500">No vacancies with required skills in this period.</p> : (
                <table className="min-w-full text-sm">
                  <thead><tr className="text-left text-xs uppercase text-slate-500"><th className="py-2">Skill</th><th className="py-2">Vacancies requiring</th><th className="py-2">Job seekers with skill</th></tr></thead>
                  <tbody>
                    {r.data.skillsGap.map((s) => (
                      <tr key={s.skill} className="border-t border-slate-100 dark:border-slate-800">
                        <td className="py-2 font-medium">{s.skill}</td>
                        <td className="py-2 tabular-nums">{s.vacanciesRequiring}</td>
                        <td className={`py-2 tabular-nums ${s.jobSeekersWithSkill < s.vacanciesRequiring ? 'font-semibold text-red-600' : ''}`}>{s.jobSeekersWithSkill}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardBody>
          </Card>
          <ReportCard title="New registrations by role" data={r.data.registrationsByRole.map((x) => ({ label: x.role.replace('_', ' ').toLowerCase(), value: x.count }))} />
          <ReportCard title="Applications by status" data={r.data.applicationsByStatus.map((x) => ({ label: APPLICATION_STATUS_LABEL[x.status], value: x.count }))} />
          <ReportCard title="Vacancies by category" data={r.data.vacanciesByCategory.map((x) => ({ label: x.category, value: x.count }))} />
          <ReportCard title="Vacancies by job type" data={r.data.vacanciesByJobType.map((x) => ({ label: JOB_TYPE_LABEL[x.jobType], value: x.count }))} />
          <ReportCard title="Vacancies by region" data={r.data.vacanciesByRegion.map((x) => ({ label: regionLabel(x.region), value: x.count }))} />
          <ReportCard title="Job seekers by region" tone="blue" data={r.data.jobSeekersByRegion.map((x) => ({ label: regionLabel(x.region), value: x.count }))} />
          <ReportCard title="Job seekers by highest education" tone="blue" data={r.data.jobSeekersByEducation.map((x) => ({ label: eduLabel(x.level), value: x.count }))} />
        </div>
      )}
    </>
  );
}

function ReportCard({ title, data, tone }: { title: string; data: { label: string; value: number }[]; tone?: 'brand' | 'blue' }) {
  return (
    <Card>
      <CardHeader title={title} />
      <CardBody>{data.length ? <HBarList data={[...data].sort((a, b) => b.value - a.value)} tone={tone} /> : <p className="text-sm text-slate-500">No data for this period.</p>}</CardBody>
    </Card>
  );
}
