import type { CivId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { TileIndex } from '#core/types.ts';

export interface AbilitiesEventPayloads {
  CampAlerted: { civ: CivId; tile: TileIndex };
}

export type AbilitiesEvent = EventOf<AbilitiesEventPayloads>;
