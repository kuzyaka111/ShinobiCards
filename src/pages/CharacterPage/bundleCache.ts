import type { QueryClient } from '@tanstack/react-query';
import type { CharacterBundle } from '@/features/characters/bundle';

export function characterBundleKey(characterId: string) {
  return ['character-bundle', characterId] as const;
}

export function characterLogKey(characterId: string) {
  return ['character-log', characterId] as const;
}

export function patchCharacterBundle(
  queryClient: QueryClient,
  characterId: string,
  updater: (bundle: CharacterBundle) => CharacterBundle,
): void {
  queryClient.setQueryData<CharacterBundle>(characterBundleKey(characterId), (current) =>
    current ? updater(current) : current,
  );
}
