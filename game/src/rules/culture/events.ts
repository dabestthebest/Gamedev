import type { CityId, CivId, GreatWorkId, PolicyId, PolicyTreeId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';

export interface CultureEventPayloads {
  PolicyAffordable: { civ: CivId };
  PolicyAdopted: { civ: CivId; policy: PolicyId; free: boolean };
  PolicyTreeCompleted: { civ: CivId; tree: PolicyTreeId };
  GreatWorkCreated: { work: GreatWorkId; civ: CivId; city: CityId };
}

export type CultureEvent = EventOf<CultureEventPayloads>;
