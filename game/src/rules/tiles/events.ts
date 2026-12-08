import type {
  CityId,
  CivId,
  FeatureId,
  ImprovementId,
  ResourceId,
  UnitId,
} from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { T10, TileIndex } from '#core/types.ts';

export type YieldAmounts = {
  food: T10;
  production: T10;
  gold: T10;
  science: T10;
  culture: T10;
  faith: T10;
};

export interface TilesEventPayloads {
  ImprovementBuilt: {
    tile: TileIndex;
    improvement: ImprovementId;
    civ: CivId;
    unit: UnitId | null;
  };
  RoadBuilt: { tile: TileIndex; by: 'builder' | 'trader' | 'legion' | 'city' };
  FeatureRemoved: {
    tile: TileIndex;
    feature: FeatureId;
    city: CityId | null;
    gained: YieldAmounts;
  };
  ResourceHarvested: {
    tile: TileIndex;
    resource: ResourceId;
    city: CityId | null;
    gained: YieldAmounts;
  };
  ImprovementRepaired: { tile: TileIndex; improvement: ImprovementId };
}

export type TilesEvent = EventOf<TilesEventPayloads>;
