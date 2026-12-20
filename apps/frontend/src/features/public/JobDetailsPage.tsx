import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Banknote, Bookmark, BookmarkCheck, Briefcase, CalendarClock, CheckCircle2, ExternalLink, GraduationCap, MapPin, Timer, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { CompanyLogo } from '@/components/CompanyLogo';
import { MatchDetails } from '@/components/MatchScore';
import { Alert, Badge, Button, ButtonLink, Card, CardBody, CardHeader, ErrorState, LoadingBlock, useToast } from '@/components/ui';
import { ApplyModal } from '@/features/job-seeker/ApplyModal';
import { useAuth } from '@/hooks/useAuth';
import { daysUntil, formatDate, formatSalary } from '@/lib/format';
import { EDUCATION_LABEL, EMPLOYMENT_TYPE_LABEL, JOB_TYPE_LABEL, REGION_LABEL } from '@/lib/labels';
import { del, errorMessage, get, put } from '@/services/api';
import type { Match, Vacancy } from '@/types/api';

export function JobDetailsPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const qc = useQueryClient();
  const [applying, setApplying] = useState(false);
  const isSeeker = user?.role === 'JOB_SEEKER';

  const job = useQuery({ queryKey: ['job', id, user?.id], queryFn: () => get<Vacancy>(`/jobs/${id}`) });
  const match = useQuery({
    queryKey: ['match', id],
    queryFn: () => get<{ match: Match; disclaimer: string }>(`/job-seekers/me/matches/${id}`),
    enabled: isSeeker && job.isSuccess,
    retry: false,
  });
  const toggleSave = useMutation({
    mutationFn: (save: boolean) => (save ? put(`/job-seekers/me/saved-jobs/${id}`) : del(`/job-seekers/me/saved-jobs/${id}`)),
    onSuccess: (_d, save) => {
      toast.success(save ? 'Job saved' : 'Removed from saved jobs');
      qc.invalidateQueries({ queryKey: ['job', id] });
      qc.invalidateQueries({ queryKey: ['saved-jobs'] });
    },
    onError: (e) => toast.error(errorMessage(e)),
  });

  if (job.isLoading) return <LoadingBlock className="min-h-[50vh]" />;
  if (job.isError) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16">
        <ErrorState error={job.error} title="Job not available" />
        <div className="mt-4 text-center">
          <ButtonLink to="/jobs" variant="outline">Browse other jobs</ButtonLink>
        </div>
      </div>
    );
  }
  const j = job.data!;
  const salary = formatSalary(j);
  const days = daysUntil(j.applicationDeadline);
  const applied = j.viewerState?.hasApplied;

  const applyButton = () => {
    if (!user) return <ButtonLink to="/login" state={{ from: `/jobs/${id}` }} size="lg" className="w-full">Log in to apply</ButtonLink>;
    if (!isSeeker) return <p className="text-sm text-slate-500">Only job seeker accounts can apply.</p>;
    if (applied) {
      return (
        <ButtonLink to={`/seeker/applications/${j.viewerState!.applicationId}`} variant="secondary" size="lg" className="w-full" icon={<CheckCircle2 className="h-5 w-5 text-emerald-600" />}>
          You applied — view status
        </ButtonLink>
      );
    }
    if (j.applicationMethod === 'EXTERNAL' && j.externalApplicationUrl) {
      return (
        <a href={j.externalApplicationUrl} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-6 font-medium text-white hover:bg-brand-700">
          Apply on employer's website <ExternalLink className="h-4 w-4" />
        </a>
      );
    }
    return <Button size="lg" className="w-full" onClick={() => setApplying(true)}>Apply now</Button>;
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <button onClick={() => navigate(-1)} className="mb-5 inline-flex items-center gap-1.5 text-sm text-slate-600 hover:text-slate-900 dark:text-slate-400">
        <ArrowLeft className="h-4 w-4" /> Back
      </button>
      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card>
            <CardBody className="flex flex-col gap-5 sm:flex-row">
              <CompanyLogo company={j.company} size="lg" />
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold tracking-tight">{j.title}</h1>
                <Link to={`/companies/${j.company.id}`} className="mt-1 inline-block font-medium text-brand-700 hover:underline dark:text-brand-300">
                  {j.company.name}
                </Link>
                <div className="mt-4 grid gap-2 text-sm text-slate-600 sm:grid-cols-2 dark:text-slate-400">
                  <span className="flex items-center gap-2"><MapPin className="h-4 w-4" />{j.isRemote ? 'Remote' : [j.location, j.region && REGION_LABEL[j.region]].filter(Boolean).join(', ')}</span>
                  <span className="flex items-center gap-2"><Briefcase className="h-4 w-4" />{EMPLOYMENT_TYPE_LABEL[j.employmentType]} · {JOB_TYPE_LABEL[j.jobType]}</span>
                  {salary && <span className="flex items-center gap-2"><Banknote className="h-4 w-4" />{salary}</span>}
                  <span className="flex items-center gap-2"><Users className="h-4 w-4" />{j.positions} position{j.positions > 1 ? 's' : ''}</span>
                  <span className="flex items-center gap-2"><Timer className="h-4 w-4" />{j.minExperienceYears ? `${j.minExperienceYears}+ years experience` : 'No experience required'}</span>
                  <span className="flex items-center gap-2">
                    <GraduationCap className="h-4 w-4" />
                    {j.educationRequirement ? `${EDUCATION_LABEL[j.educationRequirement]}${j.educationRequirementMandatory ? ' (required)' : ' (preferred)'}` : 'No formal education required'}
                  </span>
                </div>
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="About the job" />
            <CardBody className="space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
              <p className="whitespace-pre-line">{j.description}</p>
              {j.responsibilities && (
                <div>
                  <h3 className="mb-2 font-semibold text-slate-900 dark:text-white">Responsibilities</h3>
                  <p className="whitespace-pre-line">{j.responsibilities}</p>
                </div>
              )}
              {j.mandatoryRequirements.length > 0 && (
                <div>
                  <h3 className="mb-2 font-semibold text-slate-900 dark:text-white">Requirements</h3>
                  <ul className="list-disc space-y-1 pl-5">
                    {j.mandatoryRequirements.map((r) => <li key={r}>{r}</li>)}
                  </ul>
                </div>
              )}
              {(j.requiredSkills.length > 0 || j.preferredSkills.length > 0) && (
                <div className="space-y-3">
                  {j.requiredSkills.length > 0 && (
                    <div>
                      <h3 className="mb-2 font-semibold text-slate-900 dark:text-white">Required skills</h3>
                      <div className="flex flex-wrap gap-1.5">{j.requiredSkills.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}</div>
                    </div>
                  )}
                  {j.preferredSkills.length > 0 && (
                    <div>
                      <h3 className="mb-2 font-semibold text-slate-900 dark:text-white">Nice to have</h3>
                      <div className="flex flex-wrap gap-1.5">{j.preferredSkills.map((s) => <Badge key={s}>{s}</Badge>)}</div>
                    </div>
                  )}
                </div>
              )}
            </CardBody>
          </Card>
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <Card>
            <CardBody className="space-y-3">
              {applyButton()}
              {isSeeker && (
                <Button
                  variant="outline"
                  className="w-full"
                  loading={toggleSave.isPending}
                  onClick={() => toggleSave.mutate(!j.viewerState?.isSaved)}
                  icon={j.viewerState?.isSaved ? <BookmarkCheck className="h-4 w-4 text-brand-600" /> : <Bookmark className="h-4 w-4" />}
                >
                  {j.viewerState?.isSaved ? 'Saved' : 'Save job'}
                </Button>
              )}
              <div className="space-y-1 pt-2 text-sm text-slate-600 dark:text-slate-400">
                <p className="flex items-center gap-2"><CalendarClock className="h-4 w-4" />Deadline: {j.applicationDeadline ? formatDate(j.applicationDeadline) : 'Open until filled'}</p>
                {days !== null && days <= 5 && <p className="font-medium text-red-600">{days <= 0 ? 'Closes today' : `Only ${days} day${days > 1 ? 's' : ''} left`}</p>}
                {j.publishedAt && <p>Published {formatDate(j.publishedAt)}</p>}
                {j.category && <p>Category: {j.category.name}</p>}
              </div>
            </CardBody>
          </Card>
          {isSeeker && (
            <Card>
              <CardHeader title="Your match" />
              <CardBody>
                {match.isLoading && <p className="text-sm text-slate-500">Calculating…</p>}
                {match.isError && <Alert tone="warning">{errorMessage(match.error, 'Matching is unavailable right now.')}</Alert>}
                {match.data && <MatchDetails match={match.data.match} compact />}
              </CardBody>
            </Card>
          )}
        </aside>
      </div>
      {applying && <ApplyModal job={j} open={applying} onClose={() => setApplying(false)} />}
    </div>
  );
}
