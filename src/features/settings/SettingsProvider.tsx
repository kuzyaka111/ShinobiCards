import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SettingsContext, type Motion, type Theme } from './settings-context';
import { isTheme } from './themes';

const STORAGE_KEYS = {
  theme: 'shinobicards.theme',
  motion: 'shinobicards.motion',
  scale: 'shinobicards.scale',
} as const;

const MIN_SCALE = 0.8;
const MAX_SCALE = 1.2;

function readTheme(): Theme {
  const stored = localStorage.getItem(STORAGE_KEYS.theme);
  if (isTheme(stored)) {
    return stored;
  }
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

function readMotion(): Motion {
  const stored = localStorage.getItem(STORAGE_KEYS.motion);
  if (stored === 'on' || stored === 'off') {
    return stored;
  }
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'off' : 'on';
}

function readScale(): number {
  const stored = Number(localStorage.getItem(STORAGE_KEYS.scale));
  if (Number.isFinite(stored) && stored >= MIN_SCALE && stored <= MAX_SCALE) {
    return stored;
  }
  return 1;
}

function clampScale(value: number): number {
  return Math.min(MAX_SCALE, Math.max(MIN_SCALE, Math.round(value * 100) / 100));
}

export function SettingsProvider({ children }: { children: ReactNode }) {
  const [theme, setThemeState] = useState<Theme>(readTheme);
  const [motion, setMotionState] = useState<Motion>(readMotion);
  const [scale, setScaleState] = useState<number>(readScale);
  const [settingsOpen, setSettingsOpen] = useState(false);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEYS.theme, theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.dataset.motion = motion;
    localStorage.setItem(STORAGE_KEYS.motion, motion);
  }, [motion]);

  useEffect(() => {
    document.documentElement.style.setProperty('--ui-scale', String(scale));
    localStorage.setItem(STORAGE_KEYS.scale, String(scale));
  }, [scale]);

  const setTheme = useCallback((next: Theme) => setThemeState(next), []);
  const setMotion = useCallback((next: Motion) => setMotionState(next), []);
  const setScale = useCallback((next: number) => setScaleState(clampScale(next)), []);
  const openSettings = useCallback(() => setSettingsOpen(true), []);
  const closeSettings = useCallback(() => setSettingsOpen(false), []);

  const value = useMemo(
    () => ({
      theme,
      motion,
      scale,
      settingsOpen,
      setTheme,
      setMotion,
      setScale,
      openSettings,
      closeSettings,
    }),
    [theme, motion, scale, settingsOpen, setTheme, setMotion, setScale, openSettings, closeSettings],
  );

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}
