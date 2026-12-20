import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, CompanyStatusBadge, Modal, PageHeader, Pagination, Tabs, Textarea, useToast } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDate } from '@/lib/format';
import { REGION_LABEL } from '@/lib/labels';
import { errorMessage, get, getPage, patch } from '@/services/api';
import type { Company, CompanyStatus, Region } from '@/types/api';
import { DataTable, SearchBox } from './Table';

interface AdminCompany extends Company {
  owner: { id: string; email: string; firstName: string; lastName: string; status: string };
  _count: { vacancies: number };
}

export function EmployersPage() {
  const [params, setParams] = useSearchParams();
  const status = (params.get('status') ?? '') as '' | CompanyStatus;
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string | null>(null);
  const dq = useDebounce(q);
  const list = useQuery({ queryKey: ['admin-companies', status, dq, page], queryFn: () => getPage<AdminCompany>('/admin/companies', { status, q: dq, page }), placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader title="Employers" description="Review, approve and suspend employer companies." actions={<SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search company or email" />} />
      <Tabs value={status} onChange={(v) => { setParams(v ? { status: v } : {}); setPage(1); }} tabs={[{ value: '', label: 'All' }, { value: 'PENDING', label: 'Pending' }, { value: 'APPROVED', label: 'Approved' }, { value: 'REJECTED', label: 'Rejected' }, { value: 'SUSPENDED', label: 'Suspended' }]} />
      <DataTable
        rows={list.data?.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        empty="No companies found"
        columns={[
          { header: 'Company', cell: (c) => <button className="text-left font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => setSelected(c.id)}>{c.name}</button> },
          { header: 'Contact', cell: (c) => <><p>{c.owner.firstName} {c.owner.lastName}</p><p className="text-xs text-slate-500">{c.owner.email}</p></> },
          { header: 'Region', cell: (c) => (c.region ? REGION_LABEL[c.region as Region] : '—') },
          { header: 'Vacancies', cell: (c) => c._count.vacancies },
          { header: 'Registered', cell: (c) => formatDate(c.createdAt) },
          { header: 'Status', cell: (c) => <CompanyStatusBadge status={c.status} /> },
          { header: '', cell: (c) => <Button size="sm" variant="outline" onClick={() => setSelected(c.id)}>Review</Button> },
        ]}
      />
      <Pagination meta={list.data?.meta} onPage={setPage} />
      {selected && <CompanyReviewModal id={selected} onClose={() => setSelected(null)} />}
    </>
  );
}

interface CompanyDetail extends Company {
  owner: { email: string; firstName: string; lastName: string; phone: string | null; emailVerifiedAt: string | null; createdAt: string };
  reviewedBy: { email: string } | null;
  vacancies: { id: string; title: string; status: string; createdAt: string }[];
}

function CompanyReviewModal({ id, onClose }: { id: string; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [reason, setReason] = useState('');
  const c = useQuery({ queryKey: ['admin-company', id], queryFn: () => get<CompanyDetail>(`/admin/companies/${id}`) });
  const setStatus = useMutation({
    mutationFn: (status: CompanyStatus) => patch(`/admin/companies/${id}/status`, { status, ...(reason.trim() ? { reason: reason.trim() } : {}) }),
    onSuccess: (_d, s) => {
      qc.invalidateQueries({ queryKey: ['admin-companies'] });
      qc.invalidateQueries({ queryKey: ['admin-company', id] });
      qc.invalidateQueries({ queryKey: ['admin-dashboard'] });
      toast.success(`Company ${s.toLowerCase()}`);
      onClose();
    },
  });
  const d = c.data;
  return (
    <Modal open onClose={onClose} size="lg" title={d?.name ?? 'Company'} description={d && <CompanyStatusBadge status={d.status} />}>
      {c.isLoading && <p className="text-sm">Loading…</p>}
      {d && (
        <div className="space-y-4 text-sm">
          <dl className="grid gap-x-6 gap-y-2 sm:grid-cols-2">
            {[
              ['Contact person', `${d.owner.firstName} ${d.owner.lastName}`],
              ['Account email', `${d.owner.email}${d.owner.emailVerifiedAt ? ' (verified)' : ' (not verified)'}`],
              ['Phone', d.phone ?? d.owner.phone ?? '—'],
              ['Registration no.', d.registrationNumber ?? '—'],
              ['Industry', d.industry ?? '—'],
              ['Region', d.region ? REGION_LABEL[d.region] : '—'],
              ['Website', d.website ?? '—'],
              ['Address', d.address ?? '—'],
              ['Registered', formatDate(d.createdAt)],
              ['Last review', d.reviewedAt ? `${formatDate(d.reviewedAt)} by ${d.reviewedBy?.email ?? 'unknown'}` : 'Never'],
            ].map(([k, v]) => (
              <div key={k}><dt className="text-xs text-slate-500">{k}</dt><dd className="break-words">{v}</dd></div>
            ))}
          </dl>
          {d.description && <p className="whitespace-pre-line rounded-lg bg-slate-50 p-3 dark:bg-slate-800">{d.description}</p>}
          {d.statusReason && <Alert tone="warning">Previous reason: {d.statusReason}</Alert>}
          {setStatus.isError && <Alert tone="error">{errorMessage(setStatus.error)}</Alert>}
          <Textarea label="Reason (required to reject or suspend; shared with the employer)" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} />
          <div className="flex flex-wrap justify-end gap-2">
            {d.status !== 'APPROVED' && <Button variant="success" loading={setStatus.isPending && setStatus.variables === 'APPROVED'} onClick={() => setStatus.mutate('APPROVED')}>{d.status === 'SUSPENDED' ? 'Lift suspension' : 'Approve'}</Button>}
            {d.status === 'PENDING' && <Button variant="outline" disabled={!reason.trim()} loading={setStatus.isPending && setStatus.variables === 'REJECTED'} onClick={() => setStatus.mutate('REJECTED')}>Reject</Button>}
            {d.status !== 'SUSPENDED' && d.status !== 'PENDING' && <Button variant="danger" disabled={!reason.trim()} loading={setStatus.isPending && setStatus.variables === 'SUSPENDED'} onClick={() => setStatus.mutate('SUSPENDED')}>Suspend</Button>}
          </div>
        </div>
      )}
    </Modal>
  );
}
