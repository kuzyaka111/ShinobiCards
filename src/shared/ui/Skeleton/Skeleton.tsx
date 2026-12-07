import clsx from 'clsx';
import styles from './Skeleton.module.css';

export interface SkeletonProps {
  variant?: 'line' | 'block' | 'circle';
  width?: string;
  height?: string;
  className?: string;
}

export function Skeleton({ variant = 'line', width, height, className }: SkeletonProps) {
  return (
    <span
      className={clsx(styles.skeleton, styles[variant], className)}
      style={{ width, height }}
      aria-hidden="true"
    />
  );
}
