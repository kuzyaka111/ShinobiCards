import { db } from '@/lib/db';
import type { ArchiveEntry } from '@/features/chronicles/types';

export interface ArchiveFilters {
  tab: 'active' | 'trash';
  search: string;
  types: ArchiveEntry['type'][];
}

export async function listArchiveEntries(filters: ArchiveFilters): Promise<ArchiveEntry[]> {
  let query = db()
    .from('archive_entries_with_source')
    .select('type, id, name, owner_id, is_secret, updated_at, deleted_at');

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
