import type { AuthChangeEvent, Session } from '@supabase/supabase-js';

export type RecoveryPhase = 'none' | 'checking' | 'pending' | 'invalid';

const storageKey = 'shinobicards:password-recovery';
const listeners = new Set<() => void>();
const hash = new URLSearchParams(window.location.hash.slice(1));
const query = new URLSearchParams(window.location.search);
// Capture the callback before supabase-js removes the fragment from the URL.
let callbackToken = hash.get('type') === 'recovery' ? hash.get('access_token') : null;
let pendingUser: string | null = null;
try { pendingUser = localStorage.getItem(storageKey); } catch { /* storage unavailable */ }
let phase: RecoveryPhase = callbackToken || hash.get('type') === 'recovery' || query.get('type') === 'recovery'
  ? 'checking'
  : hash.get('error_code') === 'otp_expired' || query.get('error_code') === 'otp_expired'
    ? 'invalid' : pendingUser ? 'pending' : 'none';

function setPhase(next: RecoveryPhase, userId: string | null = null) {
  pendingUser = next === 'pending' ? userId : null;
  try {
    if (pendingUser) localStorage.setItem(storageKey, pendingUser);
    else localStorage.removeItem(storageKey);
  } catch { /* memory state still works */ }
  if (phase === next) return;
  phase = next;
  listeners.forEach((listener) => listener());
}

export function getRecoveryPhase() { return phase; }
export function subscribeRecovery(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
export function clearRecovery() {
  callbackToken = null;
  setPhase('none');
}

export function observeRecovery(event: AuthChangeEvent, session: Session | null) {
  if (event === 'PASSWORD_RECOVERY' && session?.user.id) {
    callbackToken = null;
    setPhase('pending', session.user.id);
  } else if (event === 'SIGNED_OUT') {
    clearRecovery();
  } else if (event === 'INITIAL_SESSION') {
    if (phase === 'checking') {
      // Do not mistake a pre-existing session for a successfully redeemed link.
      if (callbackToken && session?.access_token === callbackToken) {
        setPhase('pending', session.user.id);
      } else {
        setPhase('invalid');
      }
      callbackToken = null;
    } else if (phase === 'pending' && session?.user.id !== pendingUser) {
      setPhase('invalid');
    }
  } else if (phase === 'pending' && session && session.user.id !== pendingUser) {
    clearRecovery();
  }
}

// A recovery session shares Supabase's browser storage with other tabs. Keep
// the UI gate synchronized; this is a UX guard, not a server authorization rule.
window.addEventListener('storage', (event) => {
  if (event.key !== storageKey) return;
  pendingUser = event.newValue;
  const next = pendingUser ? 'pending' : 'none';
  if (phase !== next) {
    phase = next;
    listeners.forEach((listener) => listener());
  }
});
