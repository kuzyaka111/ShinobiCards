import type { Session } from '@supabase/supabase-js';
import { env } from './env';

/**
 * Reads the session supabase-js persists in local storage without awaiting the
 * client. `auth.getSession()` is async and, when the access token has expired,
 * performs a network refresh first. Rendering the shell from this snapshot lets
 * the app paint immediately while that refresh finishes in the background.
 */
export function readStoredSession(): Session | null {
  if (!env) {
    return null;
  }

  let key: string;
  try {
    const ref = new URL(env.VITE_SUPABASE_URL).hostname.split('.')[0];
    key = `sb-${ref}-auth-token`;
  } catch {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) {
      return null;
    }
    const value = JSON.parse(raw) as Partial<Session> | null;
    if (!value?.access_token || !value.user) {
      return null;
    }
    return value as Session;
  } catch {
    return null;
  }
}
