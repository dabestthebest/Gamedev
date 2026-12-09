import type { GameState } from '#rules/api.ts';
import { encodeSave } from './codec.ts';
import type { SaveFile } from './codec.ts';
import type { SaveRecord, SaveStore } from './store.ts';

export async function createSave(
  state: Readonly<GameState>,
  options: Pick<SaveFile, 'name' | 'gameId' | 'buildId' | 'playSeconds'>,
  kind: SaveRecord['kind'],
  savedAt = new Date().toISOString(),
): Promise<SaveRecord> {
  const { schemaVersion, rulesetVersion, rulesetHash, setup, turn, phase } = state.meta;
  const { seed, difficulty, mapSize } = setup;
  const { civType = null, leader = null } = state.civs.find((civ) => civ.isHuman) ?? {};
  const { name, gameId, playSeconds } = options;
  const id = kind === 'quick' ? 'quick' : `${kind}-${gameId}-${savedAt}`;
  const bytes = await encodeSave({
    ...options,
    format: 'game4x-save',
    schemaVersion,
    rulesetVersion,
    rulesetHash,
    savedAt,
    state,
  });
  return {
    id,
    kind,
    data: new Blob([bytes], { type: 'application/gzip' }),
    meta: {
      name,
      gameId,
      playSeconds,
      savedAt,
      schemaVersion,
      rulesetVersion,
      civType,
      leader,
      turn,
      seed,
      difficulty,
      mapSize,
      ended: phase === 'ended',
    },
  };
}

export async function writeSave(store: SaveStore, record: SaveRecord, autosaveKeep = 10) {
  await store.write(record);
  if (record.kind !== 'auto') return;
  const autos = (await store.list())
    .filter(({ kind }) => kind === 'auto')
    .sort((a, b) => b.meta.savedAt.localeCompare(a.meta.savedAt) || b.id.localeCompare(a.id));
  for (const { id } of autos.slice(autosaveKeep)) await store.remove(id);
}
