import type { TileIndex, Turn } from '#core/types.ts';
import type { CityId, CivId, NaturalWonderId, UnitId, VillageRewardId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['world'] as const;

export interface WorldSlice {
  camps: Record<TileIndex, Camp>;
  campBlocks: Record<TileIndex, Turn>;
  nextCampTurn: Turn;
  spawnCount: number;
  villages: TileIndex[];
  villageOffers: Record<CivId, VillageOffer | null>;
  lastVillageReward: Record<CivId, VillageRewardId | null>;
  naturalWonders: Record<
    NaturalWonderId,
    {
      tiles: TileIndex[];
      discoveredBy: CivId[];
      firstTurn: Turn | null;
    }
  >;
  alpineUnits: UnitId[];
  homes: Record<UnitId, BarbarianHome>;
}
export type BarbarianHome =
  | {
      kind: 'camp';
      tile: TileIndex;
    }
  | {
      kind: 'city';
      city: CityId;
    };
export interface Camp {
  tile: TileIndex;
  created: Turn;
  nextSpawnTurn: Turn;
  spawns: number;
  guard: UnitId | null;
}
export interface VillageOffer {
  tile: TileIndex;
  unit: UnitId;
  options: VillageRewardId[];
}
