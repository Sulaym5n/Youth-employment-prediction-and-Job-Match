import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Briefcase, Eye, Pencil, Plus, Send, Trash2, Users, XCircle } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button, ButtonLink, Card, EmptyState, ErrorState, LoadingBlock, PageHeader, Pagination, Tabs, VacancyStatusBadge, useToast } from '@/components/ui';
import { formatDate } from '@/lib/format';
import { del, errorMessage, getPage, post } from '@/services/api';
import type { EmployerVacancy, VacancyStatus } from '@/types/api';

export function VacanciesPage() {
  const [status, setStatus] = useState<'' | VacancyStatus>('');
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery({
    queryKey: ['employer-vacancies', status, page],
    queryFn: () => getPage<EmployerVacancy>('/employer/jobs', { status, page, pageSize: 15 }),
    placeholderData: keepPreviousData,
  });
  const action = useMutation({
    mutationFn: ({ id, kind }: { id: string; kind: 'publish' | 'close' | 'delete' }) => (kind === 'delete' ? del(`/employer/jobs/${id}`) : post(`/employer/jobs/${id}/${kind}`)),
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ['employer-vacancies'] });
      qc.invalidateQueries({ queryKey: ['employer-dashboard'] });
      toast.success(v.kind === 'publish' ? 'Vacancy published' : v.kind === 'close' ? 'Vacancy closed' : 'Draft deleted');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Vacancies" description="Create, publish and manage your job postings." actions={<ButtonLink to="/employer/jobs/new" icon={<Plus className="h-4 w-4" />}>New vacancy</ButtonLink>} />
      <Tabs
        value={status}
        onChange={(v) => { setStatus(v); setPage(1); }}
        tabs={[
          { value: '', label: 'All' },
          { value: 'PUBLISHED', label: 'Published' },
          { value: 'DRAFT', label: 'Drafts' },
          { value: 'CLOSED', label: 'Closed' },
          { value: 'REMOVED', label: 'Removed' },
        ]}
      />
      {list.isLoading && <LoadingBlock />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.data?.data.length === 0 && <EmptyState icon={<Briefcase className="h-6 w-6" />} title="No vacancies here" description="Create a vacancy to start receiving applications." action={<ButtonLink to="/employer/jobs/new">Create vacancy</ButtonLink>} />}
      {list.data && list.data.data.length > 0 && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {list.data.data.map((v) => (
            <div key={v.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Link to={`/employer/jobs/${v.id}`} className="font-semibold hover:text-brand-700">{v.title}</Link>
                  <VacancyStatusBadge status={v.status} />
                </div>
                <p className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500">
                  <span>Updated {formatDate(v.updatedAt)}</span>
                  {v.applicationDeadline && <span>Deadline {formatDate(v.applicationDeadline)}</span>}
                  <span className="flex items-center gap-1"><Eye className="h-3.5 w-3.5" />{v.viewCount}</span>
                </p>
                {v.status === 'REMOVED' && v.moderationNote && <Alert tone="error" className="mt-2 py-2">Removed by a moderator: {v.moderationNote}</Alert>}
              </div>
              <Link to={`/employer/applications?vacancyId=${v.id}`} className="flex items-center gap-1.5 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300">
                <Users className="h-4 w-4" />{v.applicationCount} applicant{v.applicationCount === 1 ? '' : 's'}
              </Link>
              <div className="flex gap-1">
                {v.status !== 'REMOVED' && <ButtonLink to={`/employer/jobs/${v.id}`} size="sm" variant="ghost" aria-label="Edit"><Pencil className="h-4 w-4" /></ButtonLink>}
                {(v.status === 'DRAFT' || v.status === 'CLOSED') && <Button size="sm" variant="outline" icon={<Send className="h-4 w-4" />} loading={action.isPending && action.variables?.id === v.id} onClick={() => action.mutate({ id: v.id, kind: 'publish' })}>{v.status === 'CLOSED' ? 'Reopen' : 'Publish'}</Button>}
                {v.status === 'PUBLISHED' && <Button size="sm" variant="outline" icon={<XCircle className="h-4 w-4" />} onClick={() => confirm('Close this vacancy? It will no longer accept applications.') && action.mutate({ id: v.id, kind: 'close' })}>Close</Button>}
                {v.status === 'DRAFT' && <Button size="sm" variant="ghost" aria-label="Delete draft" onClick={() => confirm('Delete this draft?') && action.mutate({ id: v.id, kind: 'delete' })}><Trash2 className="h-4 w-4 text-red-600" /></Button>}
              </div>
            </div>
          ))}
        </Card>
      )}
      <Pagination meta={list.data?.meta} onPage={setPage} />
    </>
  );
}
