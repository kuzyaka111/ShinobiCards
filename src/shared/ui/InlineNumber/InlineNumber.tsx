import type { FocusEvent, KeyboardEvent } from 'react';
import clsx from 'clsx';
import styles from './InlineNumber.module.css';

export interface InlineNumberProps {
  value: number;
  onCommit: (value: number) => void;
  min?: number;
  max?: number;
  ariaLabel: string;
  className?: string;
  disabled?: boolean;
}

export function InlineNumber({
  value,
  onCommit,
  min = 0,
  max,
  ariaLabel,
  className,
  disabled = false,
}: InlineNumberProps) {
  function commit(event: FocusEvent<HTMLInputElement>) {
    const parsed = Number(event.currentTarget.value);
    if (!Number.isFinite(parsed)) {
      event.currentTarget.value = String(value);
      return;
    }
    const clamped = Math.min(max ?? Number.MAX_SAFE_INTEGER, Math.max(min, Math.trunc(parsed)));
    event.currentTarget.value = String(clamped);
    if (clamped !== value) {
      onCommit(clamped);
    }
  }

  function handleKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter') {
      event.currentTarget.blur();
    }
    if (event.key === 'Escape') {
      event.currentTarget.value = String(value);
      event.currentTarget.blur();
    }
  }

  return (
    <input
      key={value}
      type="number"
      inputMode="numeric"
      className={clsx(styles.input, className)}
      defaultValue={value}
      min={min}
      max={max}
      aria-label={ariaLabel}
      disabled={disabled}
      onBlur={commit}
      onKeyDown={handleKeyDown}
    />
  );
}
