import { useQuery } from '@tanstack/react-query';
import { ArrowRight, Bell, Building2, GraduationCap, Hammer, Search, ShieldCheck, Sparkles, Users } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { JobCard } from '@/components/JobCard';
import { Button, ButtonLink, ErrorState, Select, Skeleton } from '@/components/ui';
import { useCategories } from '@/hooks/useReferenceData';
import { options, REGION_LABEL } from '@/lib/labels';
import { getPage } from '@/services/api';
import type { Vacancy } from '@/types/api';

export function LandingPage() {
  const navigate = useNavigate();
  const [q, setQ] = useState('');
  const [region, setRegion] = useState('');
  const categories = useCategories();
  const latest = useQuery({ queryKey: ['jobs', 'latest'], queryFn: () => getPage<Vacancy>('/jobs', { pageSize: 6 }) });

  return (
    <>
      <section className="relative overflow-hidden border-b border-slate-200 bg-gradient-to-b from-brand-50 via-white to-white dark:border-slate-800 dark:from-brand-950/40 dark:via-slate-950 dark:to-slate-950">
        <div className="absolute inset-x-0 top-0 flex h-1.5" aria-hidden>
          <div className="flex-1 bg-flag-red" />
          <div className="flex-1 bg-flag-blue" />
          <div className="flex-1 bg-flag-green" />
        </div>
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1 text-sm font-medium text-brand-700 shadow-sm ring-1 ring-brand-200 dark:bg-slate-900 dark:text-brand-300 dark:ring-brand-800">
              <Sparkles className="h-4 w-4" /> Smart matching for every kind of work
            </p>
            <h1 className="mt-5 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-5xl lg:text-6xl dark:text-white">
              Find work that fits <span className="text-brand-600 dark:text-brand-400">your skills</span>, wherever you are in The Gambia.
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-slate-600 dark:text-slate-300">
              From solar technicians in Brikama to teachers in Basse — build a profile with the skills you really have, and we will show you the jobs that match. No degree required to get started.
            </p>
          </div>
          <form
            className="mt-8 grid max-w-3xl gap-3 rounded-2xl bg-white p-3 shadow-lg ring-1 ring-slate-200 sm:grid-cols-[1fr_220px_auto] dark:bg-slate-900 dark:ring-slate-800"
            onSubmit={(e) => {
              e.preventDefault();
              const p = new URLSearchParams();
              if (q) p.set('q', q);
              if (region) p.set('region', region);
              navigate(`/jobs?${p}`);
            }}
          >
            <label className="relative">
              <span className="sr-only">Job title, skill or company</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Job title, skill or company" className="h-12 w-full rounded-lg border-0 bg-slate-50 pl-10 pr-3 text-sm focus:ring-2 focus:ring-brand-500 dark:bg-slate-800" />
            </label>
            <Select aria-label="Region" value={region} onChange={(e) => setRegion(e.target.value)} options={options(REGION_LABEL)} placeholder="All regions" className="h-12 border-0 bg-slate-50 dark:bg-slate-800" />
            <Button type="submit" size="lg" icon={<Search className="h-5 w-5" />}>
              Search jobs
            </Button>
          </form>
          {categories.data && (
            <div className="mt-6 flex max-w-4xl flex-wrap gap-2">
              {categories.data.slice(0, 8).map((c) => (
                <Link key={c.id} to={`/jobs?categoryId=${c.id}`} className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-sm text-slate-700 hover:border-brand-300 hover:text-brand-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300">
                  {c.name}
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
        <h2 className="text-2xl font-bold tracking-tight">Built for the whole Gambian workforce</h2>
        <p className="mt-2 max-w-2xl text-slate-600 dark:text-slate-400">University graduates, diploma holders, school leavers, vocationally trained people, skilled workers and people without formal qualifications all have a place here.</p>
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Hammer, title: 'Trades & vocational skills count', text: 'Masonry, tailoring, driving, solar installation — list the skills you use every day.' },
            { icon: GraduationCap, title: 'No degree barrier', text: 'Jobs show clearly when no formal education is required. Informal work counts as experience.' },
            { icon: Sparkles, title: 'Explained matches', text: 'See which of your skills match a job and which ones to develop next.' },
            { icon: Bell, title: 'Alerts that matter', text: 'Get notified about new vacancies that fit your skills, categories and region.' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="mb-3 inline-flex rounded-lg bg-brand-50 p-2.5 text-brand-700 dark:bg-brand-950 dark:text-brand-300">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="font-semibold">{title}</h3>
              <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{text}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-y border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight">Latest vacancies</h2>
              <p className="mt-1 text-slate-600 dark:text-slate-400">Freshly published by approved employers.</p>
            </div>
            <ButtonLink to="/jobs" variant="outline">
              View all jobs <ArrowRight className="h-4 w-4" />
            </ButtonLink>
          </div>
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            {latest.isLoading && Array.from({ length: 4 }).map((_, i) => <Skeleton key={i} className="h-40" />)}
            {latest.isError && <ErrorState error={latest.error} onRetry={() => latest.refetch()} className="lg:col-span-2" />}
            {latest.data?.data.length === 0 && (
              <p className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-500 lg:col-span-2 dark:border-slate-700">No vacancies are open right now. Create a profile to be notified when new jobs are posted.</p>
            )}
            {latest.data?.data.map((job) => <JobCard key={job.id} job={job} />)}
          </div>
        </div>
      </section>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-16 sm:px-6 md:grid-cols-2">
        <div className="rounded-2xl bg-brand-700 p-8 text-white">
          <Users className="h-8 w-8" />
          <h2 className="mt-4 text-2xl font-bold">Looking for work?</h2>
          <p className="mt-2 text-brand-100">Create a free profile in minutes, upload your CV and apply with one click.</p>
          <ButtonLink to="/register/job-seeker" variant="secondary" className="mt-6">
            Create my profile
          </ButtonLink>
        </div>
        <div className="rounded-2xl bg-slate-900 p-8 text-white dark:bg-slate-800">
          <Building2 className="h-8 w-8" />
          <h2 className="mt-4 text-2xl font-bold">Hiring?</h2>
          <p className="mt-2 text-slate-300">Register your company, publish vacancies and review ranked applicants — with every decision left to you.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <ButtonLink to="/register/employer" variant="secondary">
              Register a company
            </ButtonLink>
            <span className="flex items-center gap-1.5 text-sm text-slate-400">
              <ShieldCheck className="h-4 w-4" /> Every employer is verified
            </span>
          </div>
        </div>
      </section>
    </>
  );
}
