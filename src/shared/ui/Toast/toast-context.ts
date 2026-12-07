import { createContext } from 'react';

export type ToastTone = 'success' | 'error' | 'info' | 'warning';

export interface ToastContextValue {
  toast: (message: string, tone?: ToastTone) => void;
}

export const ToastContext = createContext<ToastContextValue | null>(null);
