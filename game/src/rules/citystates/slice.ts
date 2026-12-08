import type { T10, Turn } from '#core/types.ts';
import type { CityId, CityStateTypeId, CivId, QuestKindId, UnitId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['cityStates'] as const;

export interface CityStatesSlice {
  states: Record<CivId, CityStateRecord>;
  influence: Record<
    CivId,
    {
      points: T10;
      unspent: number;
    }
  >;
}
export interface CityStateRecord {
  type: CityStateTypeId;
  city: CityId | null;
  envoys: Record<CivId, number>;
  suzerain: CivId | null;
  quests: Record<CivId, Quest | null>;
  firstMet: CivId | null;
  questEmptied: Record<CivId, Turn>;
  directWars: CivId[];
  envoysAtConquest: Record<CivId, number>;
  levy: {
    by: CivId;
    until: Turn;
    units: UnitId[];
  } | null;
  levyReadyTurn: Turn;
}
export interface Quest {
  kind: QuestKindId;
  target: string | null;
  issued: Turn;
}
