import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { readStoredSession } from '@/lib/storedSession';
import { AuthContext, type Profile } from './auth-context';
import { clearRecovery, getRecoveryPhase, subscribeRecovery } from './recovery';

export function AuthProvider({ children }: { children: ReactNode }) {
  const recovery = useSyncExternalStore(subscribeRecovery, getRecoveryPhase, getRecoveryPhase);
  const [session, setSession] = useState<Session | null>(() => readStoredSession());
  const [profile, setProfile] = useState<Profile | null>(null);
  // Only block the router when there is no stored session to render from.
  const [loading, setLoading] = useState(() => Boolean(supabase) && readStoredSession() === null);
  const profileRequestedFor = useRef<string | null>(null);
  const bootSession = useRef<Session | null>(session);

  const loadProfile = useCallback(async (userId: string, force = false) => {
    if (!supabase) {
      return;
    }
    if (!force && profileRequestedFor.current === userId) {
      return;
    }
    profileRequestedFor.current = userId;
    const { data, error } = await supabase
      .from('profiles')
      .select('id, display_name, created_at, updated_at')
      .eq('id', userId)
      .maybeSingle();
    if (error) {
      setProfile(null);
      return;
    }
    setProfile((data as Profile | null) ?? null);
  }, []);

  useEffect(() => {
    if (!supabase) {
      return;
    }

    let active = true;

    // Start the profile request from the stored snapshot so the sidebar can
    // show the nickname without waiting for getSession() to resolve.
    if (bootSession.current?.user.id) {
      void loadProfile(bootSession.current.user.id);
    }

    supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!active) {
          return;
        }
        setSession(data.session);
        // Do not keep the whole app behind the profile request: the session is
        // enough to render the shell, the name arrives a moment later.
        setLoading(false);
        if (data.session?.user.id) {
          void loadProfile(data.session.user.id);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
        }
      });

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!active) {
        return;
      }
      setSession(nextSession);
      if (nextSession?.user.id) {
        void loadProfile(nextSession.user.id);
      } else {
        profileRequestedFor.current = null;
        setProfile(null);
      }
    });

    return () => {
      active = false;
      subscription.subscription.unsubscribe();
    };
  }, [loadProfile]);

  const signIn = useCallback(async (email: string, password: string) => {
    if (!supabase) {
      throw new Error('Supabase не настроен');
    }
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) {
      throw error;
    }
    clearRecovery();
  }, []);

  const signUp = useCallback(async (email: string, password: string, displayName: string) => {
    if (!supabase) {
      throw new Error('Supabase не настроен');
    }
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { display_name: displayName } },
    });
    if (error) {
      throw error;
    }
    return { needsEmailConfirmation: !data.session };
  }, []);

  const signOut = useCallback(async () => {
    if (!supabase) {
      return;
    }
    const { error } = await supabase.auth.signOut();
    if (error) {
      throw error;
    }
    profileRequestedFor.current = null;
    setProfile(null);
  }, []);

  const requestPasswordReset = useCallback(async (email: string) => {
    if (!supabase) throw new Error('Supabase не настроен');
    const redirectTo = new URL(import.meta.env.BASE_URL, window.location.origin).href;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    if (error) throw error;
  }, []);

  const completePasswordReset = useCallback(async (password: string) => {
    if (!supabase || getRecoveryPhase() !== 'pending') throw new Error('Ссылка восстановления недействительна.');
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw error;
    clearRecovery();
  }, []);

  const cancelPasswordReset = useCallback(async () => {
    if (session) await signOut();
    clearRecovery();
  }, [session, signOut]);

  const refreshProfile = useCallback(async () => {
    if (session?.user.id) {
      await loadProfile(session.user.id, true);
    }
  }, [session, loadProfile]);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      loading: Boolean(supabase) && loading,
      configured: Boolean(supabase),
      recovery,
      requestPasswordReset,
      completePasswordReset,
      cancelPasswordReset,
      signIn,
      signUp,
      signOut,
      refreshProfile,
    }),
    [session, profile, loading, recovery, requestPasswordReset, completePasswordReset, cancelPasswordReset, signIn, signUp, signOut, refreshProfile],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
