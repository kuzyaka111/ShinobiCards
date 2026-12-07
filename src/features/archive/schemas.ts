import { z } from 'zod';

z.config(z.locales.ru());

export const archiveEntryTypeSchema = z.enum(['technique', 'character', 'trait']);
export type ParsedArchiveType = z.infer<typeof archiveEntryTypeSchema>;

const skillKeySchema = z.enum([
  'ninjutsu',
  'genjutsu',
  'fuinjutsu',
  'taijutsu',
  'kenjutsu',
  'shurikenjutsu',
  'iryo_ninjutsu',
  'senjutsu',
  'chakra_control',
]);

const techniqueRankSchema = z.enum(['E', 'D', 'C', 'B', 'A', 'S']);

const techniqueDifficultySchema = z.enum([
  'elementary',
  'easy',
  'normal',
  'hard',
  'extreme',
  'impossible',
]);

const techniqueLevelSchema = z.object({
  level: z.number().int().min(1).default(1),
  xp_required: z.number().int().min(0).default(0),
  ap_cost: z.number().int().min(0).default(0),
  chakra_cost: z.number().int().min(0).default(0),
  damage: z.number().int().min(0).default(0),
  effects: z.record(z.string(), z.unknown()).default({}),
});

export const techniqueImportSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название техники').max(120, 'Название слишком длинное'),
  rank: techniqueRankSchema.default('E'),
  difficulty: techniqueDifficultySchema.default('normal'),
  elements: z.array(z.string()).default([]),
  skill_keys: z.array(skillKeySchema).default([]),
  description: z.string().nullable().optional(),
  levels: z.array(techniqueLevelSchema).default([]),
});

export const traitImportSchema = z.object({
  name: z.string().trim().min(1, 'Укажите название черты').max(120, 'Название слишком длинное'),
  kind: z
    .enum(['positive_feature', 'negative_feature', 'special', 'advantage', 'disadvantage'])
    .default('special'),
  cost: z.number().int().default(0),
  description: z.string().nullable().optional(),
  effects: z.record(z.string(), z.unknown()).default({}),
});

export const characterImportSchema = z.object({
  name: z.string().trim().min(1, 'Укажите имя персонажа').max(80, 'Имя слишком длинное'),
  clan: z.string().nullable().optional(),
  status: z.string().nullable().optional(),
  ryo: z.number().int().min(0).default(0),
});

export const archiveEnvelopeSchema = z.object({
  schema_version: z.literal(1),
  type: archiveEntryTypeSchema,
  exported_at: z.string().optional(),
  data: z.unknown(),
});

export interface ParsedArchiveImport {
  type: ParsedArchiveType;
  payload: {
    schema_version: 1;
    type: ParsedArchiveType;
    exported_at: string;
    data: unknown;
  };
}

export class ArchiveImportError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ArchiveImportError';
  }
}

export function parseArchiveImport(
  rawText: string,
  fallbackType: ParsedArchiveType,
): ParsedArchiveImport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new ArchiveImportError('Файл не является корректным JSON');
  }

  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) {
    throw new ArchiveImportError('Ожидается JSON-объект');
  }

  const record = parsed as Record<string, unknown>;
  const hasEnvelope = 'schema_version' in record || 'data' in record;

  let type: ParsedArchiveType = fallbackType;
  let exportedAt = new Date().toISOString();
  let data: unknown = record;

  if (hasEnvelope) {
    const envelope = archiveEnvelopeSchema.safeParse(record);
    if (!envelope.success) {
      throw new ArchiveImportError(formatIssues(envelope.error));
    }
    type = envelope.data.type;
    exportedAt = envelope.data.exported_at ?? exportedAt;
    data = envelope.data.data;
  }

  const dataResult =
    type === 'technique'
      ? techniqueImportSchema.safeParse(data)
      : type === 'trait'
        ? traitImportSchema.safeParse(data)
        : characterImportSchema.safeParse(data);

  if (!dataResult.success) {
    throw new ArchiveImportError(formatIssues(dataResult.error));
  }

  return {
    type,
    payload: {
      schema_version: 1,
      type,
      exported_at: exportedAt,
      data: dataResult.data,
    },
  };
}

function formatIssues(error: z.ZodError): string {
  const issue = error.issues[0];
  if (!issue) {
    return 'Некорректные данные импорта';
  }
  const path = issue.path.join('.');
  return path ? `Поле «${path}»: ${issue.message}` : issue.message;
}
