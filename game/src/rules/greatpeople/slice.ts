import type { T10, Turn } from '#core/types.ts';
import type { CityId, CivId, GreatPersonClassId, GreatPersonId, UnitId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['greatPeople'] as const;

export interface GreatPeopleSlice {
  points: Record<CivId, Record<GreatPersonClassId, T10>>;
  offers: Record<GreatPersonClassId, GreatPersonId[]>;
  claimed: Record<
    GreatPersonId,
    {
      civ: CivId;
      turn: Turn;
      city: CityId | null;
    }
  >;
  passed: Record<CivId, GreatPersonId[]>;
  autoEligible: Record<CivId, GreatPersonId[]>;
  recruited: Record<CivId, number>;
  units: Record<
    UnitId,
    {
      person: GreatPersonId;
    }
  >;
  prophetsClaimed: number;
}
