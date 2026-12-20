import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarClock, Download, ExternalLink, FileText, MapPin, Video } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { ApplicationStatusBadge, Badge, Button, Card, CardBody, CardHeader, ErrorState, LoadingBlock, PageHeader, useToast } from '@/components/ui';
import { formatBytes, formatDateTime } from '@/lib/format';
import { APPLICATION_STATUS_LABEL, INTERVIEW_MODE_LABEL } from '@/lib/labels';
import { downloadFile, errorMessage, get, post } from '@/services/api';
import type { SeekerApplication } from '@/types/api';

const WITHDRAWABLE = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW_SCHEDULED'];

export function ApplicationDetailPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const app = useQuery({ queryKey: ['application', id], queryFn: () => get<SeekerApplication>(`/job-seekers/me/applications/${id}`) });
  const withdraw = useMutation({
    mutationFn: () => post<SeekerApplication>(`/job-seekers/me/applications/${id}/withdraw`),
    onSuccess: (d) => {
      qc.setQueryData(['application', id], d);
      qc.invalidateQueries({ queryKey: ['applications'] });
      toast.success('Application withdrawn');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (app.isLoading) return <LoadingBlock />;
  if (app.isError) return <ErrorState error={app.error} onRetry={() => app.refetch()} />;
  const a = app.data!;
  const upcoming = a.interviews.filter((i) => i.status === 'SCHEDULED');

  return (
    <>
      <Link to="/seeker/applications" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400"><ArrowLeft className="h-4 w-4" /> All applications</Link>
      <PageHeader
        title={a.vacancy.title}
        description={<>{a.vacancy.company.name} · <Link to={`/jobs/${a.vacancy.id}`} className="text-brand-700 hover:underline dark:text-brand-300">View job</Link></>}
        actions={
          <>
            <ApplicationStatusBadge status={a.status} />
            {WITHDRAWABLE.includes(a.status) && (
              <Button variant="outline" size="sm" loading={withdraw.isPending} onClick={() => confirm('Withdraw this application? This cannot be undone.') && withdraw.mutate()}>
                Withdraw
              </Button>
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {upcoming.length > 0 && (
            <Card className="border-amber-300 dark:border-amber-800">
              <CardHeader title={<span className="flex items-center gap-2"><CalendarClock className="h-4 w-4 text-amber-600" />Upcoming interview</span>} />
              <CardBody className="space-y-4">
                {upcoming.map((i) => (
                  <div key={i.id} className="space-y-1 text-sm">
                    <p className="text-base font-semibold">{formatDateTime(i.scheduledAt)} <span className="font-normal text-slate-500">({i.durationMinutes} min, Gambia time)</span></p>
                    <p className="flex items-center gap-2"><Badge tone="amber">{INTERVIEW_MODE_LABEL[i.mode]}</Badge></p>
                    {i.location && <p className="flex items-center gap-1.5"><MapPin className="h-4 w-4" />{i.location}</p>}
                    {i.meetingLink && <a href={i.meetingLink} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 text-brand-700 hover:underline dark:text-brand-300"><Video className="h-4 w-4" />Join meeting <ExternalLink className="h-3 w-3" /></a>}
                    {i.notes && <p className="text-slate-600 dark:text-slate-400">{i.notes}</p>}
                  </div>
                ))}
              </CardBody>
            </Card>
          )}
          <Card>
            <CardHeader title="Status history" />
            <CardBody>
              <ol className="relative space-y-5 border-l-2 border-slate-200 pl-6 dark:border-slate-800">
                {a.statusHistory.map((h) => (
                  <li key={h.id} className="relative">
                    <span className="absolute -left-[31px] top-1 h-4 w-4 rounded-full border-2 border-white bg-brand-500 dark:border-slate-900" />
                    <p className="font-medium">{APPLICATION_STATUS_LABEL[h.toStatus]}</p>
                    <p className="text-xs text-slate-500">{formatDateTime(h.createdAt)}</p>
                    {h.note && <p className="mt-1 rounded-lg bg-slate-50 p-3 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-300">{h.note}</p>}
                  </li>
                ))}
              </ol>
            </CardBody>
          </Card>
          {a.coverLetterText && (
            <Card>
              <CardHeader title="Your message" />
              <CardBody><p className="whitespace-pre-line text-sm">{a.coverLetterText}</p></CardBody>
            </Card>
          )}
        </div>
        <Card className="self-start">
          <CardHeader title="Documents sent" />
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {a.documents.map((d) => (
              <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                <FileText className="h-5 w-5 text-brand-600" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{d.file.originalName}</p>
                  <p className="text-xs text-slate-500">{d.type === 'CV' ? 'CV' : 'Cover letter'} · {formatBytes(d.file.sizeBytes)}</p>
                </div>
                <Button size="sm" variant="ghost" aria-label="Download" onClick={() => downloadFile(`/job-seekers/me/applications/${a.id}/documents/${d.id}/download`, d.file.originalName).catch((e) => toast.error(errorMessage(e)))}>
                  <Download className="h-4 w-4" />
                </Button>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </>
  );
}
