import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, CheckCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button, Card, EmptyState, ErrorState, LoadingBlock, PageHeader, Pagination, Tabs } from '@/components/ui';
import { cn, formatDateTime } from '@/lib/format';
import { getPage, patch, post } from '@/services/api';
import type { NotificationItem } from '@/types/api';

export function NotificationsPage() {
  const [tab, setTab] = useState<'all' | 'unread'>('all');
  const [page, setPage] = useState(1);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const list = useQuery({
    queryKey: ['notifications', 'page', tab, page],
    queryFn: () => getPage<NotificationItem>('/notifications', { page, pageSize: 20, unreadOnly: tab === 'unread' ? 'true' : undefined }),
    placeholderData: keepPreviousData,
  });
  const invalidate = () => qc.invalidateQueries({ queryKey: ['notifications'] });
  const markRead = useMutation({ mutationFn: (id: string) => patch(`/notifications/${id}/read`), onSuccess: invalidate });
  const markAll = useMutation({ mutationFn: () => post('/notifications/read-all'), onSuccess: invalidate });

  return (
    <>
      <PageHeader title="Notifications" actions={<Button variant="outline" onClick={() => markAll.mutate()} loading={markAll.isPending} icon={<CheckCheck className="h-4 w-4" />}>Mark all as read</Button>} />
      <Tabs value={tab} onChange={(v) => { setTab(v); setPage(1); }} tabs={[{ value: 'all', label: 'All' }, { value: 'unread', label: 'Unread' }]} />
      {list.isLoading && <LoadingBlock />}
      {list.isError && <ErrorState error={list.error} onRetry={() => list.refetch()} />}
      {list.data?.data.length === 0 && <EmptyState icon={<Bell className="h-6 w-6" />} title="No notifications" description="We will let you know about new matching jobs and application updates." />}
      {list.data && list.data.data.length > 0 && (
        <Card className="divide-y divide-slate-100 dark:divide-slate-800">
          {list.data.data.map((n) => (
            <div key={n.id} className={cn('flex gap-4 px-5 py-4', !n.readAt && 'bg-brand-50/50 dark:bg-brand-950/20')}>
              <span className={cn('mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full', n.readAt ? 'bg-transparent' : 'bg-brand-500')} />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{n.title}</p>
                <p className="mt-0.5 whitespace-pre-line text-sm text-slate-600 dark:text-slate-400">{n.body}</p>
                <p className="mt-1 text-xs text-slate-400">{formatDateTime(n.createdAt)}</p>
              </div>
              <div className="flex shrink-0 flex-col items-end gap-1">
                {n.link && (
                  <Button size="sm" variant="outline" onClick={() => { if (!n.readAt) markRead.mutate(n.id); navigate(n.link!); }}>
                    Open
                  </Button>
                )}
                {!n.readAt && <Button size="sm" variant="ghost" onClick={() => markRead.mutate(n.id)}>Mark read</Button>}
              </div>
            </div>
          ))}
        </Card>
      )}
      <Pagination meta={list.data?.meta} onPage={setPage} />
    </>
  );
}
