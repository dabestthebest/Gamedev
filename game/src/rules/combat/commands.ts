import type { CityId, UnitId } from '#rules/state/ids.ts';
import type { CommandOf } from '#rules/engine/commands.ts';
import type { TileIndex } from '#core/types.ts';

export interface CombatCommandPayloads {
  MeleeAttack: { unit: UnitId; target: TileIndex };
  RangedAttack: { unit: UnitId; target: TileIndex };
  CityStrike: { city: CityId; target: TileIndex };
  EncampmentStrike: { district: TileIndex; target: TileIndex };
}

export type CombatCommand = CommandOf<CombatCommandPayloads>;
