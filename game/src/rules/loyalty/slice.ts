import type { T10, Turn } from '#core/types.ts';
import type { CityId, CivId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['loyalty'] as const;

export interface LoyaltySlice {
  cities: Record<
    CityId,
    {
      value: T10;
      lastDelta: T10;
    }
  >;
  joinOffers: Record<CityId, CivId>;
  barred: Record<CityId, CivId[]>;
  revolted: Record<
    CityId,
    {
      turn: Turn;
      from: CivId;
    }
  >;
}
