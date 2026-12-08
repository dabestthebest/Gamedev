import type { CivId, PromotionId, ResourceId, UnitId, UnitTypeId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { T10 } from '#core/types.ts';
import type { UnitOrder } from '#rules/state/types.ts';

export interface UnitsEventPayloads {
  UnitOrderChanged: {
    unit: UnitId;
    from: UnitOrder['kind'] | 'none';
    order: UnitOrder['kind'] | 'none';
  };
  UnitPromoted: { unit: UnitId; promotion: PromotionId };
  PromotionAvailable: { unit: UnitId };
  UnitUpgraded: { unit: UnitId; from: UnitTypeId; to: UnitTypeId; gold: T10 };
  UnitHealed: { unit: UnitId; amount: number };
  ResourceShortage: { civ: CivId; resource: ResourceId; missingSlots: number };
}

export type UnitsEvent = EventOf<UnitsEventPayloads>;
