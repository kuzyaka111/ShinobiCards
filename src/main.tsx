import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RouterProvider } from 'react-router-dom';
import { AuthProvider } from '@/features/auth/AuthProvider';
import { SettingsProvider } from '@/features/settings/SettingsProvider';
import { SettingsModal } from '@/features/settings/SettingsModal';
import { ToastProvider } from '@/shared/ui/Toast/ToastProvider';
import { router } from '@/app/router';
import { installStaleBuildGuard } from '@/lib/staleBuild';
import '@/styles/tokens.css';
import '@/styles/themes.css';
import '@/styles/village-themes.css';
import '@/styles/global.css';

installStaleBuildGuard();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      // Deterministic answers (RLS, validation, "not found") carry a `code`;
      // retrying them only doubles the round trip on a slow connection.
      retry: (failureCount, error) => {
        if (failureCount >= 1) {
          return false;
        }
        const code = (error as { code?: unknown } | null | undefined)?.code;
        return typeof code !== 'string';
      },
      refetchOnWindowFocus: false,
    },
  },
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <SettingsProvider>
        <ToastProvider>
          <AuthProvider>
            <RouterProvider router={router} />
            <SettingsModal />
          </AuthProvider>
        </ToastProvider>
      </SettingsProvider>
    </QueryClientProvider>
  </StrictMode>,
);
