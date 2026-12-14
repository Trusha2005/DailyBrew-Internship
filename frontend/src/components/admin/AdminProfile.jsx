import { useState } from 'react';
import { LogOut } from 'lucide-react';
import useAuth from '../../hooks/useAuth.js';

export default function AdminProfile() {
  const { admin, logout } = useAuth();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');

  async function handleLogout() {
    if (pending) return;
    setPending(true);
    setError('');
    try {
      await logout();
    } catch (failure) {
      if (failure.status !== 401) setError('Could not sign out. Please try again.');
      setPending(false);
    }
  }

  return (
    <section className="mt-auto border-t border-sidebar-border pt-4" aria-label="Administrator profile">
      <div className="flex min-w-0 items-center gap-3">
        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-sidebar-surface text-caramel" aria-hidden="true">
          {admin.email.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0">
          <p className="text-sm font-semibold text-vanilla">Administrator</p>
          <p className="break-all text-xs text-sidebar-muted">{admin.email}</p>
          <p className="text-xs text-sidebar-muted">Internal workspace</p>
        </div>
      </div>
      <button type="button" className="workspace-link mt-3 w-full" onClick={handleLogout} disabled={pending}>
        <LogOut size={17} aria-hidden="true" /> {pending ? 'Signing out…' : 'Sign out'}
      </button>
      {error && <p className="mt-2 text-xs text-sidebar-muted" role="alert">{error}</p>}
    </section>
  );
}
