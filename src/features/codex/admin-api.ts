import { db } from '@/lib/db';

export interface CodexAdminStatus {
  is_admin: boolean;
  expires_at: string | null;
}

export interface CodexUnlockResult {
  ok: boolean;
  error?: 'WRONG_PASSWORD' | 'LOCKED_OUT';
  expires_at?: string;
  failed_count?: number;
  locked_until?: string | null;
}

export class CodexUnlockError extends Error {
  code: 'WRONG_PASSWORD' | 'LOCKED_OUT';
  lockedUntil: string | null;

  constructor(code: 'WRONG_PASSWORD' | 'LOCKED_OUT', lockedUntil: string | null = null) {
    super(code);
    this.name = 'CodexUnlockError';
    this.code = code;
    this.lockedUntil = lockedUntil;
  }
}

export async function getCodexAdminStatus(): Promise<CodexAdminStatus> {
  const { data, error } = await db().rpc('get_codex_admin_status');
  if (error) {
    throw error;
  }
  return data as CodexAdminStatus;
}

export async function unlockCodexAdmin(password: string): Promise<{ expires_at: string }> {
  const { data, error } = await db().rpc('unlock_codex_admin', { p_password: password });
  if (error) {
    throw error;
  }
  const result = data as CodexUnlockResult;
  if (!result.ok) {
    throw new CodexUnlockError(result.error ?? 'WRONG_PASSWORD', result.locked_until ?? null);
  }
  return { expires_at: result.expires_at as string };
}

export async function lockCodexAdmin(): Promise<void> {
  const { error } = await db().rpc('lock_codex_admin');
  if (error) {
    throw error;
  }
}

export async function changeCodexAdminPassword(oldPassword: string, newPassword: string): Promise<void> {
  const { error } = await db().rpc('change_codex_admin_password', {
    p_old: oldPassword,
    p_new: newPassword,
  });
  if (error) {
    throw error;
  }
}
