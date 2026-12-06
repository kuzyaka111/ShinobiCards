import { db } from '@/lib/db';
import { generateCode } from '@/lib/codes';
import type { ArchiveEntry } from '@/features/chronicles/types';
import type {
  SkillKey,
  TechniqueDifficulty,
  TechniqueRank,
} from '@/features/characters/bundle';

export interface ArchiveFilters {
  tab: 'active' | 'trash';
  search: string;
  types: ArchiveEntry['type'][];
}

export type ArchiveEntryType = ArchiveEntry['type'];

export interface TechniqueLevelRecord {
  id: string;
  technique_id: string;
  level: number;
  xp_required: number;
  ap_cost: number;
  chakra_cost: number;
  damage: number;
  effects: Record<string, unknown>;
}

export interface TechniqueRecord {
  id: string;
  owner_id: string;
  name: string;
  rank: TechniqueRank;
  difficulty: TechniqueDifficulty;
  elements: string[];
  skill_keys: SkillKey[];
  description: string | null;
  is_secret: boolean;
  copied_from: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export type TraitKind =
  | 'positive_feature'
  | 'negative_feature'
  | 'special'
  | 'advantage'
  | 'disadvantage';

export interface TraitRecord {
  id: string;
  owner_id: string;
  name: string;
  kind: TraitKind;
  cost: number;
  description: string | null;
  effects: Record<string, unknown>;
  is_secret: boolean;
  copied_from: string | null;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ArchiveCharacterRecord {
  id: string;
  code: string;
  name: string;
  owner_id: string;
  clan: string | null;
  status: string | null;
  ryo: number;
  is_secret: boolean;
  deleted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface TechniqueExportData {
  name: string;
  rank: TechniqueRank;
  difficulty: TechniqueDifficulty;
  elements: string[];
  skill_keys: SkillKey[];
  description: string | null;
  levels: {
    level: number;
    xp_required: number;
    ap_cost: number;
    chakra_cost: number;
    damage: number;
    effects: Record<string, unknown>;
  }[];
}

export interface TraitExportData {
  name: string;
  kind: TraitKind;
  cost: number;
  description: string | null;
  effects: Record<string, unknown>;
}

export interface CharacterExportData {
  name: string;
  clan: string | null;
  status: string | null;
  ryo: number;
}

export interface ArchiveExport<T> {
  schema_version: 1;
  type: ArchiveEntryType;
  exported_at: string;
  data: T;
}

export async function listArchiveEntries(filters: ArchiveFilters): Promise<ArchiveEntry[]> {
  let query = db()
    .from('archive_entries_with_source')
    .select('type, id, name, owner_id, source_name, is_secret, updated_at, deleted_at');

  if (filters.tab === 'trash') {
    query = query.not('deleted_at', 'is', null);
  } else {
    query = query.is('deleted_at', null);
  }

  if (filters.types.length > 0) {
    query = query.in('type', filters.types);
  }

  if (filters.search.trim()) {
    query = query.ilike('name', `%${filters.search.trim()}%`);
  }

  const { data, error } = await query.order('updated_at', { ascending: false });
  if (error) {
    throw error;
  }
  return (data ?? []) as ArchiveEntry[];
}

function archiveTable(type: ArchiveEntryType): 'techniques' | 'traits' | 'characters' {
  if (type === 'technique') {
    return 'techniques';
  }
  if (type === 'trait') {
    return 'traits';
  }
  return 'characters';
}

async function currentUserId(): Promise<string> {
  const {
    data: { user },
  } = await db().auth.getUser();
  if (!user) {
    throw new Error('Требуется вход');
  }
  return user.id;
}

export interface CreateTechniqueInput {
  name: string;
  rank: TechniqueRank;
  difficulty: TechniqueDifficulty;
  elements: string[];
  skill_keys: SkillKey[];
  description?: string;
  is_secret?: boolean;
  level: {
    ap_cost: number;
    chakra_cost: number;
    damage: number;
    xp_required: number;
  };
}

export async function createTechnique(input: CreateTechniqueInput): Promise<TechniqueRecord> {
  const ownerId = await currentUserId();
  const { data, error } = await db()
    .from('techniques')
    .insert({
      owner_id: ownerId,
      name: input.name,
      rank: input.rank,
      difficulty: input.difficulty,
      elements: input.elements,
      skill_keys: input.skill_keys,
      description: input.description ?? null,
      is_secret: input.is_secret ?? false,
    })
    .select('*')
    .single();
  if (error) {
    throw error;
  }

  const { error: levelError } = await db().from('technique_levels').insert({
    technique_id: data.id,
    level: 1,
    xp_required: input.level.xp_required,
    ap_cost: input.level.ap_cost,
    chakra_cost: input.level.chakra_cost,
    damage: input.level.damage,
    effects: {},
  });
  if (levelError) {
    throw levelError;
  }

  return data as TechniqueRecord;
}

export async function updateTechniqueEntry(
  id: string,
  patch: Partial<Omit<TechniqueRecord, 'id' | 'owner_id' | 'created_at' | 'updated_at'>>,
): Promise<TechniqueRecord> {
  const { data, error } = await db()
    .from('techniques')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as TechniqueRecord;
}

export interface CreateTraitInput {
  name: string;
  kind: TraitKind;
  cost: number;
  description?: string;
  is_secret?: boolean;
}

export async function createTrait(input: CreateTraitInput): Promise<TraitRecord> {
  const ownerId = await currentUserId();
  const { data, error } = await db()
    .from('traits')
    .insert({
      owner_id: ownerId,
      name: input.name,
      kind: input.kind,
      cost: input.cost,
      description: input.description ?? null,
      is_secret: input.is_secret ?? false,
    })
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as TraitRecord;
}

export async function updateTraitEntry(
  id: string,
  patch: Partial<Omit<TraitRecord, 'id' | 'owner_id' | 'created_at' | 'updated_at'>>,
): Promise<TraitRecord> {
  const { data, error } = await db()
    .from('traits')
    .update(patch)
    .eq('id', id)
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as TraitRecord;
}

export interface CreateArchiveCharacterInput {
  name: string;
  clan?: string;
  status?: string;
  ryo?: number;
  is_secret?: boolean;
}

export async function createArchiveCharacter(
  input: CreateArchiveCharacterInput,
): Promise<ArchiveCharacterRecord> {
  const ownerId = await currentUserId();
  const { data, error } = await db()
    .from('characters')
    .insert({
      code: generateCode(),
      created_by: ownerId,
      owner_id: ownerId,
      scope: 'archive',
      name: input.name,
      clan: input.clan || null,
      status: input.status || null,
      ryo: input.ryo ?? 0,
      is_secret: input.is_secret ?? false,
    })
    .select('*')
    .single();
  if (error) {
    throw error;
  }
  return data as ArchiveCharacterRecord;
}

export async function getTechniqueWithLevels(
  id: string,
): Promise<{ technique: TechniqueRecord; levels: TechniqueLevelRecord[] }> {
  const client = db();
  const [techniqueResult, levelsResult] = await Promise.all([
    client.from('techniques').select('*').eq('id', id).single(),
    client.from('technique_levels').select('*').eq('technique_id', id).order('level'),
  ]);
  if (techniqueResult.error) {
    throw techniqueResult.error;
  }
  if (levelsResult.error) {
    throw levelsResult.error;
  }
  return {
    technique: techniqueResult.data as TechniqueRecord,
    levels: (levelsResult.data ?? []) as TechniqueLevelRecord[],
  };
}

export async function getTrait(id: string): Promise<TraitRecord> {
  const { data, error } = await db().from('traits').select('*').eq('id', id).single();
  if (error) {
    throw error;
  }
  return data as TraitRecord;
}

export async function getArchiveCharacter(id: string): Promise<ArchiveCharacterRecord> {
  const { data, error } = await db().from('characters').select('*').eq('id', id).single();
  if (error) {
    throw error;
  }
  return data as ArchiveCharacterRecord;
}

export async function softDeleteArchiveEntry(type: ArchiveEntryType, id: string): Promise<void> {
  const { error } = await db()
    .from(archiveTable(type))
    .update({ deleted_at: new Date().toISOString() })
    .eq('id', id);
  if (error) {
    throw error;
  }
}

export async function restoreArchiveEntry(type: ArchiveEntryType, id: string): Promise<void> {
  const { error } = await db().from(archiveTable(type)).update({ deleted_at: null }).eq('id', id);
  if (error) {
    throw error;
  }
}

export async function purgeArchiveEntry(type: ArchiveEntryType, id: string): Promise<void> {
  const { error } = await db().from(archiveTable(type)).delete().eq('id', id);
  if (error) {
    throw error;
  }
}

export async function duplicateArchiveEntry(
  type: ArchiveEntryType,
  id: string,
): Promise<{ id: string }> {
  const { data, error } = await db().rpc('duplicate_archive_entry', {
    p_type: type,
    p_id: id,
  });
  if (error) {
    throw error;
  }
  return data as { id: string };
}

export async function importArchiveEntry(
  type: ArchiveEntryType,
  payload: unknown,
): Promise<{ id: string }> {
  const { data, error } = await db().rpc('import_archive_entry', {
    p_type: type,
    p_payload: payload,
  });
  if (error) {
    throw error;
  }
  return data as { id: string };
}

export async function exportArchiveEntry(
  type: ArchiveEntryType,
  id: string,
): Promise<ArchiveExport<TechniqueExportData | TraitExportData | CharacterExportData>> {
  const exported_at = new Date().toISOString();

  if (type === 'technique') {
    const { technique, levels } = await getTechniqueWithLevels(id);
    return {
      schema_version: 1,
      type,
      exported_at,
      data: {
        name: technique.name,
        rank: technique.rank,
        difficulty: technique.difficulty,
        elements: technique.elements,
        skill_keys: technique.skill_keys,
        description: technique.description,
        levels: levels.map((level) => ({
          level: level.level,
          xp_required: level.xp_required,
          ap_cost: level.ap_cost,
          chakra_cost: level.chakra_cost,
          damage: level.damage,
          effects: level.effects,
        })),
      },
    };
  }

  if (type === 'trait') {
    const trait = await getTrait(id);
    return {
      schema_version: 1,
      type,
      exported_at,
      data: {
        name: trait.name,
        kind: trait.kind,
        cost: trait.cost,
        description: trait.description,
        effects: trait.effects,
      },
    };
  }

  const character = await getArchiveCharacter(id);
  return {
    schema_version: 1,
    type,
    exported_at,
    data: {
      name: character.name,
      clan: character.clan,
      status: character.status,
      ryo: character.ryo,
    },
  };
}

export function downloadArchiveExport(
  entry: ArchiveEntry,
  payload: ArchiveExport<unknown>,
): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = entry.name.replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 60) || entry.type;
  link.href = url;
  link.download = `${safeName}.${entry.type}.json`;
  link.click();
  URL.revokeObjectURL(url);
}
