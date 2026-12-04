import type { ReactNode } from 'react';
import clsx from 'clsx';
import styles from './Panel.module.css';

export interface PanelProps {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  bodyClassName?: string;
  scroll?: boolean;
  footer?: ReactNode;
}

export function Panel({ title, actions, children, className, bodyClassName, scroll = false, footer }: PanelProps) {
  return (
    <section className={clsx(styles.panel, className)}>
      {(title || actions) && (
        <header className={styles.header}>
          {title && <h2 className={styles.title}>{title}</h2>}
          {actions && <div className={styles.actions}>{actions}</div>}
        </header>
      )}
      <div className={clsx(styles.body, scroll && styles.scroll, bodyClassName)}>{children}</div>
      {footer && <footer className={styles.footer}>{footer}</footer>}
    </section>
  );
}
