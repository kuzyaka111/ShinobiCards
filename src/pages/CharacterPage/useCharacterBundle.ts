import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getCharacterBundle } from '@/features/characters/api';
import { db } from '@/lib/db';

const CHILD_TABLES = [
  'character_stats',
  'character_skills',
  'character_techniques',
  'character_traits',
  'character_containers',
  'character_items',
  'character_statuses',
  'character_log_entries',
] as const;

export function useCharacterBundle(characterId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: ['character-bundle', characterId],
    queryFn: () => getCharacterBundle(characterId),
    enabled: Boolean(characterId),
  });

  useEffect(() => {
    if (!characterId) {
      return;
    }

    const client = db();
    const channel = client.channel(`character-${characterId}`);

    function invalidate() {
      void queryClient.invalidateQueries({ queryKey: ['character-bundle', characterId] });
      void queryClient.invalidateQueries({ queryKey: ['character-log', characterId] });
    }

    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'characters', filter: `id=eq.${characterId}` },
      invalidate,
    );

    for (const table of CHILD_TABLES) {
      channel.on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table,
          filter: `character_id=eq.${characterId}`,
        },
        invalidate,
      );
    }

    channel.subscribe();

    return () => {
      void client.removeChannel(channel);
    };
  }, [characterId, queryClient]);

  return query;
}
