import { createContext } from 'react';

export type Theme = 'light' | 'dark';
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
