import { db } from '@/lib/db';

export interface CodexCategory {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  sort_order: number;
}

export interface CodexEntry {
  id: string;
  category_id: string;
  slug: string;
  title: string;
  body_md: string;
  sort_order: number;
  is_published: boolean;
  updated_at: string;
}

const CATEGORY_FIELDS = 'id, slug, title, description, sort_order';
const ENTRY_FIELDS =
  'id, category_id, slug, title, body_md, sort_order, is_published, updated_at';
const ENTRY_INDEX_FIELDS = 'id, category_id, slug, title, sort_order, is_published, updated_at';

export type CodexEntryIndex = Omit<CodexEntry, 'body_md'>;

export async function listCodexCategories(): Promise<CodexCategory[]> {
  const { data, error } = await db()
    .from('codex_categories')
    .select(CATEGORY_FIELDS)
    .order('sort_order', { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as CodexCategory[];
}

export async function listCodexEntries(
  categoryId: string,
  includeUnpublished = false,
): Promise<CodexEntry[]> {
  let query = db().from('codex_entries').select(ENTRY_FIELDS).eq('category_id', categoryId);
  if (!includeUnpublished) {
    query = query.eq('is_published', true);
  }
  const { data, error } = await query.order('sort_order', { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as CodexEntry[];
}

export async function listAllCodexEntries(): Promise<CodexEntry[]> {
  const { data, error } = await db()
    .from('codex_entries')
    .select(ENTRY_FIELDS)
    .order('sort_order', { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as CodexEntry[];
}

/**
 * Lightweight article index for the sidebar and wiki links. Article bodies can
 * be long, so they are fetched only for the opened article.
 */
export async function listCodexIndex(): Promise<CodexEntryIndex[]> {
  const { data, error } = await db()
    .from('codex_entries')
    .select(ENTRY_INDEX_FIELDS)
    .order('sort_order', { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as CodexEntryIndex[];
}

/**
 * Server-side search keeps the initial page light: the full text is scanned
 * only after the reader stops typing.
 */
export async function searchCodexEntries(
  rawTerm: string,
  includeUnpublished = false,
): Promise<CodexEntryIndex[]> {
  const term = rawTerm.trim().replace(/[(),]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!term) {
    return [];
  }
  let query = db()
    .from('codex_entries')
    .select(ENTRY_INDEX_FIELDS)
    .or(`title.ilike.%${term}%,slug.ilike.%${term}%,body_md.ilike.%${term}%`)
    .order('sort_order', { ascending: true })
    .limit(50);
  if (!includeUnpublished) {
    query = query.eq('is_published', true);
  }
  const { data, error } = await query;
  if (error) {
    throw error;
  }
  return (data ?? []) as CodexEntryIndex[];
}

export async function getCodexEntry(id: string): Promise<CodexEntry> {
  const { data, error } = await db()
    .from('codex_entries')
    .select(ENTRY_FIELDS)
    .eq('id', id)
    .single();
  if (error) {
    throw error;
  }
  return data as CodexEntry;
}

export interface CategoryInput {
  slug: string;
  title: string;
  description?: string;
  sort_order: number;
}

export async function createCodexCategory(input: CategoryInput): Promise<CodexCategory> {
  const { data, error } = await db()
    .from('codex_categories')
    .insert({
      slug: input.slug,
      title: input.title,
      description: input.description ?? null,
      sort_order: input.sort_order,
    })
    .select(CATEGORY_FIELDS)
    .single();
  if (error) {
    throw error;
  }
  return data as CodexCategory;
}

export async function updateCodexCategory(
  id: string,
  patch: Partial<CategoryInput>,
): Promise<CodexCategory> {
  const { data, error } = await db()
    .from('codex_categories')
    .update(patch)
    .eq('id', id)
    .select(CATEGORY_FIELDS)
    .single();
  if (error) {
    throw error;
  }
  return data as CodexCategory;
}

export async function deleteCodexCategory(id: string): Promise<void> {
  const { error } = await db().from('codex_categories').delete().eq('id', id);
  if (error) {
    throw error;
  }
}

export interface EntryInput {
  category_id: string;
  slug: string;
  title: string;
  body_md: string;
  sort_order: number;
  is_published: boolean;
}

export async function createCodexEntry(input: EntryInput): Promise<CodexEntry> {
  const { data, error } = await db()
    .from('codex_entries')
    .insert({
      category_id: input.category_id,
      slug: input.slug,
      title: input.title,
      body_md: input.body_md,
      sort_order: input.sort_order,
      is_published: input.is_published,
    })
    .select(ENTRY_FIELDS)
    .single();
  if (error) {
    throw error;
  }
  return data as CodexEntry;
}

export async function updateCodexEntry(
  id: string,
  patch: Partial<EntryInput>,
): Promise<CodexEntry> {
  const { data, error } = await db()
    .from('codex_entries')
    .update(patch)
    .eq('id', id)
    .select(ENTRY_FIELDS)
    .single();
  if (error) {
    throw error;
  }
  return data as CodexEntry;
}

export async function deleteCodexEntry(id: string): Promise<void> {
  const { error } = await db().from('codex_entries').delete().eq('id', id);
  if (error) {
    throw error;
  }
}

export function normalizeSlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^\p{L}\p{N}_-]/gu, '');
}
