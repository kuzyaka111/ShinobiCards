import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import clsx from 'clsx';
import styles from './ContextMenu.module.css';

export interface ContextMenuItem {
  id: string;
  label: string;
  icon?: ReactNode;
  danger?: boolean;
  disabled?: boolean;
  separatorBefore?: boolean;
  onSelect: () => void;
}

export interface ContextMenuProps {
  items: ContextMenuItem[];
  position: { x: number; y: number } | null;
  onClose: () => void;
}

export function ContextMenu({ items, position, onClose }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [adjusted, setAdjusted] = useState<{ x: number; y: number } | null>(position);
  const handleClose = useEffectEvent(() => onClose());

  useLayoutEffect(() => {
    if (!position || !menuRef.current) {
      setAdjusted(position);
      return;
    }
    const rect = menuRef.current.getBoundingClientRect();
    const margin = 8;
    let x = position.x;
    let y = position.y;
    if (x + rect.width + margin > window.innerWidth) {
      x = window.innerWidth - rect.width - margin;
    }
    if (y + rect.height + margin > window.innerHeight) {
      y = window.innerHeight - rect.height - margin;
    }
    setAdjusted({ x: Math.max(margin, x), y: Math.max(margin, y) });
  }, [position]);

  useEffect(() => {
    if (!position) {
      return;
    }
    function handlePointerDown(event: MouseEvent) {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        handleClose();
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        handleClose();
      }
    }
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [position]);

  if (!position || !adjusted) {
    return null;
  }

  return createPortal(
    <div
      ref={menuRef}
      className={styles.menu}
      style={{ left: adjusted.x, top: adjusted.y }}
      role="menu"
    >
      {items.map((item) => (
        <div key={item.id}>
          {item.separatorBefore && <div className={styles.separator} role="separator" />}
          <button
            type="button"
            role="menuitem"
            disabled={item.disabled}
            className={clsx(styles.item, item.danger && styles.danger)}
            onClick={() => {
              item.onSelect();
              onClose();
            }}
          >
            {item.icon && <span className={styles.icon}>{item.icon}</span>}
            <span>{item.label}</span>
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}
