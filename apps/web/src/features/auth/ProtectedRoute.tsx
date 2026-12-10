import { Navigate, Outlet, useLocation } from 'react-router';
import PageLoader from '../../components/ui/PageLoader';
import { useAppSelector } from '../../store';

export default function ProtectedRoute() {
  const status = useAppSelector((s) => s.auth.status);
  const { pathname, search } = useLocation();
  if (status === 'loading') return <PageLoader />;
  if (status === 'unauthenticated')
    // With the query, so a shared link (/?shareId=…) still plays after logging in
    return <Navigate to="/login" replace state={{ from: pathname + search }} />;
  return <Outlet />;
}
