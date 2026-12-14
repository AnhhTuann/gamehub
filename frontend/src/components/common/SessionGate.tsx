import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { expireSession, restoreSession } from '../../services/session';
import { useAuthStore } from '../../store/useAuthStore';

export function SessionInitializer() {
  useEffect(() => {
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } catch {
      /* Storage blocked, restore via cookie */
    }
    void restoreSession();
    const onFocus = () => {
      if (useAuthStore.getState().status === 'AUTHENTICATED')
        void restoreSession();
    };
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, []);
  const expiresAt = useAuthStore((state) => state.expiresAt);
  useEffect(() => {
    if (!expiresAt) return;
    const timer = window.setTimeout(
      expireSession,
      Math.max(0, Date.parse(expiresAt) - Date.now()),
    );
    return () => window.clearTimeout(timer);
  }, [expiresAt]);
  return null;
}

export function SessionGate({
  admin = false,
  guest = false,
}: {
  admin?: boolean;
  guest?: boolean;
}) {
  const { status, canViewAdmin } = useAuthStore();
  const location = useLocation();

  if (status === 'INITIALIZING' || status === 'REFRESHING')
    return <p role="status">Checking your session…</p>;
  if (status === 'ERROR' && !guest)
    return (
      <div role="alert">
        Unable to verify your session.{' '}
        <button onClick={() => void restoreSession()}>Try again</button>
      </div>
    );
  if (guest)
    return status === 'AUTHENTICATED' ? (
      <Navigate to={location.state?.from ?? '/portal'} replace />
    ) : (
      <Outlet />
    );
  if (status !== 'AUTHENTICATED')
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />;
  if (admin && !canViewAdmin)
    return <p role="alert">You don’t have access to the admin dashboard.</p>;
  return <Outlet />;
}
