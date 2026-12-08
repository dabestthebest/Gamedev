import type { CityId, CivId, NaturalWonderId, UnitId, VillageRewardId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { T10, TileIndex } from '#core/types.ts';

export interface WorldEventPayloads {
  CitySacked: { city: CityId; by: CivId; goldLost: T10; populationLost: number };
  CampCreated: { tile: TileIndex };
  CampDestroyed: { tile: TileIndex; by: CivId; gold: T10 };
  BarbarianApproaching: { civ: CivId; unit: UnitId; tile: TileIndex };
  VillageEntered: { tile: TileIndex; civ: CivId; unit: UnitId };
  VillageOfferMade: { civ: CivId; tile: TileIndex; options: VillageRewardId[] };
  VillageRewardGranted: { civ: CivId; tile: TileIndex; reward: VillageRewardId };
  NaturalWonderDiscovered: {
    civ: CivId;
    wonder: NaturalWonderId;
    first: boolean;
    unit: UnitId | null;
  };
}

export type WorldEvent = EventOf<WorldEventPayloads>;
