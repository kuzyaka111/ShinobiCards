import { useEffect, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { IconButton } from '@/shared/ui/IconButton/IconButton';
import { Sidebar } from './Sidebar';
import styles from './AppShell.module.css';

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  // The character sheet is the heaviest lazy chunk. Warm it while the browser
  // is idle so opening a card does not start with a cold chunk request.
  useEffect(() => {
    const preload = () => {
      void import('@/pages/CharacterPage/CharacterPage');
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
          <Outlet />
        </main>
      </div>
    </div>
  );
}
