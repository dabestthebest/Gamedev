import type { CityId, CivId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';

export interface LoyaltyEventPayloads {
  LoyaltyWarning: { city: CityId; turnsToRevolt: number };
  CityRevolted: { city: CityId; from: CivId };
  FreeCityOffer: { city: CityId; to: CivId };
  FreeCityJoined: { city: CityId; to: CivId };
  FreeCityRejected: { city: CityId; by: CivId };
}

export type LoyaltyEvent = EventOf<LoyaltyEventPayloads>;
