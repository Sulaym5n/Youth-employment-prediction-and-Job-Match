import { useQuery } from '@tanstack/react-query';
import { Globe, MapPin } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { CompanyLogo } from '@/components/CompanyLogo';
import { JobCard } from '@/components/JobCard';
import { Card, CardBody, EmptyState, ErrorState, LoadingBlock } from '@/components/ui';
import { COMPANY_SIZE_LABEL, REGION_LABEL } from '@/lib/labels';
import { get, getPage } from '@/services/api';
import type { PublicCompany, Vacancy } from '@/types/api';

export function CompanyPage() {
  const { id = '' } = useParams();
  const company = useQuery({ queryKey: ['company', id], queryFn: () => get<PublicCompany>(`/companies/${id}`) });
  const jobs = useQuery({ queryKey: ['jobs', { companyId: id }], queryFn: () => getPage<Vacancy>('/jobs', { companyId: id, pageSize: 50 }), enabled: company.isSuccess });

  if (company.isLoading) return <LoadingBlock className="min-h-[50vh]" />;
  if (company.isError) return <div className="mx-auto max-w-3xl px-4 py-16"><ErrorState error={company.error} title="Company not found" /></div>;
  const c = company.data!;
  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <Card>
        <CardBody className="flex flex-col gap-5 sm:flex-row">
          <CompanyLogo company={c} size="lg" />
          <div>
            <h1 className="text-2xl font-bold">{c.name}</h1>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-600 dark:text-slate-400">
              {c.industry && <span>{c.industry}</span>}
              {c.size && <span>{COMPANY_SIZE_LABEL[c.size]} employees</span>}
              {c.region && <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{REGION_LABEL[c.region]}</span>}
              {c.website && (
                <a href={c.website} target="_blank" rel="noopener noreferrer nofollow" className="flex items-center gap-1 text-brand-700 hover:underline dark:text-brand-300">
                  <Globe className="h-4 w-4" />Website
                </a>
              )}
            </div>
            {c.description && <p className="mt-4 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">{c.description}</p>}
          </div>
        </CardBody>
      </Card>
      <h2 className="mb-4 mt-10 text-xl font-semibold">Open vacancies ({c.openVacancies})</h2>
      <div className="space-y-4">
        {jobs.data?.data.length === 0 && <EmptyState title="No open vacancies" description="This employer has no open vacancies right now." />}
        {jobs.data?.data.map((j) => <JobCard key={j.id} job={j} />)}
      </div>
    </div>
  );
}
