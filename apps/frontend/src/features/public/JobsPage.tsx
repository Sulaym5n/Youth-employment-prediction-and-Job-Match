import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { Filter, Search, SearchX } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { JobCard } from '@/components/JobCard';
import { Button, Checkbox, EmptyState, ErrorState, Pagination, Select, Skeleton } from '@/components/ui';
import { useDebounce } from '@/hooks/useDebounce';
import { useCategories } from '@/hooks/useReferenceData';
import { EMPLOYMENT_TYPE_LABEL, JOB_TYPE_LABEL, options, REGION_LABEL } from '@/lib/labels';
import { getPage } from '@/services/api';
import type { Vacancy } from '@/types/api';

const FILTER_KEYS = ['categoryId', 'region', 'employmentType', 'jobType', 'maxExperience', 'noEducationRequired', 'remote', 'sort'] as const;

export function JobsPage() {
  const [params, setParams] = useSearchParams();
  const [q, setQ] = useState(params.get('q') ?? '');
  const [showFilters, setShowFilters] = useState(false);
  const debouncedQ = useDebounce(q);
  const categories = useCategories();

  useEffect(() => {
    setParams((p) => {
      if (debouncedQ) p.set('q', debouncedQ);
      else p.delete('q');
      p.delete('page');
      return p;
    }, { replace: true });
  }, [debouncedQ, setParams]);

  const query = Object.fromEntries(params.entries());
  const jobs = useQuery({
    queryKey: ['jobs', query],
    queryFn: () => getPage<Vacancy>('/jobs', { ...query, pageSize: 15 }),
    placeholderData: keepPreviousData,
  });

  const set = (key: string, value: string) =>
    setParams((p) => {
      if (value) p.set(key, value);
      else p.delete(key);
      p.delete('page');
      return p;
    });
  const activeFilters = FILTER_KEYS.filter((k) => k !== 'sort' && params.get(k)).length;

  const filters = (
    <div className="space-y-4">
      <Select label="Category" value={params.get('categoryId') ?? ''} onChange={(e) => set('categoryId', e.target.value)} options={(categories.data ?? []).map((c) => ({ value: c.id, label: c.name }))} placeholder="All categories" />
      <Select label="Region" value={params.get('region') ?? ''} onChange={(e) => set('region', e.target.value)} options={options(REGION_LABEL)} placeholder="All regions" />
      <Select label="Employment type" value={params.get('employmentType') ?? ''} onChange={(e) => set('employmentType', e.target.value)} options={options(EMPLOYMENT_TYPE_LABEL)} placeholder="Any" />
      <Select label="Kind of job" value={params.get('jobType') ?? ''} onChange={(e) => set('jobType', e.target.value)} options={options(JOB_TYPE_LABEL)} placeholder="Any" />
      <Select
        label="Experience required"
        value={params.get('maxExperience') ?? ''}
        onChange={(e) => set('maxExperience', e.target.value)}
        options={[
          { value: '0', label: 'No experience needed' },
          { value: '1', label: 'Up to 1 year' },
          { value: '3', label: 'Up to 3 years' },
          { value: '5', label: 'Up to 5 years' },
        ]}
        placeholder="Any"
      />
      <Checkbox label="No formal education required" checked={params.get('noEducationRequired') === 'true'} onChange={(e) => set('noEducationRequired', e.target.checked ? 'true' : '')} />
      <Checkbox label="Remote jobs only" checked={params.get('remote') === 'true'} onChange={(e) => set('remote', e.target.checked ? 'true' : '')} />
      {activeFilters > 0 && (
        <Button
          variant="ghost"
          size="sm"
          onClick={() =>
            setParams((p) => {
              FILTER_KEYS.forEach((k) => k !== 'sort' && p.delete(k));
              p.delete('page');
              return p;
            })
          }
        >
          Clear filters
        </Button>
      )}
    </div>
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-bold tracking-tight">Find a job</h1>
      <p className="mt-1 text-slate-600 dark:text-slate-400">Search vacancies from verified employers across The Gambia.</p>

      <div className="mt-6 flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Search jobs</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by title, skill or company" className="h-11 w-full rounded-lg border border-slate-300 bg-white pl-10 pr-3 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-2 focus:ring-brand-500/30 dark:border-slate-700 dark:bg-slate-900" />
        </label>
        <Select
          aria-label="Sort"
          value={params.get('sort') ?? 'newest'}
          onChange={(e) => set('sort', e.target.value === 'newest' ? '' : e.target.value)}
          options={[
            { value: 'newest', label: 'Newest first' },
            { value: 'deadline', label: 'Closing soon' },
            { value: 'salary', label: 'Highest salary' },
          ]}
          wrapperClassName="sm:w-48"
          className="h-11"
        />
        <Button variant="outline" className="h-11 lg:hidden" onClick={() => setShowFilters((s) => !s)} icon={<Filter className="h-4 w-4" />}>
          Filters{activeFilters ? ` (${activeFilters})` : ''}
        </Button>
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[260px_1fr]">
        <aside className={showFilters ? 'block' : 'hidden lg:block'} aria-label="Filters">
          <div className="rounded-xl border border-slate-200 bg-white p-5 lg:sticky lg:top-24 dark:border-slate-800 dark:bg-slate-900">{filters}</div>
        </aside>
        <section aria-live="polite">
          {jobs.data && <p className="mb-3 text-sm text-slate-500">{jobs.data.meta.total} job{jobs.data.meta.total === 1 ? '' : 's'} found</p>}
          <div className="space-y-4">
            {jobs.isLoading && Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-36" />)}
            {jobs.isError && <ErrorState error={jobs.error} onRetry={() => jobs.refetch()} />}
            {jobs.data?.data.length === 0 && <EmptyState icon={<SearchX className="h-6 w-6" />} title="No jobs match your search" description="Try fewer filters or a different keyword." />}
            {jobs.data?.data.map((job) => <JobCard key={job.id} job={job} />)}
          </div>
          <Pagination meta={jobs.data?.meta} onPage={(page) => setParams((p) => (p.set('page', String(page)), p))} />
        </section>
      </div>
    </div>
  );
}
