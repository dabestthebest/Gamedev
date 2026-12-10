import { hasRuleset, policyEffects } from '#rules/culture/effects.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { ActiveEffect, EffectProvider } from '#rules/effects/types.ts';
import { countCityStates, envoyTiers } from './envoys.ts';

export const envoyEffects: EffectProvider = (state, ctx, target) => {
  if (target.kind !== 'city' || !hasRuleset(ctx.rules)) return [];
  const city = state.cities[target.city];
  if (!city || state.civs[city.owner]?.kind !== 'major') return [];
  const { rules } = ctx;
  const civ = city.owner;
  const capital = state.civs[civ]?.capital === city.id;
  const cs = rules.constants.CS!;
  const districts = activeDistricts(state, rules, city.id);
  const entries: ActiveEffect[] = [];
  for (const { id } of state.civs) {
    const record = state.cityStates.states[id];
    if (!record) continue;
    const tiers = envoyTiers(state, rules, civ, id);
    if (!tiers) continue;
    const type = rules.cityStates?.[record.type]?.type;
    const row = typeof type === 'string' ? rules.cityStateKinds?.[type] : undefined;
    if (!row || typeof row.tierAmount !== 'string' || typeof row.tierYield !== 'string') continue;
    const district = districts.some(({ type }) => baseDistrictType(rules, type) === row.district);
    for (const applies of [capital, district, district].slice(0, tiers)) {
      if (!applies) continue;
      entries.push({
        effect: {
          kind: 'yield.flat',
          scope: 'thisCity',
          params: { yield: row.tierYield, amount: cs[row.tierAmount]! },
          when: row.unitsOnly
            ? [{ kind: 'city.producing', params: { classes: ['unitLand', 'unitNaval'] } }]
            : [],
        },
        source: { kind: 'cityState', id: record.type, civ: id, city: null },
      });
    }
  }
  for (const { effect, source } of policyEffects(state, ctx, target)) {
    const { amount, minEnvoys, yield: kind } = effect.params;
    if (
      effect.kind !== 'yield.perCityState' ||
      typeof amount !== 'number' ||
      typeof minEnvoys !== 'number' ||
      typeof kind !== 'string'
    )
      continue;
    const value = effectAppliers['yield.perCityState'](
      amount,
      countCityStates(state, civ, minEnvoys, false),
    );
    if (value)
      entries.push({
        effect: {
          kind: 'yield.flat',
          scope: 'thisCity',
          params: { yield: kind, amount: value },
          when: [],
        },
        source,
      });
  }
  return entries;
};
