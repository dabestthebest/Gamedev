import type { Pct, Turn } from '#core/types.ts';
import type { BeliefId, CityId, CivId, ReligionId, UnitId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['religion'] as const;

export interface ReligionSlice {
  pantheons: Record<CivId, BeliefId>;
  religions: Record<ReligionId, Religion>;
  cities: Record<CityId, CityReligion>;
  missionaries: Record<
    UnitId,
    {
      religion: ReligionId;
      strength: Pct;
    }
  >;
  foundable: CivId[];
}
export interface Religion {
  id: ReligionId;
  customName: string | null;
  founder: CivId;
  holyCity: CityId;
  beliefs: BeliefId[];
  enhanced: boolean;
  founded: Turn;
}
export interface CityReligion {
  pressure: Record<string, number>;
  followers: Record<string, number>;
  majority: ReligionId | null;
  inquisitionReadyTurn: Turn | null;
  immuneUntil: Turn | null;
}
