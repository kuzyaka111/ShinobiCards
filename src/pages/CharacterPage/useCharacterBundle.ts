import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { getCharacterBundle } from '@/features/characters/api';
import type {
  CharacterLogEntry,
  CharacterStats,
} from '@/features/characters/bundle';
import { isRecentLocalCharacterChange } from '@/features/characters/realtime';
import type { Character } from '@/features/chronicles/types';
import { db } from '@/lib/db';
import { characterBundleKey, characterLogKey, patchCharacterBundle } from './bundleCache';

const LOG_LIMIT = 30;
const REFETCH_DELAY_MS = 200;

/**
 * Tables that only exist for one character. Updates are coalesced into a
 * single bundle refetch instead of one refetch per row change, so a burst of
 * writes (for example applying a technique) hits the server once.
 */
const CHILD_TABLES = [
  'character_skills',
  'character_techniques',
  'character_traits',
  'character_containers',
  'character_items',
  'character_statuses',
] as const;

export function useCharacterBundle(characterId: string) {
  const queryClient = useQueryClient();

  const query = useQuery({
    queryKey: characterBundleKey(characterId),
    queryFn: () => getCharacterBundle(characterId),
    enabled: Boolean(characterId),
  });

  useEffect(() => {
    if (!characterId) {
      return;
    }

    const client = db();
    const channel = client.channel(`character-${characterId}`);
    let bundleTimer: number | null = null;
    let logTimer: number | null = null;
    let disposed = false;

    function refetchBundle() {
      void queryClient.invalidateQueries({ queryKey: characterBundleKey(characterId) });
    }

    function scheduleBundleRefetch() {
      if (isRecentLocalCharacterChange(characterId) || bundleTimer !== null) {
        return;
      }
      bundleTimer = window.setTimeout(() => {
        bundleTimer = null;
        if (disposed || isRecentLocalCharacterChange(characterId)) {
          return;
        }
        refetchBundle();
      }, REFETCH_DELAY_MS);
    }

    function scheduleLogRefetch() {
      if (isRecentLocalCharacterChange(characterId) || logTimer !== null) {
        return;
      }
      logTimer = window.setTimeout(() => {
        logTimer = null;
        if (disposed) {
          return;
        }
        void queryClient.invalidateQueries({ queryKey: characterLogKey(characterId) });
      }, REFETCH_DELAY_MS);
    }

    channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'characters', filter: `id=eq.${characterId}` },
      (payload) => {
        if (isRecentLocalCharacterChange(characterId)) {
          return;
        }
        if (payload.eventType === 'UPDATE' && payload.new) {
          const character = payload.new as Character;
          patchCharacterBundle(queryClient, characterId, (bundle) => ({ ...bundle, character }));
          return;
        }
        scheduleBundleRefetch();
      },
    );

    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'character_stats',
        filter: `character_id=eq.${characterId}`,
      },
      (payload) => {
        if (isRecentLocalCharacterChange(characterId)) {
          return;
        }
        if (payload.eventType === 'UPDATE' && payload.new) {
          const stats = payload.new as CharacterStats;
          patchCharacterBundle(queryClient, characterId, (bundle) => ({ ...bundle, stats }));
          return;
        }
        scheduleBundleRefetch();
      },
    );

    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'character_log_entries',
        filter: `character_id=eq.${characterId}`,
      },
      (payload) => {
        if (payload.eventType === 'INSERT' && payload.new) {
          const entry = payload.new as CharacterLogEntry;
          queryClient.setQueryData<CharacterLogEntry[]>(characterLogKey(characterId), (current) => {
            if (!current || current.some((item) => item.id === entry.id)) {
              return current;
            }
            return [entry, ...current].slice(0, LOG_LIMIT);
          });
          return;
        }
        if (isRecentLocalCharacterChange(characterId)) {
          return;
        }
        scheduleLogRefetch();
      },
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
        scheduleBundleRefetch,
      );
    }

    channel.subscribe();

    return () => {
      disposed = true;
      if (bundleTimer !== null) {
        window.clearTimeout(bundleTimer);
      }
      if (logTimer !== null) {
        window.clearTimeout(logTimer);
      }
      void client.removeChannel(channel);
    };
  }, [characterId, queryClient]);

  return query;
}
