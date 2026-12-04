import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, Info, XCircle, X } from 'lucide-react';
import clsx from 'clsx';
import { IconButton } from '../IconButton/IconButton';
import { ToastContext, type ToastTone } from './toast-context';
import styles from './Toast.module.css';

interface ToastItem {
  id: number;
  tone: ToastTone;
  message: string;
}

const ICONS = {
  success: CheckCircle2,
  error: XCircle,
  info: Info,
  warning: AlertTriangle,
} as const;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((current) => current.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, tone: ToastTone = 'info') => {
      const id = Date.now() + Math.random();
      setItems((current) => [...current, { id, tone, message }]);
      window.setTimeout(() => dismiss(id), 5000);
    },
    [dismiss],
  );

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className={styles.stack} role="region" aria-label="Уведомления">
          {items.map((item) => {
            const Icon = ICONS[item.tone];
            return (
              <div key={item.id} className={clsx(styles.toast, styles[item.tone])} role="status">
                <Icon size={18} className={styles.icon} />
                <span className={styles.message}>{item.message}</span>
                <IconButton label="Закрыть" size="sm" onClick={() => dismiss(item.id)}>
                  <X size={14} />
                </IconButton>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
