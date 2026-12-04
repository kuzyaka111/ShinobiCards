import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppShell } from './AppShell';
import { RequireAuth } from '@/features/auth/RequireAuth';
import { LoginPage } from '@/pages/LoginPage/LoginPage';
import { ChroniclesPage } from '@/pages/ChroniclesPage/ChroniclesPage';
import { ChroniclePage } from '@/pages/ChroniclePage/ChroniclePage';
import { ArchivePage } from '@/pages/ArchivePage/ArchivePage';
import { CodexPage } from '@/pages/CodexPage/CodexPage';
import { CharacterPage } from '@/pages/CharacterPage/CharacterPage';
import { NotFoundPage } from '@/pages/NotFoundPage/NotFoundPage';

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
        { path: '/chronicles/:chronicleId', element: <ChroniclePage /> },
        { path: '/archive', element: <ArchivePage /> },
        { path: '/codex', element: <CodexPage /> },
      ],
    },
    {
      path: '/characters/:characterId',
      element: (
        <RequireAuth>
          <CharacterPage />
        </RequireAuth>
      ),
    },
    { path: '*', element: <NotFoundPage /> },
  ],
  { basename: import.meta.env.BASE_URL },
);
