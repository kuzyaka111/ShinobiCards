import { db } from '@/lib/db';
import { generateCode } from '@/lib/codes';
import type { Chronicle, ChronicleMember, ChronicleRole } from './types';

const CHRONICLE_FIELDS =
  'id, name, gm_id, join_code, join_code_updated_at, created_at, updated_at, deleted_at';

export interface ChronicleSummary extends Chronicle {
  role: ChronicleRole;
  is_gm: boolean;
}

export async function listChronicles(): Promise<ChronicleSummary[]> {
  const client = db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    return [];
  }

  const [chroniclesResult, membersResult] = await Promise.all([
    client
      .from('chronicles')
      .select('id, name, gm_id, join_code, created_at, updated_at, deleted_at')
      .is('deleted_at', null)
      .order('updated_at', { ascending: false }),
    client.from('chronicle_members').select('chronicle_id, role').eq('user_id', user.id),
  ]);

  if (chroniclesResult.error) {
    throw chroniclesResult.error;
  }
  if (membersResult.error) {
    throw membersResult.error;
  }

  const roleByChronicle = new Map<string, ChronicleRole>();
  for (const member of (membersResult.data ?? []) as Pick<ChronicleMember, 'chronicle_id' | 'role'>[]) {
    roleByChronicle.set(member.chronicle_id, member.role);
  }

  return ((chroniclesResult.data ?? []) as Chronicle[]).map((chronicle) => {
    const isGm = chronicle.gm_id === user.id;
    return {
      ...chronicle,
      is_gm: isGm,
      role: isGm ? 'gm' : (roleByChronicle.get(chronicle.id) ?? 'player'),
    };
  });
}

async function insertWithUniqueCode(
  build: (codes: { joinCode: string; gmCode: string }) => Record<string, unknown>,
): Promise<Chronicle> {
  const client = db();
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const codes = { joinCode: generateCode(), gmCode: generateCode() };
    const { data, error } = await client
      .from('chronicles')
      .insert(build(codes))
      .select(CHRONICLE_FIELDS)
      .single();
    if (!error) {
      return data as Chronicle;
    }
    if (error.code !== '23505') {
      throw error;
    }
  }
  throw new Error('Не удалось сгенерировать уникальный код Хроники');
}

export async function createChronicle(name: string): Promise<Chronicle> {
  const client = db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    throw new Error('Требуется вход');
  }

  const chronicle = await insertWithUniqueCode(({ joinCode, gmCode }) => ({
    name,
    gm_id: user.id,
    join_code: joinCode,
    gm_code: gmCode,
  }));


  const { error } = await client
    .from('chronicle_members')
    .insert({ chronicle_id: chronicle.id, user_id: user.id, role: 'gm' });
  if (error) {
    throw error;
  }

  return chronicle;
}

export interface JoinResult {
  chronicle_id: string;
  name: string;
  role: ChronicleRole;
}

export async function joinChronicle(code: string): Promise<JoinResult> {
  const { data, error } = await db().rpc('join_chronicle', { p_code: code.trim().toUpperCase() });
  if (error) {
    throw error;
  }
  return data as JoinResult;
}

export async function getChronicle(id: string): Promise<Chronicle> {
  const { data, error } = await db()
    .from('chronicles')
    .select(CHRONICLE_FIELDS)
    .eq('id', id)
    .single();
  if (error) {
    throw error;
  }
  return data as Chronicle;
}

export async function leaveChronicle(id: string): Promise<void> {
  const { error } = await db().rpc('leave_chronicle', { p_chronicle_id: id });
  if (error) {
    throw error;
  }
}

export interface ChronicleMemberSummary {
  user_id: string;
  role: ChronicleRole;
  display_name: string;
}

export async function listChronicleMembers(chronicleId: string): Promise<ChronicleMemberSummary[]> {
  const { data, error } = await db()
    .from('chronicle_members')
    .select('user_id, role, profiles(display_name)')
    .eq('chronicle_id', chronicleId);
  if (error) {
    throw error;
  }

  return (data ?? []).map((row) => {
    const profile = row.profiles as { display_name?: string } | { display_name?: string }[] | null;
    const displayName = Array.isArray(profile)
      ? (profile[0]?.display_name ?? 'Игрок')
      : (profile?.display_name ?? 'Игрок');
    return {
      user_id: row.user_id as string,
      role: row.role as ChronicleRole,
      display_name: displayName,
    };
  });
}

export interface ChronicleSettings {
  join_code: string;
  gm_code: string;
  discord_webhook_url: string | null;
}

export async function getChronicleSettings(chronicleId: string): Promise<ChronicleSettings> {
  const { data, error } = await db().rpc('get_chronicle_settings', { p_chronicle_id: chronicleId });
  if (error) {
    throw error;
  }
  return data as ChronicleSettings;
}

export async function regenerateJoinCode(chronicleId: string): Promise<{ join_code: string }> {
  const { data, error } = await db().rpc('regenerate_join_code', { p_chronicle_id: chronicleId });
  if (error) {
    throw error;
  }
  return data as { join_code: string };
}
