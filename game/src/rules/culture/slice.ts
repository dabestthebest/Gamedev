import type { T10, TileIndex, Turn } from '#core/types.ts';
import type {
  BuildingId,
  CityId,
  CivId,
  GreatPersonId,
  GreatWorkId,
  PolicyId,
  PolicyTreeId,
} from '#rules/state/ids.ts';

export const SLICE_KEYS = ['culture'] as const;

export interface CultureSlice {
  civs: Record<CivId, CivCulture>;
  greatWorks: Record<GreatWorkId, GreatWork>;
}
export interface CivCulture {
  culture: T10;
  lifetime: T10;
  policies: PolicyId[];
  freePolicies: number;
  treesCompleted: PolicyTreeId[];
}
export interface GreatWork {
  id: GreatWorkId;
  person: GreatPersonId;
  owner: CivId;
  city: CityId;
  tile: TileIndex;
  building: BuildingId;
  created: Turn;
}
