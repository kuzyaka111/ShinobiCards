import clsx from 'clsx';
import styles from './ProgressBar.module.css';

export interface ProgressBarProps {
  value: number;
  max: number;
  tone?: 'health' | 'chakra' | 'xp' | 'neutral';
  label?: string;
  className?: string;
}

export function ProgressBar({ value, max, tone = 'neutral', label, className }: ProgressBarProps) {
  const safeMax = max > 0 ? max : 1;
  const ratio = Math.min(1, Math.max(0, value / safeMax));
  return (
    <div
      className={clsx(styles.track, styles[tone], className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-label={label}
    >
      <div className={styles.fill} style={{ width: `${ratio * 100}%` }} />
    </div>
  );
}
