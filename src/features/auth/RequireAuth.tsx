import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/features/auth/useAuth';
import { FullPageLoader } from '@/shared/ui/FullPageLoader/FullPageLoader';

export function RequireAuth({ children }: { children: ReactNode }) {
  const { session, loading, recovery } = useAuth();
  const location = useLocation();

  if (recovery === 'checking') return <FullPageLoader label="Проверяем ссылку восстановления…" />;
  if (recovery !== 'none') return <Navigate to="/reset-password" replace />;

  if (loading) {
    return <FullPageLoader label="Проверяем сессию…" />;
  }

  if (!session) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <>{children}</>;
}
