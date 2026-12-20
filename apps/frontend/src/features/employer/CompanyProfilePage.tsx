import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ImagePlus, Trash2 } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { CompanyLogo } from '@/components/CompanyLogo';
import { Alert, Button, Card, CardBody, CardHeader, CompanyStatusBadge, ErrorState, Input, LoadingBlock, PageHeader, Select, Textarea, useToast } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { formatDate } from '@/lib/format';
import { COMPANY_SIZE_LABEL, options, REGION_LABEL } from '@/lib/labels';
import { del, errorMessage, get, post, put } from '@/services/api';
import type { Company } from '@/types/api';
import { CompanyStatusNotice } from './EmployerDashboard';

type FormValues = Record<'name' | 'registrationNumber' | 'industry' | 'size' | 'description' | 'website' | 'email' | 'phone' | 'region' | 'address', string>;

export function CompanyProfilePage() {
  const qc = useQueryClient();
  const toast = useToast();
  const { reloadUser } = useAuth();
  const fileInput = useRef<HTMLInputElement>(null);
  const company = useQuery({ queryKey: ['my-company'], queryFn: () => get<Company>('/employer/company') });
  const { register, handleSubmit, reset } = useForm<FormValues>();
  useEffect(() => {
    if (company.data) {
      const c = company.data;
      reset({ name: c.name, registrationNumber: c.registrationNumber ?? '', industry: c.industry ?? '', size: c.size ?? '', description: c.description ?? '', website: c.website ?? '', email: c.email ?? '', phone: c.phone ?? '', region: c.region ?? '', address: c.address ?? '' });
    }
  }, [company.data, reset]);

  const onSaved = (c: Company, msg: string) => {
    qc.setQueryData(['my-company'], c);
    qc.invalidateQueries({ queryKey: ['employer-dashboard'] });
    toast.success(msg);
  };
  const save = useMutation({
    mutationFn: (v: FormValues) => put<Company>('/employer/company', Object.fromEntries(Object.entries(v).map(([k, x]) => [k, x === '' && k !== 'name' ? null : x]))),
    onSuccess: async (c) => {
      onSaved(c, c.status === 'PENDING' && company.data?.status === 'REJECTED' ? 'Company resubmitted for review' : 'Company profile saved');
      await reloadUser();
    },
  });
  const uploadLogo = useMutation({
    mutationFn: (f: File) => {
      const fd = new FormData();
      fd.append('file', f);
      return post<Company>('/employer/company/logo', fd);
    },
    onSuccess: (c) => onSaved(c, 'Logo updated'),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const removeLogo = useMutation({ mutationFn: () => del<Company>('/employer/company/logo'), onSuccess: (c) => onSaved(c, 'Logo removed') });

  if (company.isLoading) return <LoadingBlock />;
  if (company.isError) return <ErrorState error={company.error} onRetry={() => company.refetch()} />;
  const c = company.data!;

  return (
    <>
      <PageHeader title="Company profile" description={<span className="flex items-center gap-2">Status: <CompanyStatusBadge status={c.status} />{c.reviewedAt && <span className="text-xs">reviewed {formatDate(c.reviewedAt)}</span>}</span>} />
      <CompanyStatusNotice status={c.status} reason={c.statusReason} />
      <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
        <Card className="self-start">
          <CardHeader title="Logo" />
          <CardBody className="flex flex-col items-center gap-4">
            <CompanyLogo company={{ ...c, hasLogo: c.hasLogo }} size="lg" key={c.updatedAt} />
            <input ref={fileInput} type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) uploadLogo.mutate(f); e.target.value = ''; }} />
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => fileInput.current?.click()} loading={uploadLogo.isPending} icon={<ImagePlus className="h-4 w-4" />}>Upload</Button>
              {c.hasLogo && <Button size="sm" variant="ghost" onClick={() => removeLogo.mutate()} icon={<Trash2 className="h-4 w-4 text-red-600" />}>Remove</Button>}
            </div>
            <p className="text-center text-xs text-slate-500">PNG, JPEG or WebP, up to 2 MB</p>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Details" />
          <CardBody>
            <form onSubmit={handleSubmit((v) => save.mutate(v))} className="grid gap-4 sm:grid-cols-2">
              {save.isError && <Alert tone="error" className="sm:col-span-2">{errorMessage(save.error)}</Alert>}
              <Input label="Company name" required wrapperClassName="sm:col-span-2" {...register('name', { required: true })} />
              <Input label="Industry" {...register('industry')} />
              <Select label="Company size" options={options(COMPANY_SIZE_LABEL)} placeholder="Select…" {...register('size')} />
              <Input label="Registration number" {...register('registrationNumber')} />
              <Select label="Region" options={options(REGION_LABEL)} placeholder="Select…" {...register('region')} />
              <Input label="Contact email" type="email" {...register('email')} />
              <Input label="Phone" type="tel" {...register('phone')} />
              <Input label="Website" type="url" placeholder="https://" wrapperClassName="sm:col-span-2" {...register('website')} />
              <Input label="Address" wrapperClassName="sm:col-span-2" {...register('address')} />
              <Textarea label="About the company" rows={6} wrapperClassName="sm:col-span-2" {...register('description')} />
              <div className="sm:col-span-2"><Button type="submit" loading={save.isPending}>{c.status === 'REJECTED' ? 'Save and resubmit for review' : 'Save changes'}</Button></div>
            </form>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
