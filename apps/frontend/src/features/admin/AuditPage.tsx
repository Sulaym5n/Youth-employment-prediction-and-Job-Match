import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Input, PageHeader, Pagination } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDateTime } from '@/lib/format';
import { getPage } from '@/services/api';
import type { AuditEntry } from '@/types/api';
import { DataTable } from './Table';

export function AuditPage() {
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [page, setPage] = useState(1);
  const da = useDebounce(action);
  const de = useDebounce(entityType);
  const list = useQuery({ queryKey: ['admin-audit', da, de, page], queryFn: () => getPage<AuditEntry>('/admin/audit-logs', { action: da, entityType: de, page }), placeholderData: keepPreviousData });
  return (
    <>
      <PageHeader title="Audit history" description="Security-relevant and administrative actions, newest first." />
      <div className="mb-4 flex flex-wrap gap-3">
        <Input aria-label="Action contains" placeholder="Action contains (e.g. auth.login)" className="w-72" value={action} onChange={(e) => { setAction(e.target.value); setPage(1); }} />
        <Input aria-label="Entity type" placeholder="Entity type (e.g. Company)" className="w-56" value={entityType} onChange={(e) => { setEntityType(e.target.value); setPage(1); }} />
      </div>
      <DataTable
        rows={list.data?.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        empty="No audit entries"
        columns={[
          { header: 'When', cell: (a) => <span className="whitespace-nowrap">{formatDateTime(a.createdAt)}</span> },
          { header: 'Action', cell: (a) => <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs dark:bg-slate-800">{a.action}</code> },
          { header: 'Actor', cell: (a) => (a.actor ? <><p>{a.actor.email}</p><p className="text-xs text-slate-500">{a.actor.role}</p></> : <span className="text-slate-400">—</span>) },
          { header: 'Entity', cell: (a) => <><p>{a.entityType}</p>{a.entityId && <p className="font-mono text-[11px] text-slate-500">{a.entityId}</p>}</> },
          { header: 'Details', cell: (a) => (a.metadata && Object.keys(a.metadata).length ? <pre className="max-w-xs overflow-x-auto whitespace-pre-wrap break-all text-[11px] text-slate-600 dark:text-slate-400">{JSON.stringify(a.metadata)}</pre> : '—') },
          { header: 'IP', cell: (a) => <span className="font-mono text-xs">{a.ipAddress ?? '—'}</span> },
        ]}
      />
      <Pagination meta={list.data?.meta} onPage={setPage} />
    </>
  );
}
