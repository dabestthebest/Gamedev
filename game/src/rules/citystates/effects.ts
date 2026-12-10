import { hasRuleset, policyEffects } from '#rules/culture/effects.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { ActiveEffect, Condition, Effect, EffectProvider } from '#rules/effects/types.ts';
import { atWar } from '#rules/movement/zoc.ts';
import type { CivId } from '#rules/state/ids.ts';
import { civEra, resourceVisible } from '#rules/tech/selectors.ts';
import { resourcesOf } from '#rules/tiles/resources.ts';
import { countCityStates, envoyBenefit, envoyTiers } from './envoys.ts';
import { suzerainOf } from './suzerain.ts';

export function suzerainCivCondition(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  { kind, params }: Condition,
) {
  const rules = ctx.rules;
  if (kind === 'civ.noMajorWar')
    return conditionEvaluators['civ.noMajorWar'](
      state.civs.some(
        (seat) =>
          seat.kind === 'major' && seat.alive && seat.id !== civ && atWar(state, civ, seat.id),
      ),
    );
  if (kind === 'civ.eraAtLeast')
    return conditionEvaluators['civ.eraAtLeast'](
      Number(rules.records[civEra(state, ctx, civ)]?.eraIndex),
      Number(rules.records[String(params.era)]?.eraIndex),
    );
  return true;
}

export const envoyMilitaryClasses = ['unitLand', 'unitNaval'];

export const suzerainEffects: EffectProvider = (state, ctx, target) => {
  if (!hasRuleset(ctx.rules)) return [];
  const { rules } = ctx;
  const civ =
    target.kind === 'city'
      ? state.cities[target.city]?.owner
      : target.kind === 'unit'
        ? state.units[target.unit]?.owner
        : target.civ;
  if (
    civ === undefined ||
    !state.civs[civ]?.alive ||
    (target.kind === 'tile' && state.map.tiles[target.tile]?.owner !== civ)
  )
    return [];
  const entries: ActiveEffect[] = [];
  for (const { id } of state.civs) {
    if (suzerainOf(state, id) !== civ) continue;
    const record = state.cityStates.states[id]!;
    const source = { kind: 'cityState' as const, id: record.type, civ: id, city: null };
    for (const effect of (rules.cityStates?.[record.type]?.effects ?? []) as readonly Effect[]) {
      if (target.kind === 'city' && effect.scope !== 'allCities') continue;
      if (target.kind === 'unit' && effect.scope !== 'units') continue;
      if (target.kind === 'tile' && !effect.when.some(({ kind }) => kind === 'tile.terrain'))
        continue;
      if (target.kind === 'civ' && (effect.scope !== 'civ' || effect.when.length)) continue;
      const resolved = ['civ.noMajorWar', 'civ.eraAtLeast', 'tile.terrain'];
      if (
        effect.when.some(({ kind, params }) => {
          if (!suzerainCivCondition(state, ctx as RulesContext<Ruleset>, civ, { kind, params }))
            return true;
          return (
            kind === 'tile.terrain' &&
            target.kind === 'tile' &&
            !conditionEvaluators['tile.terrain'](
              state.map.tiles[target.tile]!.terrain,
              String(params.terrain),
            )
          );
        })
      )
        continue;
      const when = effect.when.filter(({ kind }) => !resolved.includes(kind));
      entries.push({ effect: { ...effect, when }, source });
    }
    if (target.kind !== 'civ') continue;
    entries.push({
      effect: {
        kind: 'vision.grant',
        scope: 'civ',
        params: { giver: id, extent: 'territory' },
        when: [],
      },
      source,
    });
    const counts = resourcesOf(state, ctx as RulesContext<Ruleset>, id);
    for (const [resource, amount] of Object.entries(counts)) {
      if (!amount) continue;
      const category = rules.records[resource]?.class;
      const count =
        category === 'luxury'
          ? 1
          : category === 'strategic' &&
              resourceVisible(state, rules, resource as Parameters<typeof resourceVisible>[2], civ)
            ? amount
            : 0;
      if (count)
        entries.push({
          effect: { kind: 'resource.copy', scope: 'civ', params: { resource, count }, when: [] },
          source,
        });
    }
  }
  return entries;
};

export const envoyEffects: EffectProvider = (state, ctx, target) => {
  if (target.kind !== 'city' || !hasRuleset(ctx.rules)) return [];
  const city = state.cities[target.city];
  if (!city || state.civs[city.owner]?.kind !== 'major') return [];
  const { rules } = ctx;
  const civ = city.owner;
  const capital = state.civs[civ]?.capital === city.id;
  const districts = activeDistricts(state, rules, city.id);
  const entries: ActiveEffect[] = [];
  for (const { id } of state.civs) {
    const record = state.cityStates.states[id];
    if (!record) continue;
    const tiers = envoyTiers(state, rules, civ, id);
    if (!tiers) continue;
    const benefit = envoyBenefit(rules, record.type);
    if (!benefit) continue;
    const district = districts.some(
      ({ type }) => baseDistrictType(rules, type) === benefit.district,
    );
    for (const applies of [capital, district, district].slice(0, tiers)) {
      if (!applies) continue;
      entries.push({
        effect: {
          kind: 'yield.flat',
          scope: 'thisCity',
          params: { yield: benefit.yield, amount: benefit.amount },
          when: benefit.unitsOnly
            ? [{ kind: 'city.producing', params: { classes: envoyMilitaryClasses } }]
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
