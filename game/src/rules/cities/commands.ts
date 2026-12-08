import type { CityFocus, QueueItem } from '#rules/state/types.ts';
import type { CityId, UnitId } from '#rules/state/ids.ts';
import type { CommandOf } from '#rules/engine/commands.ts';
import type { TileIndex } from '#core/types.ts';

export interface CitiesCommandPayloads {
  FoundCity: { unit: UnitId };
  SetQueue: { city: CityId; items: QueueItem[]; repeat: boolean };
  PurchaseItem: { city: CityId; item: QueueItem; currency: 'gold' | 'faith' };
  PurchaseTile: { city: CityId; tile: TileIndex };
  LockTile: { city: CityId; tile: TileIndex; lock: boolean };
  SetSpecialists: { city: CityId; district: TileIndex; count: number };
  SetCityFocus: { city: CityId; focus: CityFocus };
  SwapTile: { tile: TileIndex; toCity: CityId };
  RenameCity: { city: CityId; name: string };
  ResolveCapture: { city: CityId; choice: 'keep' | 'raze' | 'liberate' };
}

export type CitiesCommand = CommandOf<CitiesCommandPayloads>;
