import type { TileIndex, Turn } from '#core/types.ts';
import type { CityId, CivId, RouteId, UnitId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['trade'] as const;

export interface TradeSlice {
  routes: Record<RouteId, TradeRoute>;
  posts: Record<CityId, CivId[]>;
}
export interface TradeRoute {
  id: RouteId;
  owner: CivId;
  trader: UnitId;
  origin: CityId;
  destination: CityId;
  path: TileIndex[];
  started: Turn;
  lockedUntil: Turn;
  pathPos: number;
  dir: 1 | -1;
}
