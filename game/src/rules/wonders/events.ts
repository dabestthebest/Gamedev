import type { CityId, CivId, WonderId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { T10, TileIndex } from '#core/types.ts';

export interface WondersEventPayloads {
  WonderPlaced: { city: CityId; wonder: WonderId; tile: TileIndex };
  WonderCompleted: { city: CityId; wonder: WonderId; tile: TileIndex; civ: CivId };
  WonderLost: { city: CityId; wonder: WonderId; to: CivId; refund: T10 };
  WonderRaceWarning: { civ: CivId; wonder: WonderId; rival: CivId; turnsLeft: number };
}

export type WondersEvent = EventOf<WondersEventPayloads>;
