import type { CityId, CivId, RouteId, UnitId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { T10 } from '#core/types.ts';

export interface TradeEventPayloads {
  TradeRouteStarted: { route: RouteId; owner: CivId; origin: CityId; destination: CityId };
  TradeRouteChanged: { route: RouteId; destination: CityId };
  TradeRouteEnded: {
    route: RouteId;
    owner: CivId;
    origin: CityId;
    destination: CityId;
    otherCiv: CivId | null;
    cause: 'war' | 'cityLost' | 'traderLost' | 'changed' | 'eliminated';
  };
  TradingPostEstablished: { civ: CivId; city: CityId };
  TraderPlundered: { unit: UnitId; owner: CivId; by: CivId; gold: T10 };
}

export type TradeEvent = EventOf<TradeEventPayloads>;
