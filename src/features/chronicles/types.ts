export type ChronicleRole = 'gm' | 'player';

export interface Chronicle {
  id: string;
  name: string;
  gm_id: string;
  join_code: string;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export interface ChronicleMember {
  chronicle_id: string;
  user_id: string;
  role: ChronicleRole;
  joined_at: string;
}

export type CharacterScope = 'archive' | 'chronicle';

export interface Character {
  id: string;
  code: string;
  name: string;
  created_by: string;
  owner_id: string;
  scope: CharacterScope;
  chronicle_id: string | null;
  archive_character_id: string | null;
  is_npc: boolean;
  abandoned_at: string | null;
  is_secret: boolean;
  clan: string | null;
  status: string | null;
  art_path: string | null;
  ryo: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
}

export type CharacterStatus = 'player' | 'abandoned' | 'npc';

export function characterStatus(character: Character): CharacterStatus {
  if (character.is_npc) {
    return 'npc';
  }
  if (character.abandoned_at) {
    return 'abandoned';
  }
  return 'player';
}

export interface ArchiveEntry {
  type: 'technique' | 'character' | 'trait';
  id: string;
  name: string;
  owner_id: string;
  source_name?: string | null;
  is_secret: boolean;
  updated_at: string;
  deleted_at: string | null;
}
