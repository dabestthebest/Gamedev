import type { Turn } from '#core/types.ts';
import type { CivId, DedicationId, EraId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['eras'] as const;

export interface ErasSlice {
  world: EraId;
  worldSince: Turn;
  countdown: {
    era: EraId;
    startsTurn: Turn;
  } | null;
  civs: Record<CivId, CivEra>;
  firsts: Record<MomentKey, [CivId, Turn][]>;
}
export type MomentKey = string;
export interface CivEra {
  score: number;
  carry: number;
  age: 'normal' | 'golden' | 'dark' | 'heroic';
  dedications: DedicationId[];
  dedicationChoice: number;
  once: MomentKey[];
  eraOnce: string[];
  turnCounts: {
    turn: Turn;
    counts: Record<string, number>;
  };
  tally: EraTally;
  lastTally: EraTally;
  darkBelow: number | null;
  goldenAt: number | null;
  ages: AgeRecord[];
}
export interface EraTally {
  districts: number;
  eurekas: number;
  routes: number;
  kills: number;
  captures: number;
}
export interface AgeRecord {
  era: EraId;
  age: 'normal' | 'golden' | 'dark' | 'heroic';
  turn: Turn;
  score: number | null;
  darkBelow: number | null;
  goldenAt: number | null;
}
