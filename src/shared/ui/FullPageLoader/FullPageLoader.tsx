import styles from './FullPageLoader.module.css';

export function FullPageLoader({ label = 'Загрузка…' }: { label?: string }) {
  return (
    <div className={styles.wrapper} role="status" aria-live="polite">
      <span className={styles.spinner} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </div>
  );
}
