import { Navigate, Outlet, useLocation } from 'react-router';
import { useSelector } from 'react-redux';

export default function ProtectedRoute({ roles }) {
  const user = useSelector((s) => s.auth.user);
  const loc = useLocation();
  if (!user) return <Navigate to="/login" state={{ from: loc.pathname + loc.search }} replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return <Outlet />;
}
