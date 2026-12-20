import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, CalendarPlus, Download, FileText, Mail, MapPin, Phone } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useParams } from 'react-router-dom';
import { MatchDetails } from '@/components/MatchScore';
import { Alert, ApplicationStatusBadge, Badge, Button, Card, CardBody, CardHeader, ErrorState, Input, LoadingBlock, Modal, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import { formatBytes, formatDate, formatDateTime } from '@/lib/format';
import { APPLICATION_STATUS_LABEL, CREDENTIAL_LABEL, EDUCATION_LABEL, INTERVIEW_MODE_LABEL, options, PROFICIENCY_LABEL, REGION_LABEL } from '@/lib/labels';
import { downloadFile, errorMessage, get, patch, post } from '@/services/api';
import type { ApplicationStatus, EmployerApplication } from '@/types/api';

const ACTION_LABEL: Partial<Record<ApplicationStatus, string>> = {
  UNDER_REVIEW: 'Move to review',
  SHORTLISTED: 'Shortlist',
  ACCEPTED: 'Accept / hire',
  REJECTED: 'Reject',
};

export function ApplicantDetailPage() {
  const { id = '' } = useParams();
  const qc = useQueryClient();
  const toast = useToast();
  const [statusTarget, setStatusTarget] = useState<ApplicationStatus | null>(null);
  const [scheduling, setScheduling] = useState(false);
  const app = useQuery({ queryKey: ['employer-application', id], queryFn: () => get<EmployerApplication>(`/employer/applications/${id}`) });
  const [notes, setNotes] = useState('');
  useEffect(() => setNotes(app.data?.employerNotes ?? ''), [app.data?.employerNotes]);

  const update = (data: EmployerApplication) => {
    qc.setQueryData(['employer-application', id], data);
    qc.invalidateQueries({ queryKey: ['employer-applications'] });
    qc.invalidateQueries({ queryKey: ['employer-dashboard'] });
  };
  const saveNotes = useMutation({ mutationFn: () => patch(`/employer/applications/${id}/notes`, { employerNotes: notes }), onSuccess: () => toast.success('Notes saved'), onError: (e) => toast.error(errorMessage(e)) });
  const cancelInterview = useMutation({
    mutationFn: (interviewId: string) => patch<EmployerApplication>(`/employer/interviews/${interviewId}`, { status: 'CANCELLED' }),
    onSuccess: (d) => { update(d); toast.success('Interview cancelled — the applicant was notified'); },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const completeInterview = useMutation({
    mutationFn: (interviewId: string) => patch<EmployerApplication>(`/employer/interviews/${interviewId}`, { status: 'COMPLETED' }),
    onSuccess: (d) => update(d),
  });

  if (app.isLoading) return <LoadingBlock />;
  if (app.isError) return <ErrorState error={app.error} onRetry={() => app.refetch()} />;
  const a = app.data!;
  const p = a.applicant;
  const canInterview = ['SUBMITTED', 'UNDER_REVIEW', 'SHORTLISTED', 'INTERVIEW_SCHEDULED'].includes(a.status);

  return (
    <>
      <Link to={`/employer/applications?vacancyId=${a.vacancy.id}`} className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400"><ArrowLeft className="h-4 w-4" /> Applicants for {a.vacancy.title}</Link>
      <PageHeader
        title={p.name}
        description={<>{p.headline ?? 'Applicant'} · applied {formatDate(a.submittedAt)} for <strong>{a.vacancy.title}</strong></>}
        actions={<ApplicationStatusBadge status={a.status} />}
      />

      <Card className="mb-6">
        <CardBody className="flex flex-wrap items-center gap-2">
          <span className="mr-2 text-sm font-medium">Update status:</span>
          {a.allowedTransitions.length === 0 && !canInterview && <span className="text-sm text-slate-500">This application is final.</span>}
          {a.allowedTransitions.map((s) => (
            <Button key={s} size="sm" variant={s === 'REJECTED' ? 'outline' : s === 'ACCEPTED' ? 'success' : 'secondary'} onClick={() => setStatusTarget(s)}>
              {ACTION_LABEL[s] ?? APPLICATION_STATUS_LABEL[s]}
            </Button>
          ))}
          {canInterview && <Button size="sm" icon={<CalendarPlus className="h-4 w-4" />} onClick={() => setScheduling(true)}>Schedule interview</Button>}
        </CardBody>
      </Card>

      <div className="grid gap-6 lg:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {p.summary && <Card><CardHeader title="Summary" /><CardBody><p className="whitespace-pre-line text-sm">{p.summary}</p></CardBody></Card>}
          <Card>
            <CardHeader title="Skills" />
            <CardBody className="flex flex-wrap gap-1.5">
              {p.skills.length === 0 ? <span className="text-sm text-slate-500">No skills listed</span> : p.skills.map((s) => <Badge key={s.name} tone="brand">{s.name} · {PROFICIENCY_LABEL[s.proficiency]}</Badge>)}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title={`Experience (${p.yearsOfExperience} years)`} />
            <CardBody className="space-y-4">
              {p.experiences.length === 0 && <p className="text-sm text-slate-500">No experience entries.</p>}
              {p.experiences.map((e) => (
                <div key={e.id}>
                  <p className="font-medium">{e.jobTitle} {e.isInformal && <Badge className="ml-1">Informal</Badge>}</p>
                  <p className="text-sm text-slate-500">{[e.employerName, e.location].filter(Boolean).join(' · ')} · {formatDate(e.startDate)} – {e.isCurrent ? 'Present' : formatDate(e.endDate)}</p>
                  {e.description && <p className="mt-1 text-sm">{e.description}</p>}
                </div>
              ))}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Education & training" />
            <CardBody className="space-y-3">
              <p className="text-sm">Highest level: <strong>{p.highestEducationLevel ? EDUCATION_LABEL[p.highestEducationLevel] : 'Not specified'}</strong></p>
              {p.educations.map((e) => <p key={e.id} className="text-sm">{e.qualification || EDUCATION_LABEL[e.level]} — {e.institution} {e.endYear ? `(${e.endYear})` : ''}</p>)}
              {p.certifications.map((c) => <p key={c.id} className="text-sm"><Badge className="mr-1">{CREDENTIAL_LABEL[c.type]}</Badge>{c.name}{c.issuingOrganization && ` — ${c.issuingOrganization}`}</p>)}
            </CardBody>
          </Card>
          {a.coverLetterText && <Card><CardHeader title="Message from applicant" /><CardBody><p className="whitespace-pre-line text-sm">{a.coverLetterText}</p></CardBody></Card>}
          <Card>
            <CardHeader title="Status history" />
            <CardBody>
              <ul className="space-y-2 text-sm">
                {a.statusHistory.map((h) => <li key={h.id} className="flex justify-between gap-3"><span>{APPLICATION_STATUS_LABEL[h.toStatus]}{h.note && <span className="text-slate-500"> — {h.note}</span>}</span><span className="shrink-0 text-xs text-slate-500">{formatDateTime(h.createdAt)}</span></li>)}
              </ul>
            </CardBody>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader title="Contact" />
            <CardBody className="space-y-2 text-sm">
              <a href={`mailto:${p.email}`} className="flex items-center gap-2 text-brand-700 hover:underline dark:text-brand-300"><Mail className="h-4 w-4" />{p.email}</a>
              {p.phone && <a href={`tel:${p.phone}`} className="flex items-center gap-2"><Phone className="h-4 w-4" />{p.phone}</a>}
              {(p.region || p.town) && <p className="flex items-center gap-2"><MapPin className="h-4 w-4" />{[p.town, p.region && REGION_LABEL[p.region]].filter(Boolean).join(', ')}</p>}
            </CardBody>
          </Card>
          <Card>
            <CardHeader title="Documents" />
            <ul className="divide-y divide-slate-100 dark:divide-slate-800">
              {a.documents.map((d) => (
                <li key={d.id} className="flex items-center gap-3 px-5 py-3">
                  <FileText className="h-5 w-5 text-brand-600" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{d.file.originalName}</p>
                    <p className="text-xs text-slate-500">{d.type === 'CV' ? 'CV' : 'Cover letter'} · {formatBytes(d.file.sizeBytes)}</p>
                  </div>
                  <Button size="sm" variant="outline" icon={<Download className="h-4 w-4" />} onClick={() => downloadFile(`/employer/applications/${a.id}/documents/${d.id}/download`, d.file.originalName).catch((e) => toast.error(errorMessage(e)))}>Download</Button>
                </li>
              ))}
            </ul>
          </Card>
          {a.interviews.length > 0 && (
            <Card>
              <CardHeader title="Interviews" />
              <CardBody className="space-y-3">
                {a.interviews.map((i) => (
                  <div key={i.id} className="rounded-lg border border-slate-200 p-3 text-sm dark:border-slate-700">
                    <p className="font-medium">{formatDateTime(i.scheduledAt)}</p>
                    <p className="text-slate-500">{INTERVIEW_MODE_LABEL[i.mode]} · {i.durationMinutes} min · <Badge tone={i.status === 'SCHEDULED' ? 'amber' : i.status === 'COMPLETED' ? 'emerald' : 'slate'}>{i.status.toLowerCase()}</Badge></p>
                    {i.location && <p>{i.location}</p>}
                    {i.status === 'SCHEDULED' && (
                      <div className="mt-2 flex gap-2">
                        <Button size="sm" variant="secondary" onClick={() => completeInterview.mutate(i.id)}>Mark completed</Button>
                        <Button size="sm" variant="ghost" onClick={() => confirm('Cancel this interview? The applicant will be notified.') && cancelInterview.mutate(i.id)}>Cancel</Button>
                      </div>
                    )}
                  </div>
                ))}
              </CardBody>
            </Card>
          )}
          <Card>
            <CardHeader title="Profile match" />
            <CardBody>{a.match ? <MatchDetails match={a.match} compact /> : <p className="text-sm text-slate-500">Match details are unavailable right now.</p>}</CardBody>
          </Card>
          <Card>
            <CardHeader title="Private notes" description="Only your team can see these." />
            <CardBody className="space-y-3">
              <Textarea aria-label="Private notes" rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={5000} />
              <Button size="sm" onClick={() => saveNotes.mutate()} loading={saveNotes.isPending}>Save notes</Button>
            </CardBody>
          </Card>
        </div>
      </div>
      {statusTarget && <StatusModal id={id} target={statusTarget} onClose={() => setStatusTarget(null)} onDone={update} />}
      {scheduling && <InterviewModal id={id} onClose={() => setScheduling(false)} onDone={update} />}
    </>
  );
}

function StatusModal({ id, target, onClose, onDone }: { id: string; target: ApplicationStatus; onClose: () => void; onDone: (d: EmployerApplication) => void }) {
  const toast = useToast();
  const [note, setNote] = useState('');
  const m = useMutation({
    mutationFn: () => patch<EmployerApplication>(`/employer/applications/${id}/status`, { status: target, ...(note.trim() ? { note: note.trim() } : {}) }),
    onSuccess: (d) => { onDone(d); toast.success('Status updated — the applicant was notified'); onClose(); },
  });
  return (
    <Modal open onClose={onClose} title={`${ACTION_LABEL[target] ?? APPLICATION_STATUS_LABEL[target]}?`} description="The applicant will be notified of this change." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant={target === 'REJECTED' ? 'danger' : 'primary'} loading={m.isPending} onClick={() => m.mutate()}>Confirm</Button></>}>
      {m.isError && <Alert tone="error" className="mb-3">{errorMessage(m.error)}</Alert>}
      <Textarea label="Message to the applicant (optional)" rows={4} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} placeholder={target === 'REJECTED' ? 'Thank you for applying. We have decided to move forward with other candidates…' : ''} />
    </Modal>
  );
}

function InterviewModal({ id, onClose, onDone }: { id: string; onClose: () => void; onDone: (d: EmployerApplication) => void }) {
  const toast = useToast();
  const { register, handleSubmit, watch } = useForm({ defaultValues: { date: '', time: '10:00', durationMinutes: '30', mode: 'IN_PERSON', location: '', meetingLink: '', notes: '' } });
  const mode = watch('mode');
  const m = useMutation({
    mutationFn: (v: { date: string; time: string; durationMinutes: string; mode: string; location: string; meetingLink: string; notes: string }) =>
      post<EmployerApplication>(`/employer/applications/${id}/interviews`, {
        // Gambia uses GMT (UTC+0) all year
        scheduledAt: `${v.date}T${v.time}:00Z`,
        durationMinutes: Number(v.durationMinutes),
        mode: v.mode,
        ...(v.location ? { location: v.location } : {}),
        ...(v.meetingLink ? { meetingLink: v.meetingLink } : {}),
        ...(v.notes ? { notes: v.notes } : {}),
      }),
    onSuccess: (d) => { onDone(d); toast.success('Interview scheduled — the applicant was notified'); onClose(); },
  });
  const submit = handleSubmit((v) => m.mutate(v));
  return (
    <Modal open onClose={onClose} title="Schedule interview" description="Times are in Gambia time (GMT)." footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button loading={m.isPending} onClick={submit}>Schedule</Button></>}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {m.isError && <Alert tone="error" className="sm:col-span-2">{errorMessage(m.error)}</Alert>}
        <Input label="Date" type="date" required min={new Date().toISOString().slice(0, 10)} {...register('date', { required: true })} />
        <Input label="Time" type="time" required {...register('time', { required: true })} />
        <Select label="Format" options={options(INTERVIEW_MODE_LABEL)} {...register('mode')} />
        <Input label="Duration (minutes)" type="number" min={10} max={480} {...register('durationMinutes')} />
        {mode === 'IN_PERSON' && <Input label="Location" wrapperClassName="sm:col-span-2" {...register('location')} />}
        {mode === 'VIDEO' && <Input label="Meeting link" type="url" placeholder="https://" wrapperClassName="sm:col-span-2" {...register('meetingLink')} />}
        <Textarea label="Notes for the applicant" rows={3} wrapperClassName="sm:col-span-2" {...register('notes')} />
      </form>
    </Modal>
  );
}
