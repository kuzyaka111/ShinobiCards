import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { env } from './env';
import { readStoredSession } from './storedSession';
import { observeRecovery } from '@/features/auth/recovery';

export const supabase: SupabaseClient | null = env
  ? createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null;

// Register before mounting React so an early PASSWORD_RECOVERY is not lost.
supabase?.auth.onAuthStateChange(observeRecovery);

export function requireSupabase(): SupabaseClient {
  if (!supabase) {
    throw new Error('Supabase не настроен. Проверьте .env.local.');
  }
  return supabase;
}

/**
 * Returns the signed-in user id from the locally stored session.
 *
 * `auth.getUser()` always performs a network round-trip, which adds 150-300 ms
 * before every mutation. RLS still validates the JWT server-side, so reading
 * the session locally is enough for building queries.
 */
export async function currentUserId(): Promise<string> {
  // The stored snapshot is already on disk, so the common case costs no await
  // and never sits behind a token refresh. PostgREST refreshes on its own if
  // the token turns out to be expired.
  const stored = readStoredSession();
  if (stored?.user.id) {
    return stored.user.id;
  }

  const { data } = await requireSupabase().auth.getSession();
  const id = data.session?.user.id;
  if (!id) {
    throw new Error('Требуется вход');
  }
  return id;
}
