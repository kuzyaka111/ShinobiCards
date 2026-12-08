const RELOAD_KEY = 'shinobicards.build-reload-at';
const RELOAD_COOLDOWN_MS = 30_000;
const CHECK_THROTTLE_MS = 60_000;

let lastCheck = 0;

function currentBuildId(): string | null {
  const meta = document.querySelector('meta[name="sc-build"]');
  return meta?.getAttribute('content') ?? null;
}

function reloadToLatest(): void {
  try {
    const last = Number(window.sessionStorage.getItem(RELOAD_KEY) ?? 0);
    if (Number.isFinite(last) && Date.now() - last < RELOAD_COOLDOWN_MS) {
      return;
    }
    window.sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch {
    // sessionStorage may be blocked; one reload is still safe without it.
  }

  // A query parameter gives the document a fresh cache key, so the browser
  // bypasses the ten minute HTML cache that GitHub Pages serves.
  const url = new URL(window.location.href);
  url.searchParams.set('_v', String(Date.now()));
  window.location.replace(url.toString());
}

function stripReloadParam(): void {
  const url = new URL(window.location.href);
  if (!url.searchParams.has('_v')) {
    return;
  }
  url.searchParams.delete('_v');
  window.history.replaceState(null, '', `${url.pathname}${url.search}${url.hash}`);
}

async function checkForNewBuild(): Promise<void> {
  const current = currentBuildId();
  if (!current) {
    return;
  }

  try {
    // BASE_URL matters: on a deep link such as /chronicles/123 a bare
    // "version.json" would resolve inside that route instead of the app root.
    const response = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, {
      cache: 'no-store',
    });
    if (!response.ok) {
      return;
    }
    const payload = (await response.json()) as { build?: string };
    if (payload.build && payload.build !== current) {
      reloadToLatest();
    }
  } catch {
    // Offline or a flaky network: keep the current build running.
  }
}

/**
 * Recovers tabs that outlive a deploy. Lazy chunks get new hashes on every
 * build, so an old tab that loads one (the character sheet, for example) would
 * otherwise fail with "Персонаж недоступен" until the user reloads by hand.
 */
export function installStaleBuildGuard(): void {
  stripReloadParam();

  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    reloadToLatest();
  });

  const scheduleCheck = () => {
    if (Date.now() - lastCheck < CHECK_THROTTLE_MS) {
      return;
    }
    lastCheck = Date.now();
    void checkForNewBuild();
  };

  if (document.readyState === 'complete') {
    window.setTimeout(scheduleCheck, 0);
  } else {
    window.addEventListener('load', scheduleCheck, { once: true });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      scheduleCheck();
    }
  });
}
