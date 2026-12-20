import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import { Alert, Button, Checkbox, Input, Select } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { options, REGION_LABEL } from '@/lib/labels';
import { errorMessage, post } from '@/services/api';
import type { Session } from '@/types/api';
import { AuthShell } from './AuthShell';
import { employerRegisterSchema } from './schemas';

type Form = z.infer<typeof employerRegisterSchema>;

export function RegisterEmployerPage() {
  const { startSession } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(employerRegisterSchema) });

  const onSubmit = handleSubmit(async ({ confirmPassword: _c, terms: _t, ...v }) => {
    setError(null);
    const body = Object.fromEntries(Object.entries(v).filter(([, val]) => val !== '' && val !== undefined));
    try {
      const session = await post<Session>('/auth/employer/register', body);
      startSession(session);
      navigate('/employer?welcome=1', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <AuthShell wide title="Register your company" subtitle="Our team verifies every employer before vacancies go live. You can prepare drafts in the meantime." footer={<>Looking for work? <Link to="/register/job-seeker" className="font-medium text-brand-700 hover:underline dark:text-brand-300">Create a job seeker profile</Link></>}>
      <form onSubmit={onSubmit} className="space-y-6" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <fieldset className="space-y-4">
          <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Company</legend>
          <Input label="Company name" required {...register('companyName')} error={errors.companyName?.message} />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="Industry" placeholder="e.g. Construction, Hospitality" {...register('industry')} error={errors.industry?.message} />
            <Select label="Region" options={options(REGION_LABEL)} placeholder="Select…" {...register('region')} />
          </div>
          <Input label="Business registration number" hint="Optional, but it speeds up verification" {...register('registrationNumber')} error={errors.registrationNumber?.message} />
        </fieldset>
        <fieldset className="space-y-4">
          <legend className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Your account</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="First name" required autoComplete="given-name" {...register('firstName')} error={errors.firstName?.message} />
            <Input label="Last name" required autoComplete="family-name" {...register('lastName')} error={errors.lastName?.message} />
            <Input label="Work email" type="email" required autoComplete="email" {...register('email')} error={errors.email?.message} />
            <Input label="Phone number" type="tel" autoComplete="tel" {...register('phone')} error={errors.phone?.message} />
            <Input label="Password" type="password" required autoComplete="new-password" {...register('password')} error={errors.password?.message} />
            <Input label="Confirm password" type="password" required autoComplete="new-password" {...register('confirmPassword')} error={errors.confirmPassword?.message} />
          </div>
        </fieldset>
        <Checkbox label="I confirm I am authorised to recruit on behalf of this company and accept the terms of use" {...register('terms')} />
        {errors.terms && <p className="text-xs text-red-600">{errors.terms.message}</p>}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Register company
        </Button>
      </form>
    </AuthShell>
  );
}
