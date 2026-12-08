import type { CityId, RouteId, UnitId } from '#rules/state/ids.ts';
import type { CommandOf } from '#rules/engine/commands.ts';

export interface TradeCommandPayloads {
  StartTradeRoute: { unit: UnitId; destination: CityId };
  ChangeTradeRoute: { route: RouteId; destination: CityId };
  CancelTradeRoute: { route: RouteId };
  RehomeTrader: { unit: UnitId; city: CityId };
}

export type TradeCommand = CommandOf<TradeCommandPayloads>;
