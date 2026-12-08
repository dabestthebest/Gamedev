import type { CommandOf } from '#rules/engine/commands.ts';
import type { TileIndex } from '#core/types.ts';
import type { UnitId } from '#rules/state/ids.ts';

export interface MovementCommandPayloads {
  MoveUnit: { unit: UnitId; path: TileIndex[] };
  SwapUnits: { unit: UnitId; other: UnitId };
}

export type MovementCommand = CommandOf<MovementCommandPayloads>;
