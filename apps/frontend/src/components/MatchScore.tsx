import { Info } from 'lucide-react';
import { cn } from '@/lib/format';
import type { Match } from '@/types/api';
import { Badge } from './ui';

export function scoreTone(score: number) {
  return score >= 75 ? 'emerald' : score >= 55 ? 'brand' : score >= 35 ? 'amber' : 'slate';
}

export function MatchRing({ score, size = 56 }: { score: number; size?: number }) {
  const r = (size - 6) / 2;
  const c = 2 * Math.PI * r;
  const color = score >= 75 ? 'stroke-emerald-500' : score >= 55 ? 'stroke-brand-500' : score >= 35 ? 'stroke-amber-500' : 'stroke-slate-400';
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} aria-label={`Match score ${Math.round(score)} out of 100`}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} className="fill-none stroke-slate-200 dark:stroke-slate-800" strokeWidth={5} />
        <circle cx={size / 2} cy={size / 2} r={r} className={cn('fill-none transition-all', color)} strokeWidth={5} strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold text-slate-900 dark:text-white">{Math.round(score)}</span>
    </div>
  );
}

const COMPONENT_LABEL: Record<string, string> = {
  skills: 'Skills',
  text: 'Profile & description similarity',
  experience: 'Experience',
  education: 'Education',
  location: 'Location',
  category: 'Job category',
};

export function MatchDetails({ match, compact }: { match: Match; compact?: boolean }) {
  return (
    <div className="space-y-4">
      <div className="flex items-start gap-4">
        <MatchRing score={match.score} size={64} />
        <p className="text-sm text-slate-700 dark:text-slate-300">{match.explanation}</p>
      </div>
      {(match.matchedSkills.length > 0 || match.missingSkills.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Matched skills</p>
            <div className="flex flex-wrap gap-1.5">
              {match.matchedSkills.length ? match.matchedSkills.map((s) => <Badge key={s} tone="emerald">{s}</Badge>) : <span className="text-sm text-slate-500">None yet</span>}
            </div>
          </div>
          <div>
            <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-slate-500">Skills to develop</p>
            <div className="flex flex-wrap gap-1.5">
              {match.missingSkills.length ? match.missingSkills.map((s) => <Badge key={s} tone="amber">{s}</Badge>) : <span className="text-sm text-slate-500">None — great!</span>}
            </div>
          </div>
        </div>
      )}
      {!compact && (
        <div className="space-y-2">
          {Object.entries(match.breakdown)
            .filter(([, c]) => c.weight > 0)
            .map(([k, c]) => (
              <div key={k}>
                <div className="flex justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-300">
                    {COMPONENT_LABEL[k] ?? k} <span className="text-slate-400">({Math.round(c.weight * 100)}% weight)</span>
                  </span>
                  <span className="text-slate-500">{Math.round(c.score * 100)}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                  <div className="h-full rounded-full bg-brand-500" style={{ width: `${c.score * 100}%` }} />
                </div>
                <p className="mt-0.5 text-xs text-slate-500">{c.detail}</p>
              </div>
            ))}
        </div>
      )}
      <p className="flex gap-1.5 text-xs text-slate-500 dark:text-slate-400">
        <Info className="mt-px h-3.5 w-3.5 shrink-0" />
        The score shows how similar your profile is to this job. It is not a prediction of being hired and is never used to reject applicants.
      </p>
    </div>
  );
}
