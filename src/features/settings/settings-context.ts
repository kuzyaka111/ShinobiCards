import { createContext } from 'react';
import type { Theme } from './themes';

export type { Theme };
export type Motion = 'on' | 'off';

export interface SettingsState {
  theme: Theme;
  motion: Motion;
  scale: number;
  settingsOpen: boolean;
  setTheme: (theme: Theme) => void;
  setMotion: (motion: Motion) => void;
  setScale: (scale: number) => void;
  openSettings: () => void;
  closeSettings: () => void;
}

export const SettingsContext = createContext<SettingsState | null>(null);
