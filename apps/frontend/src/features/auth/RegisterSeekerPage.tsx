import { zodResolver } from '@hookform/resolvers/zod';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate } from 'react-router-dom';
import type { z } from 'zod';
import { Alert, Button, Checkbox, Input } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { errorMessage, post } from '@/services/api';
import type { Session } from '@/types/api';
import { AuthShell } from './AuthShell';
import { seekerRegisterSchema } from './schemas';

type Form = z.infer<typeof seekerRegisterSchema>;

export function RegisterSeekerPage() {
  const { startSession } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Form>({ resolver: zodResolver(seekerRegisterSchema) });

  const onSubmit = handleSubmit(async ({ confirmPassword: _c, terms: _t, phone, ...values }) => {
    setError(null);
    try {
      const session = await post<Session>('/auth/job-seeker/register', { ...values, ...(phone ? { phone } : {}) });
      startSession(session);
      navigate('/seeker/profile?welcome=1', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    }
  });

  return (
    <AuthShell title="Create your job seeker profile" subtitle="Free for everyone — with or without formal qualifications." footer={<>Hiring instead? <Link to="/register/employer" className="font-medium text-brand-700 hover:underline dark:text-brand-300">Register a company</Link></>}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        {error && <Alert tone="error">{error}</Alert>}
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First name" autoComplete="given-name" required {...register('firstName')} error={errors.firstName?.message} />
          <Input label="Last name" autoComplete="family-name" required {...register('lastName')} error={errors.lastName?.message} />
        </div>
        <Input label="Email" type="email" autoComplete="email" required {...register('email')} error={errors.email?.message} />
        <Input label="Phone number" type="tel" autoComplete="tel" placeholder="+220 …" {...register('phone')} error={errors.phone?.message} hint="Optional — employers may call you about interviews" />
        <Input label="Password" type="password" autoComplete="new-password" required {...register('password')} error={errors.password?.message} hint="At least 8 characters with a letter and a number" />
        <Input label="Confirm password" type="password" autoComplete="new-password" required {...register('confirmPassword')} error={errors.confirmPassword?.message} />
        <Checkbox label="I agree to the terms of use and privacy policy" {...register('terms')} />
        {errors.terms && <p className="text-xs text-red-600">{errors.terms.message}</p>}
        <Button type="submit" size="lg" className="w-full" loading={isSubmitting}>
          Create account
        </Button>
      </form>
    </AuthShell>
  );
}
