import type { BuildingId, CityId, CivId, DistrictTypeId, UnitId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { T10, TileIndex } from '#core/types.ts';
import type { YieldAmounts } from '#rules/tiles/events.ts';

export interface DistrictsEventPayloads {
  Pillaged: {
    tile: TileIndex;
    target: 'improvement' | 'district' | 'building';
    id: string;
    by: CivId;
    unit: UnitId;
    loot: YieldAmounts;
    healed: number;
  };
  DistrictPlaced: { city: CityId; district: DistrictTypeId; tile: TileIndex; cost: T10 };
  DistrictCompleted: { city: CityId; district: DistrictTypeId; tile: TileIndex; adjacency?: T10 };
  BuildingCompleted: { city: CityId; building: BuildingId; tile: TileIndex };
  DistrictRepaired: { tile: TileIndex; building: BuildingId | null };
}

export type DistrictsEvent = EventOf<DistrictsEventPayloads>;
