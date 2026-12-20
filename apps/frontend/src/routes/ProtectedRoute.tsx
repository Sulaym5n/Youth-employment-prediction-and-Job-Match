import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { LoadingBlock } from '@/components/ui';
import { homePathFor, useAuth } from '@/hooks/useAuth';
import type { Role } from '@/types/api';

export function ProtectedRoute({ roles }: { roles: Role[] }) {
  const { status, user } = useAuth();
  const location = useLocation();
  if (status === 'loading') return <LoadingBlock className="min-h-screen" />;
  if (!user) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />;
  if (!roles.includes(user.role)) return <Navigate to={homePathFor(user.role)} replace />;
  return <Outlet />;
}

/** For login/register pages: signed-in users go to their dashboard. */
export function GuestOnly() {
  const { status, user } = useAuth();
  if (status === 'loading') return <LoadingBlock className="min-h-[60vh]" />;
  if (user) return <Navigate to={homePathFor(user.role)} replace />;
  return <Outlet />;
}
