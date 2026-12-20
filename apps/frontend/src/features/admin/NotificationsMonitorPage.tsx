import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Badge, Button, Card, PageHeader, Pagination, Select, useToast } from '@/components/ui';
import { formatDateTime } from '@/lib/format';
import { errorMessage, http } from '@/services/api';
import type { PageMeta } from '@/types/api';
import { DataTable } from './Table';

type Channel = 'IN_APP' | 'EMAIL';
type DeliveryStatus = 'PENDING' | 'SENT' | 'FAILED' | 'SKIPPED';

interface Delivery {
  id: string;
  channel: Channel;
  status: DeliveryStatus;
  attempts: number;
  lastError: string | null;
  sentAt: string | null;
  updatedAt: string;
  notification: { type: string; title: string; createdAt: string; user: { email: string } };
}
interface DeliveryMeta extends PageMeta {
  summary: { channel: Channel; status: DeliveryStatus; count: number }[];
}

const TONE = { PENDING: 'amber', SENT: 'emerald', FAILED: 'red', SKIPPED: 'slate' } as const;
const STATUSES: DeliveryStatus[] = ['PENDING', 'SENT', 'FAILED', 'SKIPPED'];

export function NotificationsMonitorPage() {
  const [params, setParams] = useSearchParams();
  const status = params.get('status') ?? '';
  const channel = params.get('channel') ?? '';
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const toast = useToast();
  const list = useQuery({
    queryKey: ['admin-deliveries', status, channel, page],
    queryFn: async () => {
      const res = await http.get<{ data: Delivery[]; meta: DeliveryMeta }>('/admin/notifications/deliveries', { params: { page, ...(status && { status }), ...(channel && { channel }) } });
      return res.data;
    },
    placeholderData: keepPreviousData,
    refetchInterval: 30_000,
  });
  const retry = useMutation({
    mutationFn: (id: string) => http.post(`/admin/notifications/deliveries/${id}/retry`),
    onSuccess: () => {
      toast.success('E-mail re-queued');
      setTimeout(() => qc.invalidateQueries({ queryKey: ['admin-deliveries'] }), 1500);
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next);
    setPage(1);
  };
  const summary = list.data?.meta.summary ?? [];
  const count = (c: Channel, s: DeliveryStatus) => summary.find((x) => x.channel === c && x.status === s)?.count ?? 0;

  return (
    <>
      <PageHeader title="Notification delivery" description="Track in-app and e-mail delivery. Failed e-mails can be retried." />
      <Card className="mb-6 overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead>
            <tr className="text-left text-xs uppercase text-slate-500">
              <th className="px-4 py-2">Channel</th>
              {STATUSES.map((s) => <th key={s} className="px-4 py-2">{s.toLowerCase()}</th>)}
            </tr>
          </thead>
          <tbody>
            {(['IN_APP', 'EMAIL'] as Channel[]).map((c) => (
              <tr key={c} className="border-t border-slate-100 dark:border-slate-800">
                <td className="px-4 py-2 font-medium">{c === 'EMAIL' ? 'E-mail' : 'In-app'}</td>
                {STATUSES.map((s) => (
                  <td key={s} className="px-4 py-2">
                    <button className="tabular-nums hover:underline" onClick={() => { const n = new URLSearchParams({ channel: c, status: s }); setParams(n); setPage(1); }}>{count(c, s)}</button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <div className="mb-4 flex flex-wrap gap-3">
        <Select aria-label="Channel" className="w-44" value={channel} onChange={(e) => setFilter('channel', e.target.value)} placeholder="All channels" options={[{ value: 'IN_APP', label: 'In-app' }, { value: 'EMAIL', label: 'E-mail' }]} />
        <Select aria-label="Status" className="w-44" value={status} onChange={(e) => setFilter('status', e.target.value)} placeholder="All statuses" options={STATUSES.map((s) => ({ value: s, label: s.toLowerCase() }))} />
      </div>
      <DataTable
        rows={list.data?.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        empty="No deliveries match"
        columns={[
          { header: 'Notification', cell: (d) => <><p className="font-medium">{d.notification.title}</p><p className="text-xs text-slate-500">{d.notification.type} · {d.notification.user.email}</p></> },
          { header: 'Channel', cell: (d) => (d.channel === 'EMAIL' ? 'E-mail' : 'In-app') },
          { header: 'Status', cell: (d) => <><Badge tone={TONE[d.status]}>{d.status.toLowerCase()}</Badge>{d.lastError && <p className="mt-1 max-w-xs truncate text-xs text-red-600" title={d.lastError}>{d.lastError}</p>}</> },
          { header: 'Attempts', cell: (d) => d.attempts },
          { header: 'Updated', cell: (d) => formatDateTime(d.sentAt ?? d.updatedAt) },
          { header: '', cell: (d) => (d.channel === 'EMAIL' && d.status === 'FAILED' ? <Button size="sm" variant="outline" icon={<RotateCw className="h-3.5 w-3.5" />} loading={retry.isPending && retry.variables === d.id} onClick={() => retry.mutate(d.id)}>Retry</Button> : null) },
        ]}
      />
      <Pagination meta={list.data?.meta} onPage={setPage} />
    </>
  );
}
