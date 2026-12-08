import type { CivId, GreatPersonClassId, GreatPersonId, UnitId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { TileIndex } from '#core/types.ts';

export interface GreatpeopleEventPayloads {
  GreatPersonOffered: { cls: GreatPersonClassId; people: GreatPersonId[] };
  GreatPersonAvailable: { civ: CivId; person: GreatPersonId };
  GreatPersonRecruited: {
    civ: CivId;
    person: GreatPersonId;
    method: 'points' | 'gold' | 'faith' | 'free';
    unit: UnitId | null;
  };
  GreatPersonPassed: { civ: CivId; person: GreatPersonId };
  GreatPersonActivated: { civ: CivId; person: GreatPersonId; unit: UnitId; tile: TileIndex };
}

export type GreatpeopleEvent = EventOf<GreatpeopleEventPayloads>;
