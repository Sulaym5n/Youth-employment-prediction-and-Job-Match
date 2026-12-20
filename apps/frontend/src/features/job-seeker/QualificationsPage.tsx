import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Award, Briefcase, GraduationCap, Pencil, Plus, Trash2, Wrench, X } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Alert, Badge, Button, Card, CardBody, CardHeader, Checkbox, EmptyState, ErrorState, Input, LoadingBlock, Modal, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDate } from '@/lib/format';
import { CREDENTIAL_LABEL, EDUCATION_LABEL, EMPLOYMENT_TYPE_LABEL, options, PROFICIENCY_LABEL, SKILL_TYPE_LABEL } from '@/lib/labels';
import { del, errorMessage, get, patch, post } from '@/services/api';
import type { Certification, Education, Experience, ProfileSkill } from '@/types/api';
import { useProfile } from './hooks';

type Section = 'education' | 'certification' | 'experience';

export function QualificationsPage() {
  const profile = useProfile();
  const [editing, setEditing] = useState<{ section: Section; item?: Education | Certification | Experience } | null>(null);
  if (profile.isLoading) return <LoadingBlock />;
  if (profile.isError) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;
  const p = profile.data!;

  return (
    <>
      <PageHeader title="Education & skills" description="Formal education, vocational training, skills and work experience — including informal work — all count." />
      <div className="space-y-6">
        <SkillsCard skills={p.skills} />

        <ListCard
          icon={<Briefcase className="h-4 w-4" />}
          title="Work experience"
          description="Include informal work such as farming, trading or family business."
          onAdd={() => setEditing({ section: 'experience' })}
          empty="No experience added yet. Informal and volunteer work counts too."
          items={p.experiences.map((e) => ({
            id: e.id,
            title: e.jobTitle,
            subtitle: [e.employerName || (e.isInformal ? 'Informal / self-employed' : null), e.location].filter(Boolean).join(' · '),
            meta: `${formatDate(e.startDate)} – ${e.isCurrent ? 'Present' : formatDate(e.endDate)}`,
            badges: [e.isInformal ? 'Informal' : null, e.employmentType ? EMPLOYMENT_TYPE_LABEL[e.employmentType] : null],
            onEdit: () => setEditing({ section: 'experience', item: e }),
            deleteUrl: `/job-seekers/me/experiences/${e.id}`,
          }))}
        />

        <ListCard
          icon={<GraduationCap className="h-4 w-4" />}
          title="Education"
          description="Schools, madrassa, colleges and universities."
          onAdd={() => setEditing({ section: 'education' })}
          empty="No education added. That is fine — many jobs do not require formal education."
          items={p.educations.map((e) => ({
            id: e.id,
            title: e.qualification || EDUCATION_LABEL[e.level],
            subtitle: [e.institution, e.fieldOfStudy].filter(Boolean).join(' · '),
            meta: [e.startYear, e.isCurrent ? 'Present' : e.endYear].filter(Boolean).join(' – '),
            badges: [EDUCATION_LABEL[e.level]],
            onEdit: () => setEditing({ section: 'education', item: e }),
            deleteUrl: `/job-seekers/me/educations/${e.id}`,
          }))}
        />

        <ListCard
          icon={<Award className="h-4 w-4" />}
          title="Training, certifications & licences"
          description="Vocational training (e.g. GTTI), apprenticeships, certificates and trade or driving licences."
          onAdd={() => setEditing({ section: 'certification' })}
          empty="Add any training, apprenticeship or certificate you have completed."
          items={p.certifications.map((c) => ({
            id: c.id,
            title: c.name,
            subtitle: c.issuingOrganization ?? '',
            meta: c.issueDate ? `Issued ${formatDate(c.issueDate)}` : '',
            badges: [CREDENTIAL_LABEL[c.type]],
            onEdit: () => setEditing({ section: 'certification', item: c }),
            deleteUrl: `/job-seekers/me/certifications/${c.id}`,
          }))}
        />
      </div>
      {editing?.section === 'education' && <EducationForm item={editing.item as Education | undefined} onClose={() => setEditing(null)} />}
      {editing?.section === 'certification' && <CertificationForm item={editing.item as Certification | undefined} onClose={() => setEditing(null)} />}
      {editing?.section === 'experience' && <ExperienceForm item={editing.item as Experience | undefined} onClose={() => setEditing(null)} />}
    </>
  );
}

// ----------------------------------------------------------------- skills

function SkillsCard({ skills }: { skills: ProfileSkill[] }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState('');
  const [type, setType] = useState('TECHNICAL');
  const [proficiency, setProficiency] = useState('INTERMEDIATE');
  const q = useDebounce(name, 250);
  const suggestions = useQuery({ queryKey: ['skills', q], queryFn: () => get<{ id: string; name: string; type: string }[]>('/skills', { q }), enabled: q.length >= 2 });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ['profile'] });
    qc.invalidateQueries({ queryKey: ['recommendations'] });
  };
  const add = useMutation({
    mutationFn: (skillName: string) => post('/job-seekers/me/skills', { name: skillName, type, proficiency }),
    onSuccess: () => {
      setName('');
      refresh();
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const remove = useMutation({ mutationFn: (id: string) => del(`/job-seekers/me/skills/${id}`), onSuccess: refresh, onError: (e) => toast.error(errorMessage(e)) });
  const owned = new Set(skills.map((s) => s.name.toLowerCase()));

  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2"><Wrench className="h-4 w-4" />Skills ({skills.length})</span>} description="Technical, trade, soft skills and languages. Add at least 3." />
      <CardBody className="space-y-4">
        <form
          className="grid gap-3 md:grid-cols-[1fr_180px_160px_auto]"
          onSubmit={(e) => {
            e.preventDefault();
            if (name.trim()) add.mutate(name.trim());
          }}
        >
          <div className="relative">
            <Input aria-label="Skill name" placeholder="e.g. Tailoring, Excel, Wolof" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="off" />
            {suggestions.data && suggestions.data.length > 0 && name.length >= 2 && (
              <ul className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                {suggestions.data.filter((s) => !owned.has(s.name.toLowerCase())).slice(0, 8).map((s) => (
                  <li key={s.id}>
                    <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800" onClick={() => add.mutate(s.name)}>
                      {s.name}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <Select aria-label="Skill type" value={type} onChange={(e) => setType(e.target.value)} options={options(SKILL_TYPE_LABEL)} />
          <Select aria-label="Proficiency" value={proficiency} onChange={(e) => setProficiency(e.target.value)} options={options(PROFICIENCY_LABEL)} />
          <Button type="submit" loading={add.isPending} icon={<Plus className="h-4 w-4" />}>Add</Button>
        </form>
        {skills.length === 0 ? (
          <p className="text-sm text-slate-500">No skills yet. Skills are the most important part of matching.</p>
        ) : (
          <div className="flex flex-wrap gap-2">
            {skills.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 py-1 pl-3 pr-1 text-sm dark:border-slate-700 dark:bg-slate-800">
                {s.name}
                <span className="text-xs text-slate-500">· {PROFICIENCY_LABEL[s.proficiency]}</span>
                <button onClick={() => remove.mutate(s.id)} className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-red-600 dark:hover:bg-slate-700" aria-label={`Remove ${s.name}`}>
                  <X className="h-3.5 w-3.5" />
                </button>
              </span>
            ))}
          </div>
        )}
      </CardBody>
    </Card>
  );
}

// ------------------------------------------------------------ generic list

interface ListItem {
  id: string;
  title: string;
  subtitle: string;
  meta: string;
  badges: (string | null)[];
  onEdit: () => void;
  deleteUrl: string;
}

function ListCard({ icon, title, description, items, onAdd, empty }: { icon: React.ReactNode; title: string; description: string; items: ListItem[]; onAdd: () => void; empty: string }) {
  const qc = useQueryClient();
  const toast = useToast();
  const remove = useMutation({
    mutationFn: (url: string) => del(url),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] });
      qc.invalidateQueries({ queryKey: ['recommendations'] });
      toast.success('Removed');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <Card>
      <CardHeader title={<span className="flex items-center gap-2">{icon}{title}</span>} description={description} action={<Button size="sm" variant="outline" onClick={onAdd} icon={<Plus className="h-4 w-4" />}>Add</Button>} />
      {items.length === 0 ? (
        <CardBody><EmptyState title="Nothing here yet" description={empty} className="py-8" /></CardBody>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {items.map((it) => (
            <li key={it.id} className="flex items-start justify-between gap-4 px-5 py-4">
              <div className="min-w-0">
                <p className="font-medium">{it.title}</p>
                {it.subtitle && <p className="text-sm text-slate-600 dark:text-slate-400">{it.subtitle}</p>}
                <div className="mt-1.5 flex flex-wrap items-center gap-2">
                  {it.badges.filter(Boolean).map((b) => <Badge key={b}>{b}</Badge>)}
                  {it.meta && <span className="text-xs text-slate-500">{it.meta}</span>}
                </div>
              </div>
              <div className="flex shrink-0 gap-1">
                <Button size="sm" variant="ghost" onClick={it.onEdit} aria-label={`Edit ${it.title}`}><Pencil className="h-4 w-4" /></Button>
                <Button size="sm" variant="ghost" onClick={() => confirm(`Delete "${it.title}"?`) && remove.mutate(it.deleteUrl)} aria-label={`Delete ${it.title}`}><Trash2 className="h-4 w-4 text-red-600" /></Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

// ------------------------------------------------------------------ forms

function useSave(url: string, id?: string, onDone?: () => void) {
  const qc = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => (id ? patch(`${url}/${id}`, body) : post(url, body)),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] });
      qc.invalidateQueries({ queryKey: ['recommendations'] });
      toast.success('Saved');
      onDone?.();
    },
  });
}

/** Empty inputs become null so that clearing a field on edit really clears it. */
const compact = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, v === '' || v === undefined ? null : v]));

function EducationForm({ item, onClose }: { item?: Education; onClose: () => void }) {
  const save = useSave('/job-seekers/me/educations', item?.id, onClose);
  const { register, handleSubmit, watch } = useForm({
    defaultValues: { level: item?.level ?? '', institution: item?.institution ?? '', qualification: item?.qualification ?? '', fieldOfStudy: item?.fieldOfStudy ?? '', startYear: item?.startYear?.toString() ?? '', endYear: item?.endYear?.toString() ?? '', isCurrent: item?.isCurrent ?? false, grade: item?.grade ?? '' },
  });
  const current = watch('isCurrent');
  const submit = handleSubmit((v) => save.mutate(compact({ ...v, startYear: v.startYear ? Number(v.startYear) : null, endYear: !v.isCurrent && v.endYear ? Number(v.endYear) : null })));
  return (
    <Modal open onClose={onClose} title={item ? 'Edit education' : 'Add education'} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={save.isPending}>Save</Button></>}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {save.isError && <Alert tone="error" className="sm:col-span-2">{errorMessage(save.error)}</Alert>}
        <Select label="Level" required options={options(EDUCATION_LABEL)} placeholder="Select…" wrapperClassName="sm:col-span-2" {...register('level', { required: true })} />
        <Input label="School / institution" required wrapperClassName="sm:col-span-2" {...register('institution', { required: true })} />
        <Input label="Qualification" placeholder="e.g. WASSCE, Certificate, BSc" {...register('qualification')} />
        <Input label="Field of study" {...register('fieldOfStudy')} />
        <Input label="Start year" type="number" min={1950} max={2100} {...register('startYear')} />
        <Input label="End year" type="number" min={1950} max={2100} disabled={current} {...register('endYear')} />
        <Input label="Grade / result" {...register('grade')} />
        <div className="flex items-end pb-2"><Checkbox label="I am currently studying here" {...register('isCurrent')} /></div>
      </form>
    </Modal>
  );
}

function CertificationForm({ item, onClose }: { item?: Certification; onClose: () => void }) {
  const save = useSave('/job-seekers/me/certifications', item?.id, onClose);
  const { register, handleSubmit } = useForm({
    defaultValues: { type: item?.type ?? 'VOCATIONAL_TRAINING', name: item?.name ?? '', issuingOrganization: item?.issuingOrganization ?? '', issueDate: item?.issueDate?.slice(0, 10) ?? '', expiryDate: item?.expiryDate?.slice(0, 10) ?? '', credentialId: item?.credentialId ?? '', description: item?.description ?? '' },
  });
  const submit = handleSubmit((v) => save.mutate(compact(v)));
  return (
    <Modal open onClose={onClose} title={item ? 'Edit training or certification' : 'Add training or certification'} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={save.isPending}>Save</Button></>}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {save.isError && <Alert tone="error" className="sm:col-span-2">{errorMessage(save.error)}</Alert>}
        <Select label="Type" options={options(CREDENTIAL_LABEL)} {...register('type')} />
        <Input label="Name" required placeholder="e.g. Solar PV installation" {...register('name', { required: true })} />
        <Input label="Issued by" placeholder="e.g. GTTI, NAQAA" wrapperClassName="sm:col-span-2" {...register('issuingOrganization')} />
        <Input label="Issue date" type="date" {...register('issueDate')} />
        <Input label="Expiry date" type="date" {...register('expiryDate')} />
        <Input label="Certificate / licence number" wrapperClassName="sm:col-span-2" {...register('credentialId')} />
        <Textarea label="Description" rows={3} wrapperClassName="sm:col-span-2" {...register('description')} />
      </form>
    </Modal>
  );
}

function ExperienceForm({ item, onClose }: { item?: Experience; onClose: () => void }) {
  const save = useSave('/job-seekers/me/experiences', item?.id, onClose);
  const { register, handleSubmit, watch } = useForm({
    defaultValues: { jobTitle: item?.jobTitle ?? '', employerName: item?.employerName ?? '', location: item?.location ?? '', employmentType: item?.employmentType ?? '', isInformal: item?.isInformal ?? false, startDate: item?.startDate?.slice(0, 10) ?? '', endDate: item?.endDate?.slice(0, 10) ?? '', isCurrent: item?.isCurrent ?? false, description: item?.description ?? '' },
  });
  const current = watch('isCurrent');
  const submit = handleSubmit((v) => save.mutate(compact({ ...v, endDate: v.isCurrent ? null : v.endDate })));
  return (
    <Modal open onClose={onClose} size="lg" title={item ? 'Edit experience' : 'Add experience'} footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button onClick={submit} loading={save.isPending}>Save</Button></>}>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {save.isError && <Alert tone="error" className="sm:col-span-2">{errorMessage(save.error)}</Alert>}
        <Input label="Job title / role" required placeholder="e.g. Tailor, Shop assistant, Farmer" {...register('jobTitle', { required: true })} />
        <Input label="Employer" hint="Leave empty if self-employed" {...register('employerName')} />
        <Input label="Location" {...register('location')} />
        <Select label="Employment type" options={options(EMPLOYMENT_TYPE_LABEL)} placeholder="Select…" {...register('employmentType')} />
        <Input label="Start date" type="date" required max={new Date().toISOString().slice(0, 10)} {...register('startDate', { required: true })} />
        <Input label="End date" type="date" disabled={current} {...register('endDate')} />
        <Checkbox label="I currently do this work" {...register('isCurrent')} />
        <Checkbox label="Informal work" description="Market trading, farming, family business, casual work…" {...register('isInformal')} />
        <Textarea label="What did you do?" rows={4} wrapperClassName="sm:col-span-2" {...register('description')} />
      </form>
    </Modal>
  );
}
