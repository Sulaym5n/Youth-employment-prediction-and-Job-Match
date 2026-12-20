import { lazy, Suspense, type ComponentType } from 'react';
import { Route, Routes } from 'react-router-dom';
import { LoadingBlock } from '@/components/ui';
import { ButtonLink } from '@/components/ui';
import { LoginPage } from '@/features/auth/LoginPage';
import { ForgotPasswordPage, ResetPasswordPage, VerifyEmailPage } from '@/features/auth/PasswordPages';
import { RegisterChoicePage } from '@/features/auth/RegisterChoicePage';
import { RegisterEmployerPage } from '@/features/auth/RegisterEmployerPage';
import { RegisterSeekerPage } from '@/features/auth/RegisterSeekerPage';
import { AboutPage } from '@/features/public/AboutPage';
import { CompanyPage } from '@/features/public/CompanyPage';
import { JobDetailsPage } from '@/features/public/JobDetailsPage';
import { JobsPage } from '@/features/public/JobsPage';
import { LandingPage } from '@/features/public/LandingPage';
import { DashboardLayout } from '@/layouts/DashboardLayout';
import { PublicLayout } from '@/layouts/PublicLayout';
import { GuestOnly, ProtectedRoute } from './ProtectedRoute';

/** Lazy-load a named export so each portal ships as its own chunk. */
function named<M extends Record<string, unknown>, K extends keyof M>(load: () => Promise<M>, key: K) {
  return lazy(async () => ({ default: (await load())[key] as ComponentType }));
}

const seeker = () => import('./portals/seeker');
const employer = () => import('./portals/employer');
const admin = () => import('./portals/admin');
const shared = () => import('@/features/shared/NotificationsPage');
const settings = () => import('@/features/shared/SettingsPage');

const NotificationsPage = named(shared, 'NotificationsPage');
const SettingsPage = named(settings, 'SettingsPage');

const SeekerDashboard = named(seeker, 'SeekerDashboard');
const ProfilePage = named(seeker, 'ProfilePage');
const QualificationsPage = named(seeker, 'QualificationsPage');
const CvsPage = named(seeker, 'CvsPage');
const RecommendationsPage = named(seeker, 'RecommendationsPage');
const SavedJobsPage = named(seeker, 'SavedJobsPage');
const ApplicationsPage = named(seeker, 'ApplicationsPage');
const ApplicationDetailPage = named(seeker, 'ApplicationDetailPage');
const PredictionPage = named(seeker, 'PredictionPage');

const EmployerDashboard = named(employer, 'EmployerDashboard');
const CompanyProfilePage = named(employer, 'CompanyProfilePage');
const VacanciesPage = named(employer, 'VacanciesPage');
const VacancyFormPage = named(employer, 'VacancyFormPage');
const ApplicantsPage = named(employer, 'ApplicantsPage');
const ApplicantDetailPage = named(employer, 'ApplicantDetailPage');

const AdminDashboard = named(admin, 'AdminDashboard');
const EmployersPage = named(admin, 'EmployersPage');
const UsersPage = named(admin, 'UsersPage');
const VacanciesModerationPage = named(admin, 'VacanciesModerationPage');
const AdminApplicationsPage = named(admin, 'AdminApplicationsPage');
const CategoriesPage = named(admin, 'CategoriesPage');
const NotificationsMonitorPage = named(admin, 'NotificationsMonitorPage');
const ReportsPage = named(admin, 'ReportsPage');
const AuditPage = named(admin, 'AuditPage');

export function AppRoutes() {
  return (
    <Suspense fallback={<LoadingBlock className="min-h-[60vh]" />}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<LandingPage />} />
          <Route path="about" element={<AboutPage />} />
          <Route path="jobs" element={<JobsPage />} />
          <Route path="jobs/:id" element={<JobDetailsPage />} />
          <Route path="companies/:id" element={<CompanyPage />} />
          <Route element={<GuestOnly />}>
            <Route path="login" element={<LoginPage />} />
            <Route path="register" element={<RegisterChoicePage />} />
            <Route path="register/job-seeker" element={<RegisterSeekerPage />} />
            <Route path="register/employer" element={<RegisterEmployerPage />} />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
          </Route>
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="verify-email" element={<VerifyEmailPage />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route element={<ProtectedRoute roles={['JOB_SEEKER']} />}>
          <Route path="seeker" element={<DashboardLayout />}>
            <Route index element={<SeekerDashboard />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="qualifications" element={<QualificationsPage />} />
            <Route path="cvs" element={<CvsPage />} />
            <Route path="recommendations" element={<RecommendationsPage />} />
            <Route path="saved" element={<SavedJobsPage />} />
            <Route path="applications" element={<ApplicationsPage />} />
            <Route path="applications/:id" element={<ApplicationDetailPage />} />
            <Route path="prediction" element={<PredictionPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['EMPLOYER']} />}>
          <Route path="employer" element={<DashboardLayout />}>
            <Route index element={<EmployerDashboard />} />
            <Route path="company" element={<CompanyProfilePage />} />
            <Route path="jobs" element={<VacanciesPage />} />
            <Route path="jobs/new" element={<VacancyFormPage />} />
            <Route path="jobs/:id" element={<VacancyFormPage />} />
            <Route path="applications" element={<ApplicantsPage />} />
            <Route path="applications/:id" element={<ApplicantDetailPage />} />
            <Route path="notifications" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>

        <Route element={<ProtectedRoute roles={['ADMIN']} />}>
          <Route path="admin" element={<DashboardLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="employers" element={<EmployersPage />} />
            <Route path="users" element={<UsersPage />} />
            <Route path="vacancies" element={<VacanciesModerationPage />} />
            <Route path="applications" element={<AdminApplicationsPage />} />
            <Route path="categories" element={<CategoriesPage />} />
            <Route path="notifications" element={<NotificationsMonitorPage />} />
            <Route path="reports" element={<ReportsPage />} />
            <Route path="audit" element={<AuditPage />} />
            <Route path="inbox" element={<NotificationsPage />} />
            <Route path="settings" element={<SettingsPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Route>
      </Routes>
    </Suspense>
  );
}

function NotFound() {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-4 py-24 text-center">
      <p className="text-5xl font-bold text-brand-600">404</p>
      <h1 className="mt-4 text-xl font-semibold">Page not found</h1>
      <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">The page you are looking for does not exist or has moved.</p>
      <ButtonLink to="/" className="mt-6">Back to home</ButtonLink>
    </div>
  );
}
