import { cn } from '@/lib/format';

/** Lightweight, dependency-free bar charts for dashboards. */
export function ColumnChart({ data, height = 140, label }: { data: { label: string; value: number }[]; height?: number; label: string }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <figure>
      <div className="flex items-end gap-[3px]" style={{ height }} role="img" aria-label={label}>
        {data.map((d) => (
          <div key={d.label} className="group relative flex-1">
            <div className="w-full rounded-t bg-brand-500/80 transition group-hover:bg-brand-600 dark:bg-brand-400/70" style={{ height: `${Math.max(2, (d.value / max) * height)}px` }} />
            <span className="pointer-events-none absolute -top-7 left-1/2 z-10 hidden -translate-x-1/2 whitespace-nowrap rounded bg-slate-900 px-1.5 py-0.5 text-[11px] text-white group-hover:block">
              {d.label}: {d.value}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="mt-2 flex justify-between text-[11px] text-slate-500">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </figcaption>
    </figure>
  );
}

export function HBarList({ data, className, tone = 'brand' }: { data: { label: string; value: number; secondary?: number }[]; className?: string; tone?: 'brand' | 'blue' }) {
  const max = Math.max(1, ...data.map((d) => Math.max(d.value, d.secondary ?? 0)));
  if (!data.length) return <p className="py-6 text-center text-sm text-slate-500">No data for this period</p>;
  return (
    <ul className={cn('space-y-3', className)}>
      {data.map((d) => (
        <li key={d.label}>
          <div className="flex justify-between gap-2 text-sm">
            <span className="truncate text-slate-700 dark:text-slate-300">{d.label}</span>
            <span className="shrink-0 font-medium text-slate-900 dark:text-white">
              {d.value}
              {d.secondary !== undefined && <span className="font-normal text-slate-500"> / {d.secondary}</span>}
            </span>
          </div>
          <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className={cn('h-full rounded-full', tone === 'blue' ? 'bg-blue-500' : 'bg-brand-500')} style={{ width: `${(d.value / max) * 100}%` }} />
          </div>
          {d.secondary !== undefined && (
            <div className="mt-0.5 h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div className="h-full rounded-full bg-amber-400" style={{ width: `${(d.secondary / max) * 100}%` }} />
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}
