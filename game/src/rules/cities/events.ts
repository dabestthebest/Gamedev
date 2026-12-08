import type { CaptureChoice, QueueItem } from '#rules/state/types.ts';
import type { CityId, CivId, ProjectId, UnitId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { T10, TileIndex } from '#core/types.ts';

export interface CitiesEventPayloads {
  CityFounded: { city: CityId; civ: CivId; tile: TileIndex };
  CityGrew: { city: CityId; population: number };
  CityStarved: { city: CityId; population: number };
  PopulationChanged: {
    city: CityId;
    from: number;
    to: number;
    cause: 'growth' | 'grant' | 'starvation' | 'settler' | 'capture' | 'sack' | 'debug';
  };
  QueueEmpty: { city: CityId };
  ItemProduced: { city: CityId; item: QueueItem; unit: UnitId | null };
  ItemPurchased: {
    city: CityId;
    item: QueueItem;
    currency: 'gold' | 'faith';
    cost: T10;
    unit: UnitId | null;
  };
  TileClaimed: {
    city: CityId;
    tile: TileIndex;
    cause: 'culture' | 'growth' | 'purchase' | 'wonder' | 'reward' | 'founding';
  };
  TileSwapped: { tile: TileIndex; from: CityId; to: CityId };
  CityRenamed: { city: CityId };
  CaptureChoiceRequired: { city: CityId; civ: CivId; options: CaptureChoice['options'] };
  CityRazed: { city: CityId; civ: CivId; tile: TileIndex };
  CapitalMoved: { civ: CivId; from: CityId | null; to: CityId };
  ProjectStarted: { city: CityId; project: ProjectId };
  ProjectCompleted: { city: CityId; project: ProjectId; civ: CivId };
  TreasuryShortfall: { civ: CivId; shortfall: T10 };
}

export type CitiesEvent = EventOf<CitiesEventPayloads>;
