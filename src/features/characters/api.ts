import { db } from '@/lib/db';
import type { Character } from '@/features/chronicles/types';

const CHARACTER_FIELDS =
  'id, code, name, created_by, owner_id, scope, chronicle_id, archive_character_id, is_npc, abandoned_at, is_secret, art_path, created_at, updated_at, deleted_at';

export async function listChronicleCharacters(chronicleId: string): Promise<Character[]> {
  const { data, error } = await db()
    .from('characters')
    .select(CHARACTER_FIELDS)
    .eq('scope', 'chronicle')
    .eq('chronicle_id', chronicleId)
    .is('deleted_at', null)
    .order('name', { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as Character[];
}

export interface CreateCharacterInput {
  name: string;
  chronicleId?: string;
  isNpc?: boolean;
}

export async function createCharacter(input: CreateCharacterInput): Promise<Character> {
  const client = db();
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) {
    throw new Error('Требуется вход');
  }

  const scope = input.chronicleId ? 'chronicle' : 'archive';
  const { data, error } = await client
    .from('characters')
    .insert({
      name: input.name,
      code: generateCharacterCode(),
      created_by: user.id,
      owner_id: user.id,
      scope,
      chronicle_id: input.chronicleId ?? null,
      is_npc: input.isNpc ?? false,
      is_secret: false,
    })
    .select(CHARACTER_FIELDS)
    .single();
  if (error) {
    throw error;
  }
  return data as Character;
}

function generateCharacterCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let index = 0; index < 8; index += 1) {
    code += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return code;
}

export async function assignCharacter(characterId: string, userId: string): Promise<Character> {
  const { data, error } = await db().rpc('assign_character', {
    p_character_id: characterId,
    p_user_id: userId,
  });
  if (error) {
    throw error;
  }
  return data as Character;
}

export async function makeCharacterNpc(characterId: string): Promise<Character> {
  const { data, error } = await db().rpc('make_character_npc', { p_character_id: characterId });
  if (error) {
    throw error;
  }
  return data as Character;
}

export async function returnCharacterToPlayer(
  characterId: string,
  userId: string,
): Promise<Character> {
  const { data, error } = await db().rpc('return_character_to_player', {
    p_character_id: characterId,
    p_user_id: userId,
  });
  if (error) {
    throw error;
  }
  return data as Character;
}
