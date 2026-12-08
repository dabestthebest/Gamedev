import type { Effect, EffectSource, EffectTarget } from '#rules/effects/types.ts';
import type { CityAcquisition } from '#rules/state/types.ts';
import type { CityId, CivId, UnitId, UnitTypeId } from '#rules/state/ids.ts';
import type { TileIndex, Turn } from '#core/types.ts';

export interface EventBase {
  type: string;
  seq: number;
  turn: Turn;
  seenBy: CivId[];
}
export type EventOf<P> = { [K in keyof P]: EventBase & { type: K } & P[K] }[keyof P];

export interface EngineEventPayloads {
  EffectGranted: { target: EffectTarget; effect: Effect; source: EffectSource };
  TileChanged: {
    tile: TileIndex;
    fields: (
      | 'feature'
      | 'resource'
      | 'improvement'
      | 'pillaged'
      | 'road'
      | 'owner'
      | 'district'
      | 'wonder'
      | 'camp'
      | 'village'
    )[];
  };
  UnitCreated: {
    unit: UnitId;
    owner: CivId;
    unitType: UnitTypeId;
    tile: TileIndex;
    cause:
      | 'trained'
      | 'purchased'
      | 'start'
      | 'spawned'
      | 'reward'
      | 'greatPerson'
      | 'gift'
      | 'levy'
      | 'rebel'
      | 'ability'
      | 'upgraded'
      | 'debug';
  };
  UnitRemoved: {
    unit: UnitId;
    owner: CivId;
    unitType: UnitTypeId;
    tile: TileIndex;
    cause:
      | 'killed'
      | 'disbanded'
      | 'consumed'
      | 'deficit'
      | 'plundered'
      | 'cityLost'
      | 'eliminated'
      | 'expired'
      | 'debug';
    by: CivId | null;
  };
  UnitCaptured: { unit: UnitId; from: CivId; to: CivId; tile: TileIndex };
  CityTransferred: {
    city: CityId;
    from: CivId;
    to: CivId;
    how: CityAcquisition['how'];
    originalCapital: boolean;
  };
  CityRemoved: { city: CityId; owner: CivId; tile: TileIndex };
}

export type EngineEvent = EventOf<EngineEventPayloads>;
