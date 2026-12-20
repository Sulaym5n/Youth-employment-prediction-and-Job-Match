import { Building2 } from 'lucide-react';
import { useState } from 'react';
import { companyLogoUrl } from '@/services/api';
import { cn } from '@/lib/format';

export function CompanyLogo({ company, size = 'md' }: { company: { id: string; name: string; hasLogo: boolean }; size?: 'sm' | 'md' | 'lg' }) {
  const [failed, setFailed] = useState(false);
  const dims = { sm: 'h-9 w-9', md: 'h-12 w-12', lg: 'h-16 w-16' }[size];
  if (company.hasLogo && !failed) {
    return <img src={companyLogoUrl(company.id)} alt={`${company.name} logo`} onError={() => setFailed(true)} className={cn(dims, 'shrink-0 rounded-lg border border-slate-200 bg-white object-contain p-1 dark:border-slate-700')} />;
  }
  return (
    <div className={cn(dims, 'flex shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-950 dark:text-brand-300')} aria-hidden>
      <Building2 className="h-1/2 w-1/2" />
    </div>
  );
}
