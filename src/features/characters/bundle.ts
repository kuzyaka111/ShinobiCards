import type { Character } from '@/features/chronicles/types';

export type SkillKey =
  | 'ninjutsu'
  | 'genjutsu'
  | 'fuinjutsu'
  | 'taijutsu'
  | 'kenjutsu'
  | 'shurikenjutsu'
  | 'iryo_ninjutsu'
  | 'senjutsu'
  | 'chakra_control';

export type TechniqueRank = 'E' | 'D' | 'C' | 'B' | 'A' | 'S';
export type TechniqueDifficulty =
  | 'elementary'
  | 'easy'
  | 'normal'
  | 'hard'
  | 'extreme'
  | 'impossible';

export type ItemType = 'weapon' | 'armor' | 'consumable' | 'tool' | 'material' | 'other';
export type ContainerKind = 'belt_pouch' | 'backpack' | 'other';

export interface CharacterStats {
  character_id: string;
  body: number;
  body_xp: number;
  intellect: number;
  intellect_xp: number;
  perception: number;
  perception_xp: number;
  luck: number;
  luck_xp: number;
  health_current: number;
  health_max: number;
  chakra_current: number;
  chakra_max: number;
  chakra_regen: number;
  yin_current: number;
  yin_max: number;
  yin_regen: number;
  yang_current: number;
  yang_max: number;
  yang_regen: number;
  nature_current: number;
  nature_max: number;
  nature_regen: number;
  ap_current: number;
  ap_max: number;
  reaction_current: number;
  reaction_max: number;
  luck_points_current: number;
  luck_points_max: number;
  version: number;
  updated_at: string;
}

export interface CharacterSkill {
  character_id: string;
  skill_key: SkillKey;
  mod: number;
  rank: number;
  xp: number;
}

export interface CharacterTechnique {
  id: string;
  character_id: string;
  source_technique_id: string | null;
  name: string;
  rank: TechniqueRank;
  difficulty: TechniqueDifficulty;
  elements: string[];
  skill_keys: SkillKey[];
  level: number;
  xp: number;
  ap_cost: number;
  chakra_cost: number;
  description: string | null;
  effects: Record<string, unknown>;
  sort_order: number;
}

export interface CharacterTrait {
  id: string;
  character_id: string;
  source_trait_id: string | null;
  category: string;
  name: string;
  description: string | null;
  effects: Record<string, unknown>;
}

export interface CharacterContainer {
  id: string;
  character_id: string;
  name: string;
  kind: ContainerKind;
  capacity: number | null;
  sort_order: number;
}

export interface CharacterItem {
  id: string;
  character_id: string;
  container_id: string | null;
  name: string;
  item_type: ItemType;
  description: string | null;
  quantity: number;
  weight: number;
  equipped: boolean;
  modifiers: Record<string, unknown>;
  sort_order: number;
}

export interface CharacterStatus {
  id: string;
  character_id: string;
  name: string;
  kind: string;
  description: string | null;
  created_by: string | null;
  created_at: string;
}

export interface CharacterPermissions {
  can_edit: boolean;
  is_gm: boolean;
}

export interface CharacterBundle {
  character: Character;
  permissions: CharacterPermissions;
  stats: CharacterStats;
  skills: CharacterSkill[];
  techniques: CharacterTechnique[];
  traits: CharacterTrait[];
  containers: CharacterContainer[];
  items: CharacterItem[];
  statuses: CharacterStatus[];
}

export interface CharacterLogEntry {
  id: string;
  character_id: string;
  actor_id: string | null;
  kind: string;
  message: string;
  metadata: Record<string, unknown>;
  created_at: string;
}

export const SKILL_LABELS: Record<SkillKey, string> = {
  ninjutsu: 'Ниндзюцу',
  genjutsu: 'Гендзюцу',
  fuinjutsu: 'Фуиндзюцу',
  taijutsu: 'Тайдзюцу',
  kenjutsu: 'Кендзюцу',
  shurikenjutsu: 'Сюрикендзюцу',
  iryo_ninjutsu: 'Ирьо-ниндзюцу',
  senjutsu: 'Сэндзюцу',
  chakra_control: 'Контроль чакры',
};

export const TECHNIQUE_DIFFICULTY_LABELS: Record<TechniqueDifficulty, string> = {
  elementary: 'Элементарная',
  easy: 'Лёгкая',
  normal: 'Обычная',
  hard: 'Сложная',
  extreme: 'Экстремальная',
  impossible: 'Невозможная',
};

export const ITEM_TYPE_LABELS: Record<ItemType, string> = {
  weapon: 'Оружие',
  armor: 'Броня',
  consumable: 'Расходник',
  tool: 'Инструмент',
  material: 'Материал',
  other: 'Прочее',
};

export const CONTAINER_KIND_LABELS: Record<ContainerKind, string> = {
  belt_pouch: 'Поясная сумка',
  backpack: 'Рюкзак',
  other: 'Другое',
};

export const MODIFIER_LABELS: Record<string, string> = {
  protection: 'Защита',
  speed: 'Скорость',
  ap: 'ОД',
  damage: 'Урон',
};
