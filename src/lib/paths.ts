/**
 * Build a client-side path that respects the Vite `base` (GitHub Pages subpath).
 */
export function appPath(path: string): string {
  const base = import.meta.env.BASE_URL || '/';
  const prefix = base.endsWith('/') ? base.slice(0, -1) : base;
  const suffix = path.startsWith('/') ? path : `/${path}`;
  return `${prefix}${suffix}` || '/';
}

export function openCharacterInNewTab(characterId: string): void {
  window.open(appPath(`/characters/${characterId}`), '_blank', 'noopener,noreferrer');
}
