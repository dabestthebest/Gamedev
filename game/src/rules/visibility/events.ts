import type { CivId, UnitId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { TileIndex } from '#core/types.ts';

export interface VisibilityEventPayloads {
  TilesRevealed: { civ: CivId; tiles: TileIndex[]; unit: UnitId | null };
  VisibilityChanged: { civ: CivId };
}

export type VisibilityEvent = EventOf<VisibilityEventPayloads>;
