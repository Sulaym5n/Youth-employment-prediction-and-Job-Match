import {
  BarChart3, Bell, Bookmark, Briefcase, Building2, ClipboardList, FileText, FolderKanban, GraduationCap, Home,
  LayoutDashboard, LogOut, Menu, ScrollText, Settings, ShieldCheck, Sparkles, Tags, TrendingUp, User as UserIcon, Users, X,
} from 'lucide-react';
import { useState, type ComponentType } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { Logo } from '@/components/Logo';
import { NotificationBell } from '@/components/NotificationBell';
import { ThemeToggle } from '@/components/ThemeToggle';
import { Alert } from '@/components/ui';
import { useAuth } from '@/hooks/useAuth';
import { post } from '@/services/api';
import { cn, initials } from '@/lib/format';
import type { Role } from '@/types/api';

interface NavItem {
  to: string;
  label: string;
  icon: ComponentType<{ className?: string }>;
  end?: boolean;
}

const NAV: Record<Role, NavItem[]> = {
  JOB_SEEKER: [
    { to: '/seeker', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/seeker/recommendations', label: 'Recommended jobs', icon: Sparkles },
    { to: '/seeker/applications', label: 'My applications', icon: ClipboardList },
    { to: '/seeker/saved', label: 'Saved jobs', icon: Bookmark },
    { to: '/seeker/profile', label: 'Profile', icon: UserIcon },
    { to: '/seeker/qualifications', label: 'Education & skills', icon: GraduationCap },
    { to: '/seeker/cvs', label: 'CVs', icon: FileText },
    { to: '/seeker/prediction', label: 'Employment outlook', icon: TrendingUp },
    { to: '/seeker/notifications', label: 'Notifications', icon: Bell },
    { to: '/seeker/settings', label: 'Settings', icon: Settings },
  ],
  EMPLOYER: [
    { to: '/employer', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/employer/jobs', label: 'Vacancies', icon: Briefcase },
    { to: '/employer/applications', label: 'Applicants', icon: Users },
    { to: '/employer/company', label: 'Company profile', icon: Building2 },
    { to: '/employer/notifications', label: 'Notifications', icon: Bell },
    { to: '/employer/settings', label: 'Settings', icon: Settings },
  ],
  ADMIN: [
    { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/admin/employers', label: 'Employers', icon: Building2 },
    { to: '/admin/users', label: 'Users', icon: Users },
    { to: '/admin/vacancies', label: 'Vacancy moderation', icon: ShieldCheck },
    { to: '/admin/applications', label: 'Applications', icon: FolderKanban },
    { to: '/admin/categories', label: 'Job categories', icon: Tags },
    { to: '/admin/notifications', label: 'Notification delivery', icon: Bell },
    { to: '/admin/reports', label: 'Reports', icon: BarChart3 },
    { to: '/admin/audit', label: 'Audit history', icon: ScrollText },
    { to: '/admin/inbox', label: 'My notifications', icon: Bell },
    { to: '/admin/settings', label: 'Settings', icon: Settings },
  ],
};

const NOTIF_HREF: Record<Role, string> = { JOB_SEEKER: '/seeker/notifications', EMPLOYER: '/employer/notifications', ADMIN: '/admin/inbox' };
const ROLE_LABEL: Record<Role, string> = { JOB_SEEKER: 'Job seeker', EMPLOYER: 'Employer', ADMIN: 'Administrator' };

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  if (!user) return null;
  const items = NAV[user.role];
  const name = `${user.firstName} ${user.lastName}`;

  const sidebar = (
    <nav className="flex flex-col gap-0.5 p-3" aria-label="Dashboard">
      {items.map(({ to, label, icon: Icon, end }) => (
        <NavLink
          key={to}
          to={to}
          end={end}
          onClick={() => setOpen(false)}
          className={({ isActive }) =>
            cn(
              'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition',
              isActive ? 'bg-brand-50 text-brand-800 dark:bg-brand-950 dark:text-brand-200' : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white',
            )
          }
        >
          <Icon className="h-4.5 w-4.5 shrink-0" />
          {label}
        </NavLink>
      ))}
      <Link to="/jobs" className="mt-3 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800">
        <Home className="h-4.5 w-4.5" /> Public job board
      </Link>
    </nav>
  );

  return (
    <div className="min-h-screen">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex dark:border-slate-800 dark:bg-slate-900">
        <div className="flex h-16 items-center border-b border-slate-200 px-5 dark:border-slate-800">
          <Logo to="/" />
        </div>
        <div className="flex-1 overflow-y-auto">{sidebar}</div>
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-950/50" onClick={() => setOpen(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-72 flex-col bg-white shadow-xl dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-4 dark:border-slate-800">
              <Logo />
              <button onClick={() => setOpen(false)} aria-label="Close menu" className="rounded-lg p-2">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{sidebar}</div>
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6 dark:border-slate-800 dark:bg-slate-950/85">
          <button className="rounded-lg p-2 lg:hidden" onClick={() => setOpen(true)} aria-label="Open menu">
            <Menu className="h-6 w-6" />
          </button>
          <div className="hidden text-sm text-slate-500 lg:block">{ROLE_LABEL[user.role]} workspace</div>
          <div className="flex items-center gap-1">
            <ThemeToggle />
            <NotificationBell allHref={NOTIF_HREF[user.role]} />
            <div className="ml-2 hidden items-center gap-2.5 sm:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-600 text-sm font-semibold text-white">{initials(name)}</span>
              <div className="leading-tight">
                <p className="text-sm font-medium">{name}</p>
                <p className="text-xs text-slate-500">{user.email}</p>
              </div>
            </div>
            <button
              onClick={async () => {
                await logout();
                navigate('/login');
              }}
              className="ml-1 rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
              aria-label="Log out"
              title="Log out"
            >
              <LogOut className="h-5 w-5" />
            </button>
          </div>
        </header>
        <main id="main" className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:py-8">
          {!user.emailVerified && <VerifyBanner />}
          <Outlet />
        </main>
      </div>
    </div>
  );
}

function VerifyBanner() {
  const [state, setState] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  return (
    <Alert tone="info" className="mb-6">
      Please confirm your e-mail address using the link we sent you.{' '}
      {state === 'sent' ? (
        <strong>A new link has been sent.</strong>
      ) : (
        <button
          className="font-semibold underline disabled:opacity-60"
          disabled={state === 'sending'}
          onClick={async () => {
            setState('sending');
            try {
              await post('/auth/resend-verification');
              setState('sent');
            } catch {
              setState('error');
            }
          }}
        >
          {state === 'error' ? 'Could not send — try again' : 'Resend link'}
        </button>
      )}
    </Alert>
  );
}
