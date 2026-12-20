import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Plus, Save, Send, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { z } from 'zod';
import { Alert, Badge, Button, Card, CardBody, CardHeader, Checkbox, ErrorState, Input, LoadingBlock, PageHeader, Select, Textarea, VacancyStatusBadge, useToast } from '@/components/ui';
import { useCategories } from '@/hooks/useReferenceData';
import { EDUCATION_LABEL, EMPLOYMENT_TYPE_LABEL, JOB_TYPE_LABEL, options, REGION_LABEL, SALARY_PERIOD_LABEL } from '@/lib/labels';
import { errorMessage, get, post, put } from '@/services/api';
import type { EmployerVacancy } from '@/types/api';

const optionalInt = z
  .string()
  .optional()
  .refine((v) => !v || /^\d+$/.test(v), 'Enter a whole number');

const schema = z
  .object({
    title: z.string().trim().min(3, 'At least 3 characters').max(140),
    description: z.string().trim().min(30, 'Describe the job in at least 30 characters').max(10000),
    responsibilities: z.string().max(5000).optional(),
    categoryId: z.string().optional(),
    region: z.string().optional(),
    location: z.string().max(120).optional(),
    isRemote: z.boolean(),
    employmentType: z.string().min(1, 'Required'),
    jobType: z.string().min(1),
    educationRequirement: z.string().optional(),
    educationRequirementMandatory: z.boolean(),
    minExperienceYears: optionalInt,
    salaryMin: optionalInt,
    salaryMax: optionalInt,
    salaryPeriod: z.string(),
    positions: optionalInt,
    applicationDeadline: z.string().optional(),
    applicationMethod: z.string(),
    externalApplicationUrl: z.string().url('Enter a full URL starting with https://').optional().or(z.literal('')),
  })
  .refine((d) => !d.salaryMin || !d.salaryMax || Number(d.salaryMax) >= Number(d.salaryMin), { path: ['salaryMax'], message: 'Must be at least the minimum' })
  .refine((d) => d.applicationMethod !== 'EXTERNAL' || !!d.externalApplicationUrl, { path: ['externalApplicationUrl'], message: 'Required for external applications' });

type Form = z.infer<typeof schema>;

const DEFAULTS: Form = {
  title: '', description: '', responsibilities: '', categoryId: '', region: '', location: '', isRemote: false, employmentType: 'FULL_TIME', jobType: 'GENERAL',
  educationRequirement: '', educationRequirementMandatory: false, minExperienceYears: '0', salaryMin: '', salaryMax: '', salaryPeriod: 'MONTHLY', positions: '1',
  applicationDeadline: '', applicationMethod: 'PLATFORM', externalApplicationUrl: '',
};

function toForm(v: EmployerVacancy): Form {
  return {
    title: v.title, description: v.description, responsibilities: v.responsibilities ?? '', categoryId: v.category?.id ?? '', region: v.region ?? '', location: v.location ?? '', isRemote: v.isRemote,
    employmentType: v.employmentType, jobType: v.jobType, educationRequirement: v.educationRequirement ?? '', educationRequirementMandatory: v.educationRequirementMandatory,
    minExperienceYears: String(v.minExperienceYears), salaryMin: v.salaryMin?.toString() ?? '', salaryMax: v.salaryMax?.toString() ?? '', salaryPeriod: v.salaryPeriod, positions: String(v.positions),
    applicationDeadline: v.applicationDeadline?.slice(0, 10) ?? '', applicationMethod: v.applicationMethod, externalApplicationUrl: v.externalApplicationUrl ?? '',
  };
}

function toBody(f: Form, skills: { required: string[]; preferred: string[] }, requirements: string[]) {
  // empty optional fields are sent as null so that clearing a field on edit really clears it
  const num = (v?: string) => (v ? Number(v) : null);
  return {
    title: f.title,
    description: f.description,
    responsibilities: f.responsibilities || null,
    categoryId: f.categoryId || null,
    region: f.region || null,
    location: f.location || null,
    isRemote: f.isRemote,
    employmentType: f.employmentType,
    jobType: f.jobType,
    educationRequirement: f.educationRequirement || null,
    educationRequirementMandatory: !!f.educationRequirement && f.educationRequirementMandatory,
    minExperienceYears: num(f.minExperienceYears) ?? 0,
    salaryMin: num(f.salaryMin),
    salaryMax: num(f.salaryMax),
    salaryPeriod: f.salaryPeriod,
    positions: num(f.positions) ?? 1,
    // deadline is the end of the chosen day in Gambia time (UTC+0)
    applicationDeadline: f.applicationDeadline ? `${f.applicationDeadline}T23:59:59Z` : null,
    applicationMethod: f.applicationMethod,
    externalApplicationUrl: f.applicationMethod === 'EXTERNAL' ? f.externalApplicationUrl : null,
    requiredSkills: skills.required,
    preferredSkills: skills.preferred,
    mandatoryRequirements: requirements,
  };
}

export function VacancyFormPage() {
  const { id } = useParams();
  const isEdit = !!id;
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const categories = useCategories();
  const existing = useQuery({ queryKey: ['employer-vacancy', id], queryFn: () => get<EmployerVacancy>(`/employer/jobs/${id}`), enabled: isEdit });
  const { register, handleSubmit, reset, watch, formState: { errors } } = useForm<Form>({ resolver: zodResolver(schema), defaultValues: DEFAULTS });
  const [required, setRequired] = useState<string[]>([]);
  const [preferred, setPreferred] = useState<string[]>([]);
  const [requirements, setRequirements] = useState<string[]>([]);

  useEffect(() => {
    if (existing.data) {
      reset(toForm(existing.data));
      setRequired(existing.data.requiredSkills);
      setPreferred(existing.data.preferredSkills);
      setRequirements(existing.data.mandatoryRequirements);
    }
  }, [existing.data, reset]);

  const save = useMutation({
    mutationFn: async ({ form, publish }: { form: Form; publish: boolean }) => {
      const body = toBody(form, { required, preferred }, requirements);
      const saved = isEdit ? await put<EmployerVacancy>(`/employer/jobs/${id}`, body) : await post<EmployerVacancy>('/employer/jobs', body);
      if (publish && saved.status !== 'PUBLISHED') return post<EmployerVacancy>(`/employer/jobs/${saved.id}/publish`);
      return saved;
    },
    onSuccess: (v, { publish }) => {
      qc.invalidateQueries({ queryKey: ['employer-vacancies'] });
      qc.invalidateQueries({ queryKey: ['employer-dashboard'] });
      qc.setQueryData(['employer-vacancy', v.id], v);
      toast.success(publish ? 'Vacancy published — matching job seekers will be notified' : 'Vacancy saved');
      if (!isEdit) navigate(`/employer/jobs/${v.id}`, { replace: true });
    },
  });

  if (isEdit && existing.isLoading) return <LoadingBlock />;
  if (isEdit && existing.isError) return <ErrorState error={existing.error} />;
  const status = existing.data?.status;
  const method = watch('applicationMethod');
  const education = watch('educationRequirement');

  return (
    <>
      <Link to="/employer/jobs" className="mb-4 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400"><ArrowLeft className="h-4 w-4" /> Vacancies</Link>
      <PageHeader title={isEdit ? 'Edit vacancy' : 'New vacancy'} description={status ? <VacancyStatusBadge status={status} /> : 'Saved as a draft until you publish it.'} />
      <form onSubmit={handleSubmit((form) => save.mutate({ form, publish: false }))} className="space-y-6" noValidate>
        {save.isError && <Alert tone="error">{errorMessage(save.error)}</Alert>}
        <Card>
          <CardHeader title="The job" />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Input label="Job title" required wrapperClassName="sm:col-span-2" {...register('title')} error={errors.title?.message} />
            <Select label="Category" options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))} placeholder="Select…" hint="Required to publish" {...register('categoryId')} />
            <Select label="Kind of job" options={options(JOB_TYPE_LABEL)} {...register('jobType')} />
            <Select label="Employment type" required options={options(EMPLOYMENT_TYPE_LABEL)} {...register('employmentType')} error={errors.employmentType?.message} />
            <Input label="Number of positions" type="number" min={1} {...register('positions')} error={errors.positions?.message} />
            <Textarea label="Description" required rows={7} wrapperClassName="sm:col-span-2" {...register('description')} error={errors.description?.message} />
            <Textarea label="Responsibilities" rows={4} wrapperClassName="sm:col-span-2" {...register('responsibilities')} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Location" />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Select label="Region" options={options(REGION_LABEL)} placeholder="Select…" hint="Required unless remote" {...register('region')} />
            <Input label="Town / area" placeholder="e.g. Serrekunda" {...register('location')} />
            <Checkbox label="This job can be done remotely" {...register('isRemote')} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Requirements" description="Only ask for what the job truly needs. Many good candidates have no formal qualifications." />
          <CardBody className="space-y-5">
            <TagInput label="Required skills" values={required} onChange={setRequired} placeholder="e.g. Welding" tone="brand" />
            <TagInput label="Preferred skills (nice to have)" values={preferred} onChange={setPreferred} placeholder="e.g. Driving" />
            <TagInput label="Other mandatory requirements" values={requirements} onChange={setRequirements} placeholder="e.g. Valid driving licence" maxLen={200} maxItems={15} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Education" options={options(EDUCATION_LABEL)} placeholder="No formal education required" {...register('educationRequirement')} />
              <Input label="Minimum years of experience" type="number" min={0} max={40} {...register('minExperienceYears')} error={errors.minExperienceYears?.message} />
              {education && <Checkbox label="Education level is mandatory" description="Otherwise it is shown as a preference. Applicants are never rejected automatically." {...register('educationRequirementMandatory')} />}
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Salary & applications" />
          <CardBody className="grid gap-4 sm:grid-cols-3">
            <Input label="Minimum salary (GMD)" type="number" min={0} {...register('salaryMin')} error={errors.salaryMin?.message} />
            <Input label="Maximum salary (GMD)" type="number" min={0} {...register('salaryMax')} error={errors.salaryMax?.message} />
            <Select label="Paid" options={options(SALARY_PERIOD_LABEL)} {...register('salaryPeriod')} />
            <Input label="Application deadline" type="date" min={new Date().toISOString().slice(0, 10)} {...register('applicationDeadline')} />
            <Select label="How to apply" options={[{ value: 'PLATFORM', label: 'On Gambia Jobs' }, { value: 'EXTERNAL', label: 'On our website' }]} {...register('applicationMethod')} />
            {method === 'EXTERNAL' && <Input label="Application URL" type="url" placeholder="https://" {...register('externalApplicationUrl')} error={errors.externalApplicationUrl?.message} />}
          </CardBody>
        </Card>

        <div className="sticky bottom-4 flex flex-wrap justify-end gap-2 rounded-xl border border-slate-200 bg-white/90 p-3 shadow-lg backdrop-blur dark:border-slate-800 dark:bg-slate-900/90">
          <Button type="submit" variant="outline" loading={save.isPending && !save.variables?.publish} icon={<Save className="h-4 w-4" />}>
            {status === 'PUBLISHED' ? 'Save changes' : 'Save draft'}
          </Button>
          {status !== 'PUBLISHED' && (
            <Button type="button" loading={save.isPending && save.variables?.publish} icon={<Send className="h-4 w-4" />} onClick={handleSubmit((form) => save.mutate({ form, publish: true }))}>
              Save & publish
            </Button>
          )}
        </div>
      </form>
    </>
  );
}

function TagInput({ label, values, onChange, placeholder, tone, maxLen = 60, maxItems = 20 }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder: string; tone?: 'brand'; maxLen?: number; maxItems?: number }) {
  const [draft, setDraft] = useState('');
  const full = values.length >= maxItems; // mirrors the API's ArrayMaxSize
  const add = () => {
    const v = draft.trim();
    if (v && !full && !values.some((x) => x.toLowerCase() === v.toLowerCase())) onChange([...values, v]);
    setDraft('');
  };
  return (
    <div>
      <p className="mb-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">{label}</p>
      <div className="flex gap-2">
        <input
          value={draft}
          maxLength={maxLen}
          disabled={full}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ',') {
              e.preventDefault();
              add();
            }
          }}
          placeholder={placeholder}
          className="h-10 flex-1 rounded-lg border border-slate-300 bg-white px-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-900"
          aria-label={label}
        />
        <Button variant="outline" onClick={add} icon={<Plus className="h-4 w-4" />}>Add</Button>
      </div>
      {values.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {values.map((v) => (
            <Badge key={v} tone={tone ?? 'slate'}>
              {v}
              <button type="button" onClick={() => onChange(values.filter((x) => x !== v))} aria-label={`Remove ${v}`} className="ml-0.5 hover:text-red-600"><X className="h-3 w-3" /></button>
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
