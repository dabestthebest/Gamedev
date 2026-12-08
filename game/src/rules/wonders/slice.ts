import type { T10, TileIndex, Turn } from '#core/types.ts';
import type { CityId, CivId, WonderId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['wonders'] as const;

export interface WondersSlice {
  built: Record<WonderId, BuiltWonder>;
  sites: Record<TileIndex, WonderSite>;
}
export interface BuiltWonder {
  civ: CivId;
  city: CityId;
  tile: TileIndex;
  turn: Turn;
}
export interface WonderSite {
  city: CityId;
  wonder: WonderId;
  progress: T10;
  placed: Turn;
}
