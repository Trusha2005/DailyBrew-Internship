import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth.js';
import LoadingSpinner from '../common/LoadingSpinner.jsx';

export default function ProtectedRoute() {
  const { admin, checking, signedOut } = useAuth();
  const { pathname } = useLocation();
  if (checking) {
    return (
      <main className="admin-entry" role="status">
        <div className="flex items-center gap-3 text-coffee">
          <LoadingSpinner label="Verifying session" /> Checking your Admin Studio session…
        </div>
      </main>
    );
  }
  return admin?.role === 'admin' ? <Outlet /> : (
    <Navigate to="/admin/login" state={signedOut ? null : { from: pathname }} replace />
  );
}
