import { LayoutDashboard, Menu, X } from 'lucide-react';
import { useState } from 'react';
import { NavLink, Outlet } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { ThemeToggle } from '@/components/ThemeToggle';
import { ButtonLink } from '@/components/ui';
import { homePathFor, useAuth } from '@/hooks/useAuth';
import { cn } from '@/lib/format';

const NAV = [
  { to: '/jobs', label: 'Find jobs' },
  { to: '/about', label: 'About' },
  { to: '/register/employer', label: 'For employers' },
];

export function PublicLayout() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }: { isActive: boolean }) =>
    cn('rounded-lg px-3 py-2 text-sm font-medium transition', isActive ? 'text-brand-700 dark:text-brand-300' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white');

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/85 backdrop-blur dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
          <Logo />
          <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className={link}>
                {n.label}
              </NavLink>
            ))}
          </nav>
          <div className="hidden items-center gap-2 md:flex">
            <ThemeToggle />
            {user ? (
              <ButtonLink to={homePathFor(user.role)} icon={<LayoutDashboard className="h-4 w-4" />}>
                Dashboard
              </ButtonLink>
            ) : (
              <>
                <ButtonLink to="/login" variant="ghost">
                  Log in
                </ButtonLink>
                <ButtonLink to="/register">Create account</ButtonLink>
              </>
            )}
          </div>
          <div className="flex items-center gap-1 md:hidden">
            <ThemeToggle />
            <button onClick={() => setOpen((o) => !o)} className="rounded-lg p-2" aria-label="Toggle menu" aria-expanded={open}>
              {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>
        {open && (
          <nav className="border-t border-slate-200 px-4 py-3 md:hidden dark:border-slate-800" aria-label="Mobile">
            <div className="flex flex-col gap-1">
              {NAV.map((n) => (
                <NavLink key={n.to} to={n.to} className={link} onClick={() => setOpen(false)}>
                  {n.label}
                </NavLink>
              ))}
              <div className="mt-2 flex gap-2">
                {user ? (
                  <ButtonLink to={homePathFor(user.role)} className="flex-1" onClick={() => setOpen(false)}>
                    Dashboard
                  </ButtonLink>
                ) : (
                  <>
                    <ButtonLink to="/login" variant="outline" className="flex-1" onClick={() => setOpen(false)}>
                      Log in
                    </ButtonLink>
                    <ButtonLink to="/register" className="flex-1" onClick={() => setOpen(false)}>
                      Sign up
                    </ButtonLink>
                  </>
                )}
              </div>
            </div>
          </nav>
        )}
      </header>
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:px-6 md:grid-cols-4">
          <div className="md:col-span-2">
            <Logo />
            <p className="mt-3 max-w-sm text-sm text-slate-600 dark:text-slate-400">
              Connecting job seekers across all eight regions of The Gambia with employers — for graduates, tradespeople, school leavers and everyone in between.
            </p>
          </div>
          <div>
            <p className="text-sm font-semibold">Job seekers</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><NavLink to="/jobs" className="hover:text-brand-700">Browse jobs</NavLink></li>
              <li><NavLink to="/register/job-seeker" className="hover:text-brand-700">Create a profile</NavLink></li>
            </ul>
          </div>
          <div>
            <p className="text-sm font-semibold">Employers</p>
            <ul className="mt-3 space-y-2 text-sm text-slate-600 dark:text-slate-400">
              <li><NavLink to="/register/employer" className="hover:text-brand-700">Register your company</NavLink></li>
              <li><NavLink to="/about" className="hover:text-brand-700">How it works</NavLink></li>
            </ul>
          </div>
        </div>
        <div className="border-t border-slate-200 py-4 text-center text-xs text-slate-500 dark:border-slate-800">© {new Date().getFullYear()} Gambia Jobs</div>
      </footer>
    </div>
  );
}
