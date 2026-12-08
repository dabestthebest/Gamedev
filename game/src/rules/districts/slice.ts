import type { T10, TileIndex, Turn } from '#core/types.ts';
import type { BuildingId, CityId, CivId, DistrictTypeId, WonderId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['districts'] as const;

export interface DistrictsSlice {
  byTile: Record<TileIndex, District>;
  pins: Record<CivId, Record<TileIndex, DistrictTypeId | WonderId>>;
}
export interface District {
  tile: TileIndex;
  city: CityId;
  type: DistrictTypeId;
  builtAs: DistrictTypeId;
  complete: boolean;
  progress: T10;
  cost: T10;
  pillaged: boolean;
  hp: number;
  strikeTurn: Turn | null;
  buildings: DistrictBuilding[];
}
export interface DistrictBuilding {
  id: BuildingId;
  builtAs: BuildingId;
  pillaged: boolean;
  turn: Turn;
}
