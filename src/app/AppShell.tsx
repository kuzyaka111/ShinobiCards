import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Menu } from 'lucide-react';
import { IconButton } from '@/shared/ui/IconButton/IconButton';
import { Sidebar } from './Sidebar';
import styles from './AppShell.module.css';

export function AppShell() {
  const [drawerOpen, setDrawerOpen] = useState(false);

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
