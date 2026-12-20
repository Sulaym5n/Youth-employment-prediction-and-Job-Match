import { ChevronDown, ChevronUp, Info, Sparkles } from 'lucide-react';
import { useState } from 'react';
import { JobCard } from '@/components/JobCard';
import { MatchDetails } from '@/components/MatchScore';
import { Alert, ButtonLink, Card, CardBody, EmptyState, PageHeader, Select, Skeleton } from '@/components/ui';
import { errorMessage } from '@/services/api';
import { useRecommendations } from './hooks';

export function RecommendationsPage() {
  const recs = useRecommendations(50);
  const [minScore, setMinScore] = useState(0);
  const [open, setOpen] = useState<string | null>(null);
  const items = recs.data?.items.filter((r) => r.match.score >= minScore) ?? [];

  return (
    <>
      <PageHeader
        title="Recommended jobs"
        description="Open vacancies ranked by how well they fit your skills, experience, location and preferences."
        actions={
          <Select
            aria-label="Minimum match"
            value={String(minScore)}
            onChange={(e) => setMinScore(Number(e.target.value))}
            options={[
              { value: '0', label: 'All matches' },
              { value: '35', label: 'Partial match or better' },
              { value: '55', label: 'Good match or better' },
              { value: '75', label: 'Strong matches only' },
            ]}
          />
        }
      />
      <Alert tone="info" className="mb-6">
        <span className="flex gap-2"><Info className="mt-0.5 h-4 w-4 shrink-0" />{recs.data?.disclaimer ?? 'Match scores show similarity between your profile and a job. They are not a prediction of being hired.'}</span>
      </Alert>
      {recs.isLoading && <div className="space-y-4">{Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40" />)}</div>}
      {recs.isError && <Alert tone="warning" title="Recommendations are unavailable">{errorMessage(recs.error)}</Alert>}
      {recs.isSuccess && items.length === 0 && (
        <EmptyState icon={<Sparkles className="h-6 w-6" />} title="No matching jobs right now" description="Add more skills and job preferences, or lower the minimum match filter." action={<ButtonLink to="/seeker/qualifications">Update skills</ButtonLink>} />
      )}
      <div className="space-y-4">
        {items.map((r) => (
          <div key={r.vacancy.id}>
            <JobCard
              job={r.vacancy}
              match={r.match}
              actions={
                <button className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline dark:text-brand-300" onClick={() => setOpen(open === r.vacancy.id ? null : r.vacancy.id)} aria-expanded={open === r.vacancy.id}>
                  {open === r.vacancy.id ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                  Why this match?
                </button>
              }
            />
            {open === r.vacancy.id && (
              <Card className="-mt-2 rounded-t-none border-t-0">
                <CardBody><MatchDetails match={r.match} /></CardBody>
              </Card>
            )}
          </div>
        ))}
      </div>
    </>
  );
}
