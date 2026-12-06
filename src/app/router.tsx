import { lazy, Suspense, type ReactNode } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from './AppShell';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { LoginPage } from '@/pages/LoginPage/LoginPage';
import { ChroniclesPage } from '@/pages/ChroniclesPage/ChroniclesPage';
import { NotFoundPage } from '@/pages/NotFoundPage/NotFoundPage';
import { FullPageLoader } from '@/shared/ui/FullPageLoader/FullPageLoader';

const ChroniclePage = lazy(() =>
  import('@/pages/ChroniclePage/ChroniclePage').then((module) => ({
    default: module.ChroniclePage,
  })),
);
const ArchivePage = lazy(() =>
  import('@/pages/ArchivePage/ArchivePage').then((module) => ({ default: module.ArchivePage })),
);
const CodexPage = lazy(() =>
  import('@/pages/CodexPage/CodexPage').then((module) => ({ default: module.CodexPage })),
);
const CharacterPage = lazy(() =>
  import('@/pages/CharacterPage/CharacterPage').then((module) => ({
    default: module.CharacterPage,
  })),
);

function SuspenseRoute({ children }: { children: ReactNode }) {
  return <Suspense fallback={<FullPageLoader label="Загрузка страницы…" />}>{children}</Suspense>;
}

export const router = createBrowserRouter(
  [
    { path: '/login', element: <LoginPage /> },
    {
      element: (
        <RequireAuth>
          <AppShell />
        </RequireAuth>
      ),
      children: [
        { index: true, element: <Navigate to="/chronicles" replace /> },
        { path: '/chronicles', element: <ChroniclesPage /> },
        {
          path: '/chronicles/:chronicleId',
          element: (
            <SuspenseRoute>
              <ChroniclePage />
            </SuspenseRoute>
          ),
        },
        {
          path: '/archive',
          element: (
            <SuspenseRoute>
              <ArchivePage />
            </SuspenseRoute>
          ),
        },
        {
          path: '/codex',
          element: (
            <SuspenseRoute>
              <CodexPage />
            </SuspenseRoute>
          ),
        },
      ],
    },
    {
      path: '/characters/:characterId',
      element: (
        <RequireAuth>
          <SuspenseRoute>
            <CharacterPage />
          </SuspenseRoute>
        </RequireAuth>
      ),
    },
    { path: '*', element: <NotFoundPage /> },
  ],
  { basename: import.meta.env.BASE_URL },
);
