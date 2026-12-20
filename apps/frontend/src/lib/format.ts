import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import type { Vacancy } from '@/types/api';
import { SALARY_PERIOD_LABEL } from './labels';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const dateTimeFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Banjul' });

export const formatDate = (d?: string | null) => (d ? dateFmt.format(new Date(d)) : '—');
export const formatDateTime = (d?: string | null) => (d ? dateTimeFmt.format(new Date(d)) : '—');

export function timeAgo(d: string): string {
  const s = Math.round((Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'just now';
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} h ago`;
  const days = Math.round(h / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDate(d);
}

export function daysUntil(d?: string | null): number | null {
  if (!d) return null;
  return Math.ceil((new Date(d).getTime() - Date.now()) / 86_400_000);
}

const money = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });

export function formatSalary(v: Pick<Vacancy, 'salaryMin' | 'salaryMax' | 'salaryCurrency' | 'salaryPeriod'>): string | null {
  if (v.salaryMin == null && v.salaryMax == null) return null;
  const cur = v.salaryCurrency === 'GMD' ? 'D' : `${v.salaryCurrency} `;
  const range =
    v.salaryMin != null && v.salaryMax != null && v.salaryMin !== v.salaryMax
      ? `${cur}${money.format(v.salaryMin)} – ${cur}${money.format(v.salaryMax)}`
      : `${cur}${money.format((v.salaryMax ?? v.salaryMin)!)}`;
  return `${range} ${SALARY_PERIOD_LABEL[v.salaryPeriod]}`;
}

export function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / 1024 / 1024).toFixed(1)} MB`;
}

export const initials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join('');
