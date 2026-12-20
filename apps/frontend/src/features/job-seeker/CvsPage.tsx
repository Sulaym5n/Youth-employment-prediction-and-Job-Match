import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, FileText, Star, Trash2, Upload } from 'lucide-react';
import { useRef } from 'react';
import { Alert, Badge, Button, Card, CardBody, CardHeader, EmptyState, ErrorState, LoadingBlock, PageHeader, useToast } from '@/components/ui';
import { formatBytes, formatDate } from '@/lib/format';
import { del, downloadFile, errorMessage, get, post, put } from '@/services/api';
import type { CvFile } from '@/types/api';

export function CvsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const input = useRef<HTMLInputElement>(null);
  const cvs = useQuery({ queryKey: ['cvs'], queryFn: () => get<CvFile[]>('/job-seekers/me/cvs') });
  const onSuccess = (data: CvFile[], msg: string) => {
    qc.setQueryData(['cvs'], data);
    qc.invalidateQueries({ queryKey: ['profile'] });
    toast.success(msg);
  };
  const upload = useMutation({
    mutationFn: (file: File) => {
      const fd = new FormData();
      fd.append('file', file);
      return post<CvFile[]>('/job-seekers/me/cvs', fd);
    },
    onSuccess: (d) => onSuccess(d, 'CV uploaded'),
    onError: (e) => toast.error(errorMessage(e)),
  });
  const makeDefault = useMutation({ mutationFn: (id: string) => put<CvFile[]>(`/job-seekers/me/cvs/${id}/default`), onSuccess: (d) => onSuccess(d, 'Default CV updated') });
  const remove = useMutation({ mutationFn: (id: string) => del<CvFile[]>(`/job-seekers/me/cvs/${id}`), onSuccess: (d) => onSuccess(d, 'CV deleted') });

  return (
    <>
      <PageHeader
        title="My CVs"
        description="Store up to 5 CVs. Your default CV is attached when you apply unless you choose another."
        actions={
          <>
            <input
              ref={input}
              type="file"
              accept=".pdf,.doc,.docx"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) {
                  if (f.size > 5 * 1024 * 1024) toast.error('The file is larger than 5 MB');
                  else upload.mutate(f);
                }
                e.target.value = '';
              }}
            />
            <Button onClick={() => input.current?.click()} loading={upload.isPending} icon={<Upload className="h-4 w-4" />}>Upload CV</Button>
          </>
        }
      />
      <Alert tone="info" className="mb-6">CVs are private. Only you and the employers you apply to can open them. Accepted formats: PDF, DOC, DOCX (max 5 MB).</Alert>
      <Card>
        <CardHeader title="Documents" />
        {cvs.isLoading && <LoadingBlock />}
        {cvs.isError && <CardBody><ErrorState error={cvs.error} onRetry={() => cvs.refetch()} /></CardBody>}
        {cvs.data?.length === 0 && (
          <CardBody>
            <EmptyState icon={<FileText className="h-6 w-6" />} title="No CV uploaded yet" description="Don't have a CV? A simple one-page list of your work, skills and contact details is enough." action={<Button onClick={() => input.current?.click()}>Upload your first CV</Button>} />
          </CardBody>
        )}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {cvs.data?.map((cv) => (
            <li key={cv.id} className="flex flex-wrap items-center gap-4 px-5 py-4">
              <FileText className="h-8 w-8 shrink-0 text-brand-600" />
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">{cv.originalName}</p>
                <p className="text-xs text-slate-500">{formatBytes(cv.sizeBytes)} · uploaded {formatDate(cv.createdAt)}</p>
              </div>
              {cv.isDefault && <Badge tone="brand" icon={<Star className="h-3 w-3" />}>Default</Badge>}
              <div className="flex gap-1">
                <Button size="sm" variant="ghost" onClick={() => downloadFile(`/job-seekers/me/cvs/${cv.id}/download`, cv.originalName).catch((e) => toast.error(errorMessage(e)))} aria-label="Download"><Download className="h-4 w-4" /></Button>
                {!cv.isDefault && <Button size="sm" variant="outline" onClick={() => makeDefault.mutate(cv.id)}>Make default</Button>}
                <Button size="sm" variant="ghost" onClick={() => confirm('Delete this CV? Applications you already sent keep their copy.') && remove.mutate(cv.id)} aria-label="Delete"><Trash2 className="h-4 w-4 text-red-600" /></Button>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </>
  );
}
