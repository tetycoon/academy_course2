import { Navigate, useLocation } from 'react-router-dom';
import { useCustomerStore } from '@/store/customer-store';
import { Loading } from '@/components/ui/Loading';

interface CustomerRouteProps {
  children: React.ReactNode;
}

export function CustomerRoute({ children }: CustomerRouteProps) {
  const { customer, isHydrated } = useCustomerStore();
  const location = useLocation();

  if (!isHydrated) {
    return <Loading />;
  }

  if (!customer) {
    return (
      <Navigate to="/portal/login" state={{ from: location }} replace />
    );
  }

  return <>{children}</>;
}
