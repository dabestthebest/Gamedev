import type { Ruleset } from '#data/ruleset.ts';
import { hasRuleset } from '#rules/culture/effects.ts';
import type { ActiveEffect, EffectProvider } from '#rules/effects/types.ts';
import type { CityId } from '#rules/state/ids.ts';
import type { GameState } from '#rules/_generated/registry.ts';

export function loyaltyLevel(state: Readonly<GameState>, rules: Ruleset, id: CityId) {
  const city = state.cities[id];
  const record = state.loyalty.cities[id];
  if (!city || !record || state.civs[city.owner]?.kind !== 'major') return null;
  const loy = rules.constants.LOY!;
  if (record.value >= loy.LOYALTY_LEVEL_LOYAL_MIN!) return 'loyal';
  if (record.value >= loy.LOYALTY_LEVEL_WAVERING_MIN!) return 'wavering';
  if (record.value >= loy.LOYALTY_LEVEL_DISLOYAL_MIN!) return 'disloyal';
  return 'defiant';
}

export const loyaltyEffects: EffectProvider = (state, ctx, target) => {
  if (target.kind !== 'city' || !hasRuleset(ctx.rules)) return [];
  const id = loyaltyLevel(state, ctx.rules, target.city);
  if (id === null || id === 'loyal') return [];
  const loy = ctx.rules.constants.LOY!;
  const level = id.toUpperCase();
  const source = {
    kind: 'loyalty',
    id,
    civ: state.cities[target.city]!.owner,
    city: target.city,
  } as const;
  const rates = ['production', 'gold', 'science', 'culture', 'faith'].map(
    (yieldKind): ActiveEffect => ({
      source,
      effect: {
        kind: 'yield.pct',
        scope: 'thisCity',
        params: { yield: yieldKind, pct: loy[`LOYALTY_YIELD_PCT_${level}`]! },
        when: [],
      },
    }),
  );
  rates.push({
    source,
    effect: {
      kind: 'loyalty.growthPct',
      scope: 'thisCity',
      params: { pct: loy[`LOYALTY_GROWTH_PCT_${level}`]! },
      when: [],
    },
  });
  return rates;
};
