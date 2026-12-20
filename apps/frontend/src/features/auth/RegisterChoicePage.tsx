import { Building2, UserRound } from 'lucide-react';
import { Link } from 'react-router-dom';
import { AuthShell } from './AuthShell';

export function RegisterChoicePage() {
  return (
    <AuthShell title="Create your account" subtitle="How will you use Gambia Jobs?" wide footer={<>Already have an account? <Link to="/login" className="font-medium text-brand-700 hover:underline dark:text-brand-300">Log in</Link></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { to: '/register/job-seeker', icon: UserRound, title: "I'm looking for work", text: 'Build a profile, get matched to jobs and apply online.' },
          { to: '/register/employer', icon: Building2, title: "I'm hiring", text: 'Register your company, post vacancies and manage applicants.' },
        ].map(({ to, icon: Icon, title, text }) => (
          <Link key={to} to={to} className="group rounded-xl border-2 border-slate-200 p-5 transition hover:border-brand-500 hover:bg-brand-50/50 dark:border-slate-700 dark:hover:bg-brand-950/30">
            <Icon className="h-8 w-8 text-brand-600" />
            <p className="mt-3 font-semibold">{title}</p>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">{text}</p>
          </Link>
        ))}
      </div>
    </AuthShell>
  );
}
