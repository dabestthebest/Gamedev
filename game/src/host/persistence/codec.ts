import type { Ruleset } from '#data/ruleset.ts';
import {
  canonicalJson,
  checkInvariants,
  createContext,
  CURRENT_SCHEMA_VERSION,
  rebuildVisibility,
} from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';

export interface SaveFile {
  format: 'game4x-save';
  schemaVersion: number;
  rulesetVersion: string;
  rulesetHash: string;
  buildId: string;
  savedAt: string;
  name: string;
  gameId: string;
  playSeconds: number;
  state: Readonly<GameState>;
}

export async function encodeSave(file: SaveFile): Promise<Uint8Array<ArrayBuffer>> {
  const gzip = new Blob([canonicalJson(file)]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(gzip).arrayBuffer());
}

export async function decodeSave(bytes: Uint8Array, rules: Ruleset): Promise<SaveFile> {
  let file: SaveFile;
  try {
    const plain = new Blob([new Uint8Array(bytes)])
      .stream()
      .pipeThrough(new DecompressionStream('gzip'));
    file = JSON.parse(await new Response(plain).text()) as SaveFile;
    if (
      file.format !== 'game4x-save' ||
      !Number.isSafeInteger(file.schemaVersion) ||
      typeof file.name !== 'string' ||
      typeof file.gameId !== 'string' ||
      typeof file.savedAt !== 'string' ||
      typeof file.buildId !== 'string' ||
      typeof file.rulesetVersion !== 'string' ||
      typeof file.rulesetHash !== 'string' ||
      !Number.isSafeInteger(file.playSeconds) ||
      file.playSeconds < 0 ||
      file.schemaVersion !== file.state.meta.schemaVersion
    )
      throw new Error();
  } catch {
    throw new Error('ERR_SAVE_CORRUPT');
  }
  if (file.schemaVersion > CURRENT_SCHEMA_VERSION) throw new Error('ERR_SAVE_NEWER');
  if (file.schemaVersion !== CURRENT_SCHEMA_VERSION) throw new Error('ERR_SAVE_CORRUPT');
  try {
    const state = file.state;
    const ctx = createContext(rules);
    rebuildVisibility(state, ctx);
    if (checkInvariants(state, ctx).length) throw new Error();
    if (!['ai', 'player', 'ended'].includes(state.meta.phase)) throw new Error();
    for (const type of [
      ...Object.values(state.units).map(({ type }) => type),
      ...new Set(state.map.tiles.map(({ terrain }) => terrain)),
    ]) {
      if (!Object.hasOwn(rules.records, type)) throw new Error(`ERR_SAVE_UNKNOWN_CONTENT: ${type}`);
    }
  } catch (error) {
    if (error instanceof Error && error.message.startsWith('ERR_SAVE_UNKNOWN_CONTENT:'))
      throw error;
    throw new Error('ERR_SAVE_CORRUPT');
  }
  return file;
}
