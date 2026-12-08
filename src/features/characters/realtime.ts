/**
 * Tracks character sheets that were just changed by this browser tab.
 *
 * Realtime broadcasts our own writes too. Without this short window every
 * `+`/`−` click would trigger a full `get_character_bundle` round-trip right
 * after the optimistic cache patch, which is what made the sheet feel slow.
 */
const LOCAL_CHANGE_WINDOW_MS = 1500;

const localChanges = new Map<string, number>();

export function markLocalCharacterChange(characterId: string): void {
  localChanges.set(characterId, Date.now());
}

export function isRecentLocalCharacterChange(characterId: string): boolean {
  const at = localChanges.get(characterId);
  return at !== undefined && Date.now() - at < LOCAL_CHANGE_WINDOW_MS;
}
