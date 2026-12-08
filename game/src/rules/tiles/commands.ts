import type { CommandOf } from '#rules/engine/commands.ts';
import type { ImprovementId, UnitId } from '#rules/state/ids.ts';

export interface TilesCommandPayloads {
  BuildImprovement: { unit: UnitId; improvement: ImprovementId };
  BuildRoad: { unit: UnitId };
  RemoveFeature: { unit: UnitId };
  HarvestResource: { unit: UnitId };
  RepairImprovement: { unit: UnitId };
}

export type TilesCommand = CommandOf<TilesCommandPayloads>;
