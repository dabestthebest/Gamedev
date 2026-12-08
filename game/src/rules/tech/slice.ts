import type { Pct, T10 } from '#core/types.ts';
import type { CivId, TechId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['tech'] as const;

export interface TechSlice {
  civs: Record<CivId, CivTech>;
}
export interface CivTech {
  known: TechId[];
  queue: TechId[];
  progress: Record<TechId, T10>;
  boosted: Record<TechId, Pct>;
  overflow: T10;
  futureTechs: number;
  lifetime: T10;
  lastScience: T10;
}
