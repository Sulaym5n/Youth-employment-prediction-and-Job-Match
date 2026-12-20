import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useSearchParams } from 'react-router-dom';
import { Alert, Button, Card, CardBody, CardHeader, Checkbox, ErrorState, Input, LoadingBlock, PageHeader, ProgressBar, Select, Textarea, useToast } from '@/components/ui';
import { useCategories } from '@/hooks/useReferenceData';
import { EDUCATION_LABEL, EMPLOYMENT_TYPE_LABEL, GENDER_LABEL, options, REGION_LABEL } from '@/lib/labels';
import { errorMessage, put } from '@/services/api';
import type { EmploymentType, Profile, Region } from '@/types/api';
import { useProfile } from './hooks';

interface FormValues {
  firstName: string;
  lastName: string;
  phone: string;
  headline: string;
  summary: string;
  dateOfBirth: string;
  gender: string;
  region: string;
  town: string;
  highestEducationLevel: string;
  yearsOfExperience: string;
  willingToRelocate: boolean;
  expectedSalaryMin: string;
}

function toForm(p: Profile): FormValues {
  return {
    firstName: p.firstName,
    lastName: p.lastName,
    phone: p.phone ?? '',
    headline: p.headline ?? '',
    summary: p.summary ?? '',
    dateOfBirth: p.dateOfBirth?.slice(0, 10) ?? '',
    gender: p.gender ?? '',
    region: p.region ?? '',
    town: p.town ?? '',
    highestEducationLevel: p.highestEducationLevel ?? '',
    yearsOfExperience: String(p.yearsOfExperience ?? 0),
    willingToRelocate: p.willingToRelocate,
    expectedSalaryMin: p.expectedSalaryMin != null ? String(p.expectedSalaryMin) : '',
  };
}

export function ProfilePage() {
  const profile = useProfile();
  const categories = useCategories();
  const qc = useQueryClient();
  const toast = useToast();
  const [params] = useSearchParams();
  const { register, handleSubmit, reset } = useForm<FormValues>();
  const [regions, setRegions] = useState<Region[]>([]);
  const [types, setTypes] = useState<EmploymentType[]>([]);
  const [cats, setCats] = useState<string[]>([]);

  useEffect(() => {
    if (profile.data) {
      reset(toForm(profile.data));
      setRegions(profile.data.preferredRegions);
      setTypes(profile.data.preferredEmploymentTypes);
      setCats(profile.data.preferredCategories.map((c) => c.id));
    }
  }, [profile.data, reset]);

  const save = useMutation({
    mutationFn: (v: FormValues) => {
      const body: Record<string, unknown> = {
        firstName: v.firstName,
        lastName: v.lastName,
        headline: v.headline,
        summary: v.summary,
        town: v.town,
        willingToRelocate: v.willingToRelocate,
        yearsOfExperience: Number(v.yearsOfExperience || 0),
        preferredRegions: regions,
        preferredEmploymentTypes: types,
        preferredCategoryIds: cats,
      };
      // null clears a field the user emptied
      body.phone = v.phone || null;
      body.dateOfBirth = v.dateOfBirth || null;
      body.gender = v.gender || null;
      body.region = v.region || null;
      body.highestEducationLevel = v.highestEducationLevel || null;
      body.expectedSalaryMin = v.expectedSalaryMin ? Number(v.expectedSalaryMin) : null;
      return put<Profile>('/job-seekers/me', body);
    },
    onSuccess: (p) => {
      qc.setQueryData(['profile'], p);
      qc.invalidateQueries({ queryKey: ['recommendations'] });
      toast.success('Profile saved');
    },
  });

  if (profile.isLoading) return <LoadingBlock />;
  if (profile.isError) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;
  const p = profile.data!;
  const toggle = <T,>(list: T[], v: T, set: (x: T[]) => void) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);

  return (
    <>
      <PageHeader title="My profile" description="This information helps us match you with jobs and is shared with employers you apply to." />
      {params.get('welcome') && <Alert tone="success" className="mb-6" title="Welcome to Gambia Jobs!">Start by filling in your details below. You do not need formal qualifications — your skills and experience count.</Alert>}
      <Card className="mb-6">
        <CardBody>
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium">Profile completion</span>
            <span className="font-semibold">{p.completion.percentage}%</span>
          </div>
          <ProgressBar value={p.completion.percentage} className="mt-2" />
          {p.completion.missing.length > 0 && <p className="mt-2 text-xs text-slate-500">Still missing: {p.completion.missing.join(' · ')}</p>}
        </CardBody>
      </Card>

      <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-6">
        {save.isError && <Alert tone="error">{errorMessage(save.error)}</Alert>}
        <Card>
          <CardHeader title="Personal information" />
          <CardBody className="grid gap-4 sm:grid-cols-2">
            <Input label="First name" required {...register('firstName', { required: true })} />
            <Input label="Last name" required {...register('lastName', { required: true })} />
            <Input label="Phone" type="tel" {...register('phone')} />
            <Input label="Date of birth" type="date" max={new Date().toISOString().slice(0, 10)} {...register('dateOfBirth')} />
            <Select label="Gender" options={options(GENDER_LABEL)} placeholder="Select…" {...register('gender')} />
            <Select label="Region (where you live)" options={options(REGION_LABEL)} placeholder="Select…" {...register('region')} />
            <Input label="Town / village" {...register('town')} />
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Professional summary" />
          <CardBody className="grid gap-4">
            <Input label="Headline" placeholder="e.g. Qualified electrician with solar installation experience" maxLength={160} {...register('headline')} />
            <Textarea label="About you" rows={5} maxLength={3000} placeholder="Describe your experience, strengths and the kind of work you want." {...register('summary')} />
            <div className="grid gap-4 sm:grid-cols-2">
              <Select label="Highest education level" options={options(EDUCATION_LABEL)} placeholder="Select…" hint='Choose "No formal education" if that applies — many jobs do not require it.' {...register('highestEducationLevel')} />
              <Input label="Years of work experience (including informal work)" type="number" min={0} max={60} hint="Calculated automatically once you add experience entries" {...register('yearsOfExperience')} />
            </div>
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Job preferences" description="Used for recommendations and new-vacancy alerts." />
          <CardBody className="space-y-6">
            <div>
              <p className="mb-2 text-sm font-medium">Preferred job categories <span className="font-normal text-slate-500">({cats.length}/{MAX_CATEGORIES})</span></p>
              <div className="flex flex-wrap gap-2">
                {categories.data?.map((c) => (
                  <Chip key={c.id} active={cats.includes(c.id)} disabled={!cats.includes(c.id) && cats.length >= MAX_CATEGORIES} onClick={() => toggle(cats, c.id, setCats)}>{c.name}</Chip>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Preferred locations</p>
              <div className="flex flex-wrap gap-2">
                {options(REGION_LABEL).map((r) => (
                  <Chip key={r.value} active={regions.includes(r.value)} onClick={() => toggle(regions, r.value, setRegions)}>{r.label}</Chip>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-sm font-medium">Employment types</p>
              <div className="flex flex-wrap gap-2">
                {options(EMPLOYMENT_TYPE_LABEL).map((t) => (
                  <Chip key={t.value} active={types.includes(t.value)} onClick={() => toggle(types, t.value, setTypes)}>{t.label}</Chip>
                ))}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Input label="Expected monthly salary (GMD)" type="number" min={0} {...register('expectedSalaryMin')} />
              <div className="flex items-end pb-2">
                <Checkbox label="I am willing to relocate" {...register('willingToRelocate')} />
              </div>
            </div>
          </CardBody>
        </Card>

        <div className="sticky bottom-4 flex justify-end">
          <Button type="submit" size="lg" loading={save.isPending}>
            Save profile
          </Button>
        </div>
      </form>
    </>
  );
}

/** Same limit as the API (ArrayMaxSize on preferredCategoryIds). */
const MAX_CATEGORIES = 10;

function Chip({ active, onClick, children, disabled }: { active: boolean; onClick: () => void; children: React.ReactNode; disabled?: boolean }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        active
          ? 'rounded-full border border-brand-600 bg-brand-600 px-3 py-1.5 text-sm font-medium text-white'
          : 'rounded-full border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-700 hover:border-brand-400 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
      }
    >
      {children}
    </button>
  );
}
