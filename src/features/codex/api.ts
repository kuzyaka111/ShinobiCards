import { db } from '@/lib/db';

export interface CodexCategory {
  id: string;
  name: string;
  slug: string;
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

export async function listCodexCategories(): Promise<CodexCategory[]> {
  const { data, error } = await db()
    .from('codex_categories')
    .select('id, name, slug, sort_order')
    .order('sort_order', { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as CodexCategory[];
}

export async function listCodexEntries(categoryId: string): Promise<CodexEntry[]> {
  const { data, error } = await db()
    .from('codex_entries')
    .select('id, category_id, slug, title, body_md, sort_order, is_published, updated_at')
    .eq('category_id', categoryId)
    .eq('is_published', true)
    .order('sort_order', { ascending: true });
  if (error) {
    throw error;
  }
  return (data ?? []) as CodexEntry[];
}
