import { zodResolver } from '@hookform/resolvers/zod';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldPlus } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Alert, Badge, Button, Input, Modal, PageHeader, Pagination, Select, Textarea, useToast } from '@/components/ui';
import { passwordSchema } from '@/features/auth/schemas';
import { useAuth } from '@/hooks/useAuth';
import { useDebounce } from '@/hooks/useDebounce';
import { formatDate, timeAgo } from '@/lib/format';
import { EDUCATION_LABEL, REGION_LABEL } from '@/lib/labels';
import { errorMessage, getPage, patch, post } from '@/services/api';
import type { AccountStatus, CompanyStatus, EducationLevel, Region, Role } from '@/types/api';
import { DataTable, SearchBox } from './Table';

interface AdminUser {
  id: string;
  email: string;
  role: Role;
  status: AccountStatus;
  firstName: string;
  lastName: string;
  phone: string | null;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
  company: { id: string; name: string; status: CompanyStatus } | null;
  jobSeekerProfile: { region: Region | null; highestEducationLevel: EducationLevel | null } | null;
}

const ROLE_LABEL: Record<Role, string> = { JOB_SEEKER: 'Job seeker', EMPLOYER: 'Employer', ADMIN: 'Administrator' };
const STATUS_TONE = { ACTIVE: 'emerald', SUSPENDED: 'red', DEACTIVATED: 'slate' } as const;

export function UsersPage() {
  const { user: me } = useAuth();
  const [q, setQ] = useState('');
  const [role, setRole] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [editing, setEditing] = useState<AdminUser | null>(null);
  const [creating, setCreating] = useState(false);
  const dq = useDebounce(q);
  const list = useQuery({ queryKey: ['admin-users', dq, role, status, page], queryFn: () => getPage<AdminUser>('/admin/users', { q: dq, role, status, page }), placeholderData: keepPreviousData });

  return (
    <>
      <PageHeader title="Users" description="All accounts on the platform." actions={<Button icon={<ShieldPlus className="h-4 w-4" />} onClick={() => setCreating(true)}>New administrator</Button>} />
      <div className="mb-4 flex flex-wrap gap-3">
        <SearchBox value={q} onChange={(v) => { setQ(v); setPage(1); }} placeholder="Search name or email" />
        <Select aria-label="Role" className="w-44" value={role} onChange={(e) => { setRole(e.target.value); setPage(1); }} placeholder="All roles" options={Object.entries(ROLE_LABEL).map(([value, label]) => ({ value, label }))} />
        <Select aria-label="Status" className="w-44" value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} placeholder="All statuses" options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'SUSPENDED', label: 'Suspended' }, { value: 'DEACTIVATED', label: 'Deactivated' }]} />
      </div>
      <DataTable
        rows={list.data?.data}
        loading={list.isLoading}
        error={list.error}
        onRetry={() => list.refetch()}
        empty="No users match these filters"
        columns={[
          { header: 'Name', cell: (u) => <><p className="font-medium">{u.firstName} {u.lastName}</p><p className="text-xs text-slate-500">{u.email}{!u.emailVerifiedAt && ' · unverified'}</p></> },
          { header: 'Role', cell: (u) => <><p>{ROLE_LABEL[u.role]}</p>{u.company && <p className="text-xs text-slate-500">{u.company.name} ({u.company.status.toLowerCase()})</p>}</> },
          { header: 'Profile', cell: (u) => u.jobSeekerProfile ? <span className="text-xs">{u.jobSeekerProfile.region ? REGION_LABEL[u.jobSeekerProfile.region] : '—'} · {u.jobSeekerProfile.highestEducationLevel ? EDUCATION_LABEL[u.jobSeekerProfile.highestEducationLevel] : '—'}</span> : '—' },
          { header: 'Joined', cell: (u) => formatDate(u.createdAt) },
          { header: 'Last login', cell: (u) => (u.lastLoginAt ? timeAgo(u.lastLoginAt) : 'Never') },
          { header: 'Status', cell: (u) => <Badge tone={STATUS_TONE[u.status]}>{u.status.toLowerCase()}</Badge> },
          { header: '', cell: (u) => (u.id === me?.id ? <span className="text-xs text-slate-400">You</span> : <Button size="sm" variant="outline" onClick={() => setEditing(u)}>Change status</Button>) },
        ]}
      />
      <Pagination meta={list.data?.meta} onPage={setPage} />
      {editing && <StatusModal user={editing} onClose={() => setEditing(null)} />}
      {creating && <CreateAdminModal onClose={() => setCreating(false)} />}
    </>
  );
}

function StatusModal({ user, onClose }: { user: AdminUser; onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const [status, setStatus] = useState<AccountStatus>(user.status === 'ACTIVE' ? 'SUSPENDED' : 'ACTIVE');
  const [reason, setReason] = useState('');
  const m = useMutation({
    mutationFn: () => patch(`/admin/users/${user.id}/status`, { status, ...(reason.trim() ? { reason: reason.trim() } : {}) }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Account status updated');
      onClose();
    },
  });
  return (
    <Modal
      open
      onClose={onClose}
      title={`${user.firstName} ${user.lastName}`}
      description={user.email}
      footer={<><Button variant="ghost" onClick={onClose}>Cancel</Button><Button variant={status === 'ACTIVE' ? 'primary' : 'danger'} loading={m.isPending} disabled={status === user.status} onClick={() => m.mutate()}>Save</Button></>}
    >
      <div className="space-y-4">
        <Select label="New status" value={status} onChange={(e) => setStatus(e.target.value as AccountStatus)} options={[{ value: 'ACTIVE', label: 'Active' }, { value: 'SUSPENDED', label: 'Suspended — cannot sign in' }, { value: 'DEACTIVATED', label: 'Deactivated' }]} />
        {status !== 'ACTIVE' && <Alert tone="warning">The user is signed out of all devices immediately.</Alert>}
        <Textarea label="Reason (recorded in the audit log)" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        {m.isError && <Alert tone="error">{errorMessage(m.error)}</Alert>}
      </div>
    </Modal>
  );
}

const adminSchema = z.object({
  firstName: z.string().trim().min(1, 'Required').max(80),
  lastName: z.string().trim().min(1, 'Required').max(80),
  email: z.string().trim().email('Enter a valid e-mail'),
  password: passwordSchema,
});

function CreateAdminModal({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const toast = useToast();
  const form = useForm<z.infer<typeof adminSchema>>({ resolver: zodResolver(adminSchema) });
  const m = useMutation({
    mutationFn: (v: z.infer<typeof adminSchema>) => post('/admin/admins', v),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      toast.success('Administrator created');
      onClose();
    },
  });
  const e = form.formState.errors;
  return (
    <Modal open onClose={onClose} title="Create administrator" description="Administrator accounts can only be created by another administrator.">
      <form className="space-y-4" onSubmit={form.handleSubmit((v) => m.mutate(v))} noValidate>
        <div className="grid gap-4 sm:grid-cols-2">
          <Input label="First name" required {...form.register('firstName')} error={e.firstName?.message} />
          <Input label="Last name" required {...form.register('lastName')} error={e.lastName?.message} />
        </div>
        <Input label="E-mail" type="email" required autoComplete="off" {...form.register('email')} error={e.email?.message} />
        <Input label="Temporary password" type="password" required autoComplete="new-password" hint="Share it securely; ask them to change it after first sign-in." {...form.register('password')} error={e.password?.message} />
        {m.isError && <Alert tone="error">{errorMessage(m.error)}</Alert>}
        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" loading={m.isPending}>Create</Button>
        </div>
      </form>
    </Modal>
  );
}
