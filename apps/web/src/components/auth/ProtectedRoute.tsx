import { Navigate, useLocation } from 'react-router-dom';
import { useAdminStore } from '@/store/auth-store';
import { Loading } from '@/components/ui/Loading';

interface ProtectedRouteProps {
  children: React.ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { admin, isHydrated } = useAdminStore();
  const location = useLocation();

  if (!isHydrated) {
    return <Loading />;
  }

  if (!admin) {
    return <Navigate to="/admin-panel" state={{ from: location }} replace />;
  }

  return <>{children}</>;
}
