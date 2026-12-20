import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { ApplicationStatusBadge, PageHeader, Pagination, Select } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDate } from '@/lib/format';
import { APPLICATION_STATUS_LABEL, options } from '@/lib/labels';
import { getPage } from '@/services/api';
import type { ApplicationStatus } from '@/types/api';
import { DataTable, SearchBox } from './Table';

interface AdminApplication {
  id: string;
  status: ApplicationStatus;
  submittedAt: string;
  updatedAt: string;
  matchScore: number | null;
  vacancy: { id: string; title: string; company: { name: string } };
  profile: { user: { firstName: string; lastName: string; email: string } };
}

/** Read-only oversight: admins can see the flow of applications but documents stay private to the parties. */
export function AdminApplicationsPage() {
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const dq = useDebounce(q);
  const list = useQuery({ queryKey: ['admin-applications', dq, status, page], queryFn: () => getPage<AdminApplication>('/admin/applications', { q: dq, status, page }), placeholderData: keepPreviousData });
  return (
    <>
      <PageHeader title="Applications" description="Oversight of all applications. CVs and cover letters remain private to the applicant and employer." />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Vacancy, company or applicant e-mail" />
        <Select aria-label="Status" className="w-52" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder="All statuses" options={options(APPLICATION_STATUS_LABEL)} />
      </div>
      <DataTable
        rows={list.data?.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        empty="No applications"
        columns={[
          { header: 'Applicant', cell: (a) => <><p className="font-medium">{a.profile.user.firstName} {a.profile.user.lastName}</p><p className="text-xs text-slate-500">{a.profile.user.email}</p></> },
          { header: 'Vacancy', cell: (a) => <><p>{a.vacancy.title}</p><p className="text-xs text-slate-500">{a.vacancy.company.name}</p></> },
          { header: 'Submitted', cell: (a) => formatDate(a.submittedAt) },
          { header: 'Match', cell: (a) => (a.matchScore != null ? `${Math.round(a.matchScore)}%` : '—') },
          { header: 'Status', cell: (a) => <ApplicationStatusBadge status={a.status} /> },
        ]}
      />
      <Pagination meta={list.data?.meta} onPage={setPage} />
    </>
  );
}
