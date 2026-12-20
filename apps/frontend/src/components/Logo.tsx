import { Link } from 'react-router-dom';

export function Logo({ to = '/' }: { to?: string }) {
  return (
    <Link to={to} className="flex items-center gap-2.5 font-bold tracking-tight text-slate-900 dark:text-white" aria-label="Gambia Jobs home">
      <span className="relative flex h-9 w-9 items-center justify-center overflow-hidden rounded-lg bg-brand-600 shadow-sm">
        <span className="absolute inset-x-0 top-[26%] h-[14%] bg-flag-red" />
        <span className="absolute inset-x-0 top-[44%] h-[14%] bg-flag-blue" />
        <span className="absolute inset-x-0 top-[62%] h-[14%] bg-flag-green" />
        <span className="relative text-sm font-black text-white drop-shadow">GJ</span>
      </span>
      <span className="text-lg">
        Gambia<span className="text-brand-600 dark:text-brand-400">Jobs</span>
      </span>
    </Link>
  );
}
