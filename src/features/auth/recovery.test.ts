import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Session } from '@supabase/supabase-js';

const session = (id: string, token: string) => ({ user: { id }, access_token: token }) as Session;
const key = 'shinobicards:password-recovery';
beforeEach(() => { vi.resetModules(); localStorage.clear(); window.history.replaceState({}, '', '/'); });
afterEach(() => { window.history.replaceState({}, '', '/'); });

describe('password recovery state', () => {
  it('initially permits a normal session', async () => {
    const r = await import('./recovery');
    r.observeRecovery('INITIAL_SESSION', session('u', 'normal'));
    expect(r.getRecoveryPhase()).toBe('none');
  });
  it('handles a recovery callback before the router and preserves it on reload', async () => {
    window.history.replaceState({}, '', '/#access_token=recovered&type=recovery');
    const r = await import('./recovery');
    expect(r.getRecoveryPhase()).toBe('checking');
    r.observeRecovery('INITIAL_SESSION', session('u', 'recovered'));
    expect(r.getRecoveryPhase()).toBe('pending');
    r.observeRecovery('TOKEN_REFRESHED', session('u', 'renewed'));
    expect(r.getRecoveryPhase()).toBe('pending');
    expect(localStorage.getItem(key)).toBe('u');
    window.history.replaceState({}, '', '/reset-password');
    vi.resetModules();
    const afterReload = await import('./recovery');
    afterReload.observeRecovery('INITIAL_SESSION', session('u', 'renewed'));
    expect(afterReload.getRecoveryPhase()).toBe('pending');
    afterReload.clearRecovery();
    expect(afterReload.getRecoveryPhase()).toBe('none');
    expect(localStorage.getItem(key)).toBeNull();
  });
  it('rejects a stale link even when another session already exists', async () => {
    window.history.replaceState({}, '', '/#access_token=invalid&type=recovery');
    const r = await import('./recovery');
    r.observeRecovery('INITIAL_SESSION', session('other', 'existing'));
    expect(r.getRecoveryPhase()).toBe('invalid');
    expect(localStorage.getItem(key)).toBeNull();
  });
  it('accepts explicit PASSWORD_RECOVERY and clears on logout', async () => {
    const r = await import('./recovery');
    r.observeRecovery('PASSWORD_RECOVERY', session('u', 'recovered'));
    expect(r.getRecoveryPhase()).toBe('pending');
    r.observeRecovery('SIGNED_OUT', null);
    expect(r.getRecoveryPhase()).toBe('none');
  });
  it('recognizes expired recovery links', async () => {
    window.history.replaceState({}, '', '/#error_code=otp_expired');
    const r = await import('./recovery');
    expect(r.getRecoveryPhase()).toBe('invalid');
  });
});
