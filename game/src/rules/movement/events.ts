import type { CivId, UnitId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { TileIndex } from '#core/types.ts';

export interface MovementEventPayloads {
  UnitMoved: {
    unit: UnitId;
    owner: CivId;
    path: TileIndex[];
    embarked: boolean;
    cause: 'order' | 'goto' | 'automation' | 'route' | 'expelled' | 'advance';
  };
  UnitsSwapped: { a: UnitId; b: UnitId };
}

export type MovementEvent = EventOf<MovementEventPayloads>;
