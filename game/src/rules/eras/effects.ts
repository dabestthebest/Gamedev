import type { Ruleset } from '#data/ruleset.ts';
import type { ActiveEffect, Effect, EffectProvider } from '#rules/effects/types.ts';
import { ageLoyaltyPct } from './selectors.ts';

export const eraEffects: EffectProvider = (state, ctx, target) => {
  if (typeof ctx.rules !== 'object' || ctx.rules === null || !('constants' in ctx.rules)) return [];
  const rules = ctx.rules as Ruleset;
  const civ =
    target.kind === 'civ'
      ? target.civ
      : target.kind === 'city'
        ? state.cities[target.city]?.owner
        : target.kind === 'unit'
          ? state.units[target.unit]?.owner
          : undefined;
  if (civ === undefined || !state.civs[civ]?.alive || state.civs[civ]?.kind !== 'major') return [];
  const data = state.eras.civs[civ];
  if (!data) return [];
  const effects: ActiveEffect[] = [];
  const { ERA } = rules.constants;
  const add = (
    source: 'age' | 'dedication',
    id: string,
    kind: string,
    scope: Effect['scope'],
    params: Effect['params'],
    when: Effect['when'] = [],
  ) => {
    effects.push({
      source: { kind: source, id, civ, city: null },
      effect: { kind, scope, params, when },
    });
  };
  if (target.kind === 'civ' && data.age !== 'normal')
    add('age', data.age, 'loyalty.pressurePct', 'civ', {
      pct: ageLoyaltyPct(state, { ...ctx, rules }, civ) - 100,
    });
  if (data.dedicationChoice || (data.age !== 'golden' && data.age !== 'heroic')) return effects;
  for (const id of data.dedications) {
    const grant = (
      kind: string,
      scope: Effect['scope'],
      params: Effect['params'],
      when?: Effect['when'],
    ) => add('dedication', id, kind, scope, params, when);
    if (id === 'ded.monumentality') {
      const items = ['unit.settler', 'unit.builder'];
      if (target.kind === 'city') {
        grant('purchase.allow', 'allCities', { currency: 'faith', items });
        for (const currency of ['gold', 'faith'])
          grant('cost.pct', 'allCities', {
            class: 'unitCivilian',
            item: items,
            currency,
            pct: -(ERA?.MONUMENTALITY_DISCOUNT_PCT ?? 20),
          });
      }
      if (target.kind === 'unit')
        grant('moves.flat', 'units', {
          amount: ERA?.MONUMENTALITY_BUILDER_MOVES ?? 4,
          units: ['unit.builder'],
        });
    } else if (id === 'ded.free_inquiry') {
      if (target.kind === 'civ')
        grant('eureka.pct', 'civ', { pct: ERA?.FREE_INQUIRY_EUREKA_BONUS ?? 10 });
      if (target.kind === 'city')
        for (const district of ['dist.commercial_hub', 'dist.harbor'])
          grant('yield.fromAdjacency', 'allCities', {
            yield: 'science',
            district,
            pct: ERA?.FREE_INQUIRY_ADJ_PCT ?? 100,
          });
    } else if (id === 'ded.reform_the_coinage' && target.kind === 'civ') {
      grant('tradeRoute.plunderImmune', 'civ', { where: 'everywhere' });
      grant('tradeRoute.yield', 'civ', {
        routeKind: 'international',
        yield: 'gold',
        amount: ERA?.COINAGE_GOLD_PER_DISTRICT ?? 20,
        per: 'destSpecialtyDistrict',
      });
    } else if (id === 'ded.to_arms') {
      if (target.kind === 'city')
        for (const cls of ['unitLand', 'unitNaval'])
          grant('production.pct', 'allCities', {
            class: cls,
            pct: ERA?.TO_ARMS_PRODUCTION_PCT ?? 15,
          });
      if (target.kind === 'unit')
        grant('combat.strength', 'units', { amount: ERA?.TO_ARMS_CITY_ATTACK_CS ?? 5 }, [
          { kind: 'combat.role', params: { is: 'attack' } },
          { kind: 'combat.opponentKind', params: { in: ['city'] } },
        ]);
    }
  }
  return effects;
};
