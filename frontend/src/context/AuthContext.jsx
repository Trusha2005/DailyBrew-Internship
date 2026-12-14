import { createContext, useCallback, useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { onAdminSessionExpired, setAdminCsrfToken } from '../services/api.js';
import { getAdminSession, signIn, signOut } from '../services/authService.js';

export const AuthContext = createContext(null);

export function AdminAuthProvider() {
  const [admin, setAdmin] = useState(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState('');
  const [signedOut, setSignedOut] = useState(false);

  const checkSession = useCallback(async (signal) => {
    setChecking(true);
    try {
      const profile = await getAdminSession({ signal });
      if (!signal?.aborted) {
        setAdmin(profile);
        setError('');
      }
    } catch (failure) {
      if (!signal?.aborted) {
        setAdminCsrfToken(undefined);
        setAdmin(null);
        setError(failure.status === 401 ? '' : 'Could not verify your session. You can try signing in.');
      }
    } finally {
      if (!signal?.aborted) setChecking(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const unsubscribe = onAdminSessionExpired(() => {
      setAdminCsrfToken(undefined);
      setAdmin(null);
      setError('Your session has expired. Please sign in again.');
    });
    checkSession(controller.signal);
    return () => {
      controller.abort();
      unsubscribe();
      setAdminCsrfToken(undefined);
    };
  }, [checkSession]);

  async function login(email, password) {
    setAdmin(await signIn(email, password));
    setError('');
    setSignedOut(false);
  }

  async function logout() {
    await signOut();
    // Removing the profile unmounts protected pages and their local state.
    setSignedOut(true);
    setAdmin(null);
    setError('');
  }

  return (
    <AuthContext.Provider value={{ admin, checking, error, signedOut, login, logout, checkSession }}>
      <Outlet />
    </AuthContext.Provider>
  );
}
