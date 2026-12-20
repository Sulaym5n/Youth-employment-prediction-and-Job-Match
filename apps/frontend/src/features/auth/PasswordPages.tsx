import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { CheckCircle2, MailCheck, XCircle } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { z } from 'zod';
import { Alert, Button, ButtonLink, Input, LoadingBlock } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { errorMessage, post } from '@/services/api';
import { AuthShell } from './AuthShell';
import { passwordSchema } from './schemas';

export function ForgotPasswordPage() {
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<{ email: string }>({ resolver: zodResolver(z.object({ email: z.string().trim().email('Enter a valid email address') })) });
  const onSubmit = handleSubmit(async ({ email }) => {
    setError(null);
    try {
      await post('/auth/forgot-password', { email });
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  });
  return (
    <AuthShell title="Reset your password" subtitle="We will e-mail you a link to choose a new password." footer={<Link to="/login" className="font-medium text-brand-700 hover:underline dark:text-brand-300">Back to log in</Link>}>
      {done ? (
        <div className="text-center">
          <MailCheck className="mx-auto h-10 w-10 text-brand-600" />
          <p className="mt-3 text-sm text-slate-700 dark:text-slate-300">If an account exists for that email, a reset link is on its way. The link is valid for 60 minutes.</p>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <Input label="Email" type="email" autoComplete="email" {...register('email')} error={formState.errors.email?.message} />
          <Button type="submit" className="w-full" loading={formState.isSubmitting}>
            Send reset link
          </Button>
        </form>
      )}
    </AuthShell>
  );
}

const resetSchema = z.object({ password: passwordSchema, confirm: z.string() }).refine((d) => d.password === d.confirm, { path: ['confirm'], message: 'Passwords do not match' });

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema) });
  const onSubmit = handleSubmit(async ({ password }) => {
    setError(null);
    try {
      await post('/auth/reset-password', { token, password });
      setDone(true);
    } catch (e) {
      setError(errorMessage(e));
    }
  });
  if (!token) return <AuthShell title="Invalid link"><Alert tone="error">This reset link is incomplete. Request a new one.</Alert></AuthShell>;
  return (
    <AuthShell title="Choose a new password">
      {done ? (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <p className="text-sm">Your password has been updated. All other sessions were signed out.</p>
          <ButtonLink to="/login" className="w-full">Log in</ButtonLink>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <Input label="New password" type="password" autoComplete="new-password" {...register('password')} error={formState.errors.password?.message} />
          <Input label="Confirm new password" type="password" autoComplete="new-password" {...register('confirm')} error={formState.errors.confirm?.message} />
          <Button type="submit" className="w-full" loading={formState.isSubmitting}>Update password</Button>
        </form>
      )}
    </AuthShell>
  );
}

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const { user, reloadUser } = useAuth();
  const started = useRef(false);
  const verify = useMutation({ mutationFn: () => post('/auth/verify-email', { token }), onSuccess: () => user && reloadUser() });
  useEffect(() => {
    if (token && !started.current) {
      started.current = true;
      verify.mutate();
    }
  }, [token, verify]);
  return (
    <AuthShell title="E-mail verification">
      {!token && <Alert tone="error">This verification link is incomplete.</Alert>}
      {verify.isPending && <LoadingBlock label="Verifying…" className="py-6" />}
      {verify.isSuccess && (
        <div className="space-y-4 text-center">
          <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
          <p className="text-sm">Thank you — your e-mail address is confirmed.</p>
          <ButtonLink to={user ? '/' : '/login'} className="w-full">Continue</ButtonLink>
        </div>
      )}
      {verify.isError && (
        <div className="space-y-3 text-center">
          <XCircle className="mx-auto h-10 w-10 text-red-600" />
          <p className="text-sm">{errorMessage(verify.error)}</p>
          <p className="text-xs text-slate-500">Log in and use "Resend link" on your dashboard to get a new one.</p>
        </div>
      )}
    </AuthShell>
  );
}
