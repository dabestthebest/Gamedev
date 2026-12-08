import type { BeliefId, CityId, CivId, ReligionId, UnitId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';

export interface ReligionEventPayloads {
  PantheonAvailable: { civ: CivId };
  PantheonFounded: { civ: CivId; belief: BeliefId };
  ReligionFoundable: { civ: CivId };
  ReligionFounded: { civ: CivId; religion: ReligionId; holyCity: CityId; beliefs: BeliefId[] };
  ReligionEnhanced: { civ: CivId; religion: ReligionId; beliefs: BeliefId[] };
  CityConverted: {
    city: CityId;
    from: ReligionId | null;
    to: ReligionId | null;
    cause: 'pressure' | 'missionary' | 'inquisition' | 'founding' | 'population';
    by: CivId | null;
  };
  ReligionSpread: { unit: UnitId; civ: CivId; city: CityId; religion: ReligionId; amount: number };
  InquisitionLaunched: { city: CityId; civ: CivId };
}

export type ReligionEvent = EventOf<ReligionEventPayloads>;
