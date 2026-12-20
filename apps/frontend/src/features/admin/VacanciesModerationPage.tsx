import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, Modal, PageHeader, Pagination, Tabs, Textarea, VacancyStatusBadge, useToast } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDate } from '@/lib/format';
import { EMPLOYMENT_TYPE_LABEL, REGION_LABEL } from '@/lib/labels';
import { errorMessage, getPage, patch } from '@/services/api';
import type { CompanyStatus, EmploymentType, Region, VacancyStatus } from '@/types/api';
import { DataTable, SearchBox } from './Table';

interface AdminVacancy {
  id: string;
  title: string;
  status: VacancyStatus;
  region: Region | null;
  employmentType: EmploymentType;
  applicationDeadline: string | null;
  publishedAt: string | null;
  moderationNote: string | null;
  createdAt: string;
  company: { id: string; name: string; status: CompanyStatus };
  category: { name: string } | null;
  _count: { applications: number };
}

export function VacanciesModerationPage() {
  const [status, setStatus] = useState<'' | VacancyStatus>('PUBLISHED');
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const [target, setTarget] = useState<AdminVacancy | null>(null);
  const dq = useDebounce(q);
  const list = useQuery({ queryKey: ['admin-vacancies', status, dq, page], queryFn: () => getPage<AdminVacancy>('/admin/vacancies', { status, q: dq, page }), placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader title="Vacancy moderation" description="Remove vacancies that break the rules, or restore them as drafts." actions={<SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search title or company" />} />
      <Tabs value={status} onChange={(v) => { setStatus(v); setPage(1); }} tabs={[{ value: 'PUBLISHED', label: 'Published' }, { value: 'DRAFT', label: 'Drafts' }, { value: 'CLOSED', label: 'Closed' }, { value: 'REMOVED', label: 'Removed' }, { value: '', label: 'All' }]} />
      <DataTable
        rows={list.data?.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        empty="No vacancies"
        columns={[
          { header: 'Vacancy', cell: (v) => <>{v.status === 'PUBLISHED' ? <Link to={`/jobs/${v.id}`} target="_blank" className="font-medium text-brand-700 hover:underline dark:text-brand-300">{v.title}</Link> : <span className="font-medium">{v.title}</span>}<p className="text-xs text-slate-500">{v.category?.name ?? 'Uncategorised'} · {EMPLOYMENT_TYPE_LABEL[v.employmentType]}</p>{v.moderationNote && <p className="mt-1 text-xs text-red-600">Note: {v.moderationNote}</p>}</> },
          { header: 'Company', cell: (v) => <><p>{v.company.name}</p><p className="text-xs text-slate-500">{v.company.status.toLowerCase()}</p></> },
          { header: 'Region', cell: (v) => (v.region ? REGION_LABEL[v.region] : '—') },
          { header: 'Published', cell: (v) => (v.publishedAt ? formatDate(v.publishedAt) : '—') },
          { header: 'Deadline', cell: (v) => (v.applicationDeadline ? formatDate(v.applicationDeadline) : 'Open') },
          { header: 'Applicants', cell: (v) => v._count.applications },
          { header: 'Status', cell: (v) => <VacancyStatusBadge status={v.status} /> },
          { header: '', cell: (v) => <Button size="sm" variant={v.status === 'REMOVED' ? 'outline' : 'danger'} onClick={() => setTarget(v)}>{v.status === 'REMOVED' ? 'Restore' : 'Remove'}</Button> },
        ]}
      />
      <Pagination meta={list.data?.meta} onPage={setPage} />
      {target && <ModerateModal vacancy={target} onClose={() => setTarget(null)} />}
    </>
  );
}

function ModerateModal({ vacancy, onClose }: { vacancy: AdminVacancy; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const remove = vacancy.status !== 'REMOVED';
  const [note, setNote] = useState('');
  const m = useMutation({
    mutationFn: () => patch(`/admin/vacancies/${vacancy.id}/moderate`, { action: remove ? 'REMOVE' : 'RESTORE', ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-vacancies'] });
      toast.success(remove ? 'Vacancy removed' : 'Vacancy restored as a draft');
      onClose();
    },
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={remove ? 'Remove vacancy' : 'Restore vacancy'}
      description={`${vacancy.title} — ${vacancy.company.name}`}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant={remove ? 'danger' : 'primary'} disabled={remove && !note.trim()} loading={m.isPending} onClick={() => m.mutate()}>{remove ? 'Remove' : 'Restore'}</Button></>}
    >
      <div className="space-y-3">
        <p className="text-sm text-slate-600 dark:text-slate-400">{remove ? 'The vacancy is hidden from job seekers immediately. The employer is notified with your note.' : 'The vacancy returns to the employer as a draft so they can review and republish it.'}</p>
        <Textarea label={remove ? 'Reason (sent to the employer)' : 'Note to employer (optional)'} required={remove} rows={3} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} />
        {m.isError && <Alert tone="error">{errorMessage(m.error)}</Alert>}
      </div>
    </Modal>
  );
}
