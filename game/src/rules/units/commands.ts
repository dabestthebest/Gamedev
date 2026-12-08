import type { CommandOf } from '#rules/engine/commands.ts';
import type { PromotionId, UnitId } from '#rules/state/ids.ts';

export interface UnitsCommandPayloads {
  SetUnitOrder: {
    unit: UnitId;
    order: 'none' | 'skip' | 'sleep' | 'fortify' | 'alert' | 'heal' | 'explore' | 'automate';
  };
  Promote: { unit: UnitId; promotion: PromotionId };
  UpgradeUnit: { unit: UnitId };
  DisbandUnit: { unit: UnitId };
}

export type UnitsCommand = CommandOf<UnitsCommandPayloads>;
