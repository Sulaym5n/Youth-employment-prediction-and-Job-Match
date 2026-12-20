import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { z } from 'zod';
import { Alert, Button, Card, CardBody, CardHeader, Checkbox, Input, PageHeader, useToast } from '@/components/ui';
import { passwordSchema } from '@/features/auth/schemas';
import { useAuth } from '@/hooks/useAuth';
import { errorMessage, get, patch, post, put } from '@/services/api';
import type { Profile, User } from '@/types/api';

export function SettingsPage() {
  const { user } = useAuth();
  return (
    <>
      <PageHeader title="Settings" description="Manage your account, security and notifications." />
      <div className="grid gap-6 lg:grid-cols-2">
        <AccountCard />
        <PasswordCard />
        {user?.role === 'JOB_SEEKER' && <NotificationPrefsCard />}
        {user?.role !== 'ADMIN' && <DeactivateCard />}
      </div>
    </>
  );
}

function AccountCard() {
  const { user, reloadUser } = useAuth();
  const toast = useToast();
  const { register, handleSubmit, reset } = useForm({ defaultValues: { firstName: user?.firstName ?? '', lastName: user?.lastName ?? '', phone: user?.phone ?? '' } });
  useEffect(() => reset({ firstName: user?.firstName ?? '', lastName: user?.lastName ?? '', phone: user?.phone ?? '' }), [user, reset]);
  const save = useMutation({
    mutationFn: (v: { firstName: string; lastName: string; phone: string }) => patch<User>('/users/me', { firstName: v.firstName, lastName: v.lastName, phone: v.phone || null }),
    onSuccess: async () => {
      await reloadUser();
      toast.success('Account updated');
    },
  });
  return (
    <Card>
      <CardHeader title="Account" description={user?.email} />
      <CardBody>
        <form onSubmit={handleSubmit((v) => save.mutate(v))} className="space-y-4">
          {save.isError && <Alert tone="error">{errorMessage(save.error)}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Input label="First name" {...register('firstName', { required: true })} />
            <Input label="Last name" {...register('lastName', { required: true })} />
          </div>
          <Input label="Phone" type="tel" {...register('phone')} />
          <Button type="submit" loading={save.isPending}>Save</Button>
        </form>
      </CardBody>
    </Card>
  );
}

const pwSchema = z.object({ currentPassword: z.string().min(1, 'Required'), newPassword: passwordSchema, confirm: z.string() }).refine((d) => d.newPassword === d.confirm, { path: ['confirm'], message: 'Passwords do not match' });

function PasswordCard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<z.infer<typeof pwSchema>>({ resolver: zodResolver(pwSchema) });
  const submit = handleSubmit(async (v) => {
    setError(null);
    try {
      await post('/auth/change-password', { currentPassword: v.currentPassword, newPassword: v.newPassword });
      await logout();
      navigate('/login', { replace: true });
    } catch (e) {
      setError(errorMessage(e));
    }
  });
  return (
    <Card>
      <CardHeader title="Change password" description="You will be signed out of all devices." />
      <CardBody>
        <form onSubmit={submit} className="space-y-4" noValidate>
          {error && <Alert tone="error">{error}</Alert>}
          <Input label="Current password" type="password" autoComplete="current-password" {...register('currentPassword')} error={formState.errors.currentPassword?.message} />
          <Input label="New password" type="password" autoComplete="new-password" {...register('newPassword')} error={formState.errors.newPassword?.message} />
          <Input label="Confirm new password" type="password" autoComplete="new-password" {...register('confirm')} error={formState.errors.confirm?.message} />
          <Button type="submit" loading={formState.isSubmitting}>Update password</Button>
        </form>
      </CardBody>
    </Card>
  );
}

function NotificationPrefsCard() {
  const qc = useQueryClient();
  const toast = useToast();
  const profile = useQuery({ queryKey: ['profile'], queryFn: () => get<Profile>('/job-seekers/me') });
  const save = useMutation({
    mutationFn: (body: Partial<Pick<Profile, 'notifyNewVacancies' | 'notifyApplicationUpdates' | 'emailNotifications'>>) => put('/job-seekers/me/notification-preferences', body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['profile'] });
      toast.success('Preferences saved');
    },
    onError: (e) => toast.error(errorMessage(e)),
  });
  const p = profile.data;
  return (
    <Card>
      <CardHeader title="Notifications" />
      <CardBody className="space-y-4">
        {p && (
          <>
            <Checkbox label="New vacancy alerts" description="When a job matching your skills, categories or region is published" checked={p.notifyNewVacancies} onChange={(e) => save.mutate({ notifyNewVacancies: e.target.checked })} />
            <Checkbox label="Application updates by e-mail" description="Status changes and interview invitations (always shown in the app)" checked={p.notifyApplicationUpdates} onChange={(e) => save.mutate({ notifyApplicationUpdates: e.target.checked })} />
            <Checkbox label="Allow e-mail notifications" description="Turn off to receive notifications in the app only" checked={p.emailNotifications} onChange={(e) => save.mutate({ emailNotifications: e.target.checked })} />
          </>
        )}
      </CardBody>
    </Card>
  );
}

function DeactivateCard() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const deactivate = useMutation({
    mutationFn: () => post('/users/me/deactivate', { password }),
    onSuccess: async () => {
      await logout();
      navigate('/', { replace: true });
    },
  });
  return (
    <Card className="border-red-200 dark:border-red-900/60">
      <CardHeader title="Deactivate account" description="You will no longer be able to log in. Contact support to reactivate." />
      <CardBody className="space-y-3">
        {deactivate.isError && <Alert tone="error">{errorMessage(deactivate.error)}</Alert>}
        <Input label="Confirm with your password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <Button variant="danger" disabled={!password} loading={deactivate.isPending} onClick={() => confirm('Deactivate your account?') && deactivate.mutate()}>
          Deactivate account
        </Button>
      </CardBody>
    </Card>
  );
}
