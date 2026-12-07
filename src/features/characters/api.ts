import { db } from '@/lib/db';
import type { Character } from '@/features/chronicles/types';
import type {
  CharacterBundle,
  CharacterContainer,
  CharacterItem,
  CharacterLogEntry,
  CharacterSkill,
  CharacterStats,
  CharacterStatus,
  CharacterTechnique,
  ContainerKind,
  ItemType,
  SkillKey,
  TechniqueDifficulty,
  TechniqueRank,
} from './bundle';

const CHARACTER_FIELDS =
  'id, code, name, created_by, owner_id, scope, chronicle_id, archive_character_id, is_npc, abandoned_at, is_secret, clan, status, art_path, ryo, created_at, updated_at, deleted_at';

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

export type ResourceField =
  | 'health_current'
  | 'chakra_current'
  | 'yin_current'
  | 'yang_current'
  | 'nature_current'
  | 'ap_current'
  | 'reaction_current'
  | 'luck_points_current';

export async function applyResourceDelta(
  characterId: string,
  field: ResourceField,
  delta: number,
): Promise<CharacterStats> {
  const { data, error } = await db().rpc('apply_resource_delta', {
    p_character_id: characterId,
    p_field: field,
    p_delta: delta,
  });
  if (error) {
    throw error;
  }
  return data as CharacterStats;
}

export async function getCharacterBundle(characterId: string): Promise<CharacterBundle> {
  const { data, error } = await db().rpc('get_character_bundle', { p_character_id: characterId });
  if (error) {
    throw error;
  }
  return data as CharacterBundle;
}

export type CharacterPatch = Partial<
  Pick<Character, 'name' | 'clan' | 'status' | 'ryo' | 'art_path'>
>;

export async function updateCharacter(characterId: string, patch: CharacterPatch): Promise<Character> {
  const { data, error } = await db()
    .from('characters')
    .update(patch)
    .eq('id', characterId)
    .select(CHARACTER_FIELDS)
    .single();
  if (error) {
    throw error;
  }
  return data as Character;
}

export type StatsPatch = Partial<
  Omit<CharacterStats, 'character_id' | 'version' | 'updated_at'>
>;

export async function updateStats(characterId: string, patch: StatsPatch): Promise<CharacterStats> {
  const { data, error } = await db()
    .from('character_stats')
    .update(patch)
    .eq('character_id', characterId)
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterStats;
}

export async function updateSkill(
  characterId: string,
  skillKey: SkillKey,
  patch: Partial<Pick<CharacterSkill, 'mod' | 'rank' | 'xp'>>,
): Promise<CharacterSkill> {
  const { data, error } = await db()
    .from('character_skills')
    .update(patch)
    .eq('character_id', characterId)
    .eq('skill_key', skillKey)
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterSkill;
}

export interface NewTechniqueInput {
  name: string;
  rank: TechniqueRank;
  difficulty: TechniqueDifficulty;
  ap_cost: number;
  chakra_cost: number;
  level: number;
  description: string;
  elements?: string[];
}

export async function addTechnique(
  characterId: string,
  input: NewTechniqueInput,
): Promise<CharacterTechnique> {
  const { data, error } = await db()
    .from('character_techniques')
    .insert({
      character_id: characterId,
      name: input.name,
      rank: input.rank,
      difficulty: input.difficulty,
      ap_cost: input.ap_cost,
      chakra_cost: input.chakra_cost,
      level: input.level,
      description: input.description,
      elements: input.elements ?? [],
    })
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterTechnique;
}

export async function updateTechnique(
  techniqueId: string,
  patch: Partial<Omit<CharacterTechnique, 'id' | 'character_id'>>,
): Promise<CharacterTechnique> {
  const { data, error } = await db()
    .from('character_techniques')
    .update(patch)
    .eq('id', techniqueId)
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterTechnique;
}

export async function deleteTechnique(techniqueId: string): Promise<void> {
  const { error } = await db().from('character_techniques').delete().eq('id', techniqueId);
  if (error) {
    throw error;
  }
}

export async function addStatus(
  characterId: string,
  input: { name: string; kind: string; description?: string },
): Promise<CharacterStatus> {
  const { data, error } = await db()
    .from('character_statuses')
    .insert({
      character_id: characterId,
      name: input.name,
      kind: input.kind,
      description: input.description ?? null,
    })
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterStatus;
}

export async function deleteStatus(statusId: string): Promise<void> {
  const { error } = await db().from('character_statuses').delete().eq('id', statusId);
  if (error) {
    throw error;
  }
}

export interface ContainerInput {
  name: string;
  kind: ContainerKind;
  capacity?: number | null;
  sort_order?: number;
}

export async function createContainer(
  characterId: string,
  input: ContainerInput,
): Promise<CharacterContainer> {
  const { data, error } = await db()
    .from('character_containers')
    .insert({
      character_id: characterId,
      name: input.name,
      kind: input.kind,
      capacity: input.capacity ?? null,
      sort_order: input.sort_order ?? 0,
    })
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterContainer;
}

export async function updateContainer(
  containerId: string,
  patch: Partial<ContainerInput>,
): Promise<CharacterContainer> {
  const { data, error } = await db()
    .from('character_containers')
    .update(patch)
    .eq('id', containerId)
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterContainer;
}

export async function deleteContainer(containerId: string): Promise<void> {
  const { error } = await db().from('character_containers').delete().eq('id', containerId);
  if (error) {
    throw error;
  }
}

export interface ItemInput {
  name: string;
  item_type: ItemType;
  container_id: string | null;
  description?: string | null;
  quantity: number;
  weight: number;
  equipped: boolean;
  modifiers: Record<string, unknown>;
  sort_order?: number;
}

export async function createItem(characterId: string, input: ItemInput): Promise<CharacterItem> {
  const { data, error } = await db()
    .from('character_items')
    .insert({
      character_id: characterId,
      name: input.name,
      item_type: input.item_type,
      container_id: input.container_id,
      description: input.description ?? null,
      quantity: input.quantity,
      weight: input.weight,
      equipped: input.equipped,
      modifiers: input.modifiers,
      sort_order: input.sort_order ?? 0,
    })
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterItem;
}

export async function updateItem(
  itemId: string,
  patch: Partial<ItemInput>,
): Promise<CharacterItem> {
  const { data, error } = await db()
    .from('character_items')
    .update(patch)
    .eq('id', itemId)
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as CharacterItem;
}

export async function deleteItem(itemId: string): Promise<void> {
  const { error } = await db().from('character_items').delete().eq('id', itemId);
  if (error) {
    throw error;
  }
}

export async function applyTechnique(techniqueId: string): Promise<{ stats: CharacterStats }> {
  const { data, error } = await db().rpc('apply_technique', {
    p_character_technique_id: techniqueId,
  });
  if (error) {
    throw error;
  }
  return data as { stats: CharacterStats };
}

export async function listCharacterLog(characterId: string, limit = 30): Promise<CharacterLogEntry[]> {
  const { data, error } = await db()
    .from('character_log_entries')
    .select('*')
    .eq('character_id', characterId)
    .order('created_at', { ascending: false })
    .limit(limit);
  if (error) {
    throw error;
  }
  return (data ?? []) as CharacterLogEntry[];
}

export async function updateArchiveFromCharacter(
  characterId: string,
): Promise<{ archive_character_id: string }> {
  const { data, error } = await db().rpc('update_archive_from_character', {
    p_character_id: characterId,
  });
  if (error) {
    throw error;
  }
  return data as { archive_character_id: string };
}

export async function createArchiveCopyFromCharacter(
  characterId: string,
): Promise<{ archive_character_id: string }> {
  const { data, error } = await db().rpc('create_archive_copy_from_character', {
    p_character_id: characterId,
  });
  if (error) {
    throw error;
  }
  return data as { archive_character_id: string };
}
