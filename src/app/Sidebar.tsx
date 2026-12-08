import { NavLink } from 'react-router-dom';
import { BookOpen, Library, LogOut, ScrollText, Settings, X } from 'lucide-react';
import clsx from 'clsx';
import { useAuth } from '@/features/auth/useAuth';
import { useSettings } from '@/features/settings/useSettings';
import { IconButton } from '@/shared/ui/IconButton/IconButton';
import styles from './Sidebar.module.css';

const NAV_ITEMS = [
  { to: '/chronicles', label: 'Хроники', icon: ScrollText },
  { to: '/archive', label: 'Архив', icon: Library },
  { to: '/codex', label: 'Кодекс', icon: BookOpen },
];

export interface SidebarProps {
  open: boolean;
  onClose: () => void;
}

export function Sidebar({ open, onClose }: SidebarProps) {
  const { profile, user, signOut } = useAuth();
  const { openSettings } = useSettings();
  const metadataName =
    typeof user?.user_metadata?.display_name === 'string'
      ? user.user_metadata.display_name
      : undefined;
  // The nickname from the JWT is available instantly; the profiles row only
  // confirms it. Without this the sidebar flashes the email on every load.
  const displayName = profile?.display_name ?? metadataName ?? user?.email ?? 'Аккаунт';

  return (
    <aside className={clsx(styles.sidebar, open && styles.open)} aria-label="Боковое меню">
      <div className={styles.header}>
        <span className={styles.brand}>
          {/* Протектор: ткань повязки и металлическая пластина с иероглифом темы. */}
          <span className={styles.protector} aria-hidden="true">
            <span className={styles.plate} />
          </span>
          <span className={styles.brandText}>
            <span className={styles.brandName}>ShinobiCards</span>
            <span className={styles.brandTag}>Хроники шиноби</span>
          </span>
        </span>
        <IconButton label="Закрыть меню" className={styles.close} onClick={onClose}>
          <X size={18} />
        </IconButton>
      </div>

      <nav className={styles.nav} aria-label="Разделы">
        <span className={styles.navCaption}>Разделы</span>
        {NAV_ITEMS.map(({ to, label, icon: Icon }) => (
          <NavLink
            key={to}
            to={to}
            onClick={onClose}
            className={({ isActive }) => clsx(styles.navItem, isActive && styles.active)}
          >
            <Icon size={18} />
            <span>{label}</span>
          </NavLink>
        ))}
      </nav>

      <div className={styles.footer}>
        <div className={styles.account} title={displayName}>
          <span className={styles.avatar} aria-hidden="true">
            {displayName.slice(0, 1).toUpperCase()}
          </span>
          <span className={styles.accountName}>{displayName}</span>
        </div>
        <div className={styles.footerActions}>
          <button type="button" className={styles.footerButton} onClick={openSettings}>
            <Settings size={16} />
            <span>Настройки</span>
          </button>
          <button type="button" className={styles.footerButton} onClick={() => void signOut()}>
            <LogOut size={16} />
            <span>Выйти</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
