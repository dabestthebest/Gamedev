import type { TileIndex } from '#core/types.ts';
import type { NaturalWonderId } from '#rules/state/ids.ts';
import type { MapState } from '#rules/state/types.ts';

export interface MapGenLog {
  landAttempts: number;
  landMaps: number;
  placementAttempts: number;
  fallback: boolean;
  failedChecks: string[];
  relaxedStartDistance: number | null;
  nwSpacingRelaxed: number;
  mainlandB?: number;
  biasScores?: (number | null)[];
  shortfalls: Record<string, number>;
}
export interface MapGenResult {
  map: MapState;
  cityStateSites: TileIndex[];
  naturalWonders: Record<NaturalWonderId, TileIndex[]>;
  villages: TileIndex[];
  log: MapGenLog;
}
