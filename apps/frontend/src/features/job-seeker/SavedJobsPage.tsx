import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, BookmarkX } from 'lucide-react';
import { JobCard } from '@/components/JobCard';
import { Button, ButtonLink, EmptyState, ErrorState, PageHeader, Skeleton, useToast } from '@/components/ui';
import { del, errorMessage, get } from '@/services/api';
import type { Vacancy } from '@/types/api';

export function SavedJobsPage() {
  const qc = useQueryClient();
  const toast = useToast();
  const saved = useQuery({ queryKey: ['saved-jobs'], queryFn: () => get<{ savedAt: string; vacancy: Vacancy }[]>('/job-seekers/me/saved-jobs') });
  const unsave = useMutation({
    mutationFn: (id: string) => del(`/job-seekers/me/saved-jobs/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['saved-jobs'] }),
    onError: (e) => toast.error(errorMessage(e)),
  });
  return (
    <>
      <PageHeader title="Saved jobs" description="Jobs you bookmarked to look at later." />
      {saved.isLoading && <div className="space-y-4"><Skeleton className="h-36" /><Skeleton className="h-36" /></div>}
      {saved.isError && <ErrorState error={saved.error} onRetry={() => saved.refetch()} />}
      {saved.data?.length === 0 && <EmptyState icon={<Bookmark className="h-6 w-6" />} title="No saved jobs" description="Use the Save button on any job to keep it here." action={<ButtonLink to="/jobs">Browse jobs</ButtonLink>} />}
      <div className="space-y-4">
        {saved.data?.map(({ vacancy }) => (
          <JobCard
            key={vacancy.id}
            job={vacancy}
            actions={
              <Button size="sm" variant="ghost" onClick={() => unsave.mutate(vacancy.id)} icon={<BookmarkX className="h-4 w-4" />}>
                Remove
              </Button>
            }
          />
        ))}
      </div>
    </>
  );
}
