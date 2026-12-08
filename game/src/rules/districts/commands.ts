import type { CommandOf } from '#rules/engine/commands.ts';
import type { DistrictTypeId, UnitId, WonderId } from '#rules/state/ids.ts';
import type { TileIndex } from '#core/types.ts';

export interface DistrictsCommandPayloads {
  Pillage: { unit: UnitId; tile: TileIndex };
  SetPin: { tile: TileIndex; kind: DistrictTypeId | WonderId | null };
}

export type DistrictsCommand = CommandOf<DistrictsCommandPayloads>;
