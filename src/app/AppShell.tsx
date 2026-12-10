import { Suspense, useEffect, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { IconButton } from '@/shared/ui/IconButton/IconButton';
import { Sidebar } from './Sidebar';
import styles from './AppShell.module.css';

// Страницы грузятся отдельными кусками. Прогреваем их, пока браузер простаивает,
// чтобы переход по меню был мгновенным, без экрана загрузки.
const PAGE_CHUNKS = [
  () => import('@/pages/CharacterPage/CharacterPage'),
  () => import('@/pages/ChroniclePage/ChroniclePage'),
  () => import('@/pages/ArchivePage/ArchivePage'),
  () => import('@/pages/CodexPage/CodexPage'),
];

function PageFallback() {
  return (
    <div className={styles.pageFallback} role="status" aria-live="polite">
      <span className={styles.fallbackSpinner} aria-hidden="true" />
      <span className="sr-only">Загрузка страницы…</span>
    </div>
  );
}

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    const preload = () => {
      for (const load of PAGE_CHUNKS) {
        void load();
      }
    };

    if (typeof window.requestIdleCallback === 'function') {
      const id = window.requestIdleCallback(preload, { timeout: 4_000 });
      return () => window.cancelIdleCallback(id);
    }

    const id = window.setTimeout(preload, 1_500);
    return () => window.clearTimeout(id);
  }, []);

  return (
    <div className={styles.shell}>
      <Sidebar open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      {drawerOpen && <div className={styles.overlay} onClick={() => setDrawerOpen(false)} />}
      <div className={styles.content}>
        <div className={styles.mobileBar}>
          <IconButton label="Открыть меню" onClick={() => setDrawerOpen(true)}>
            <Menu size={20} />
          </IconButton>
          <span className={styles.mobileTitle}>ShinobiCards</span>
        </div>
        <main className={styles.main}>
          {/* Одна граница на все страницы: при переходе (он идёт как transition)
              старая страница остаётся на экране, пока новая не готова. */}
          <Suspense fallback={<PageFallback />}>
            <div key={location.pathname} className={styles.page}>
              <Outlet />
            </div>
          </Suspense>
        </main>
      </div>
    </div>
  );
}
