import type { T10, Turn } from '#core/types.ts';
import type {
  AttitudeModifierId,
  CasusBelliId,
  CityId,
  CivId,
  DealId,
  DirKey,
  PairKey,
  PromiseKindId,
  ProposalId,
  ResourceId,
} from '#rules/state/ids.ts';

export const SLICE_KEYS = ['diplomacy'] as const;

export interface DiplomacySlice {
  pairs: Record<PairKey, Pair>;
  views: Record<DirKey, View>;
  proposals: Record<ProposalId, Proposal>;
  deals: Record<DealId, Deal>;
}
export interface Pair {
  met: Turn | null;
  status: 'peace' | 'war';
  war: War | null;
  peaceTreatyUntil: Turn | null;
  lastPeaceTurn: Turn | null;
  friendship: Treaty | null;
  defensivePact: Treaty | null;
  alliance: Alliance | null;
  treatyEndedTurn: Turn | null;
  treatyEndedBy: CivId | null;
}
export interface War {
  since: Turn;
  aggressor: CivId;
  casusBelli: CasusBelliId;
  points: Record<CivId, number>;
  cities: Record<CivId, number>;
  lastCityChangeTurn: Turn;
  lastCombatTurn: Turn | null;
  lastKillTurn: Turn | null;
  jointPartners: Record<CivId, CivId | null>;
  separatePeaceAfter: Turn | null;
}
export interface Treaty {
  since: Turn;
  until: Turn | null;
  noticeBy: CivId | null;
}
export interface Alliance {
  since: Turn;
  points: T10;
  level: 1 | 2 | 3;
  endsTurn: Turn | null;
  lastEurekaTurn: Turn | null;
  noticeBy: CivId | null;
}
export interface View {
  modifiers: AttitudeModifier[];
  grievances: T10;
  grievanceParts: Record<'war' | 'capture' | 'shared' | 'other' | 'decay', T10>;
  captured: Record<CityId, T10>;
  denounced: Turn | null;
  openBorders: boolean;
  promises: PromiseRecord[];
  untrustworthyUntil: Turn | null;
  cooldowns: Record<string, Turn>;
  troopsOnBorder: number;
  massingWarned: Turn | null;
  attitudeHistory: number[];
}
export interface AttitudeModifier {
  key: AttitudeModifierId;
  value: T10;
  decayPerTurn: T10;
  expires: Turn | null;
  since: Turn;
}
export interface PromiseRecord {
  kind: PromiseKindId;
  made: Turn;
  until: Turn;
  state: 'active' | 'kept' | 'broken';
}
export interface Proposal {
  id: ProposalId;
  from: CivId;
  to: CivId;
  terms: ProposalTerms;
  turn: Turn;
}
export interface Deal {
  id: DealId;
  a: CivId;
  b: CivId;
  items: {
    from: CivId;
    item: DealItem;
  }[];
  start: Turn;
  end: Turn;
  missingTurns: Record<CivId, number>;
  origin: 'trade' | 'gift' | 'peace' | 'demand';
}
export type DealItem =
  | {
      kind: 'gold';
      amount: T10;
    }
  | {
      kind: 'goldPerTurn';
      amount: T10;
    }
  | {
      kind: 'resource';
      resource: ResourceId;
    }
  | {
      kind: 'openBorders';
    }
  | {
      kind: 'city';
      city: CityId;
    };
export type ProposalTerms =
  | {
      kind: 'deal';
      give: DealItem[];
      take: DealItem[];
    }
  | {
      kind: 'peace';
      give: DealItem[];
      take: DealItem[];
    }
  | {
      kind: 'friendship';
    }
  | {
      kind: 'defensivePact';
    }
  | {
      kind: 'alliance';
    }
  | {
      kind: 'jointWar';
      target: CivId;
      give: DealItem[];
    }
  | {
      kind: 'promise';
      promise: PromiseKindId;
    }
  | {
      kind: 'demand';
      take: DealItem[];
    };
