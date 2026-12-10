import type { Ruleset } from '#data/ruleset.ts';
import { activeDistricts, baseDistrictType } from '#rules/districts/selectors.ts';
import { conditionEvaluators } from '#rules/effects/_generated/kinds.ts';
import type { Effect, EffectProvider, EffectSourceKind } from '#rules/effects/types.ts';

export function hasRuleset(rules: unknown): rules is Ruleset {
  return (
    typeof rules === 'object' &&
    rules !== null &&
    'records' in rules &&
    'order' in rules &&
    'constants' in rules &&
    'version' in rules &&
    'hash' in rules
  );
}

export const policyEffects: EffectProvider = (state, ctx, target) =>
  policyEffectsWithGarrison(state, ctx, target);

export function policyEffectsWithGarrison(
  state: Parameters<EffectProvider>[0],
  ctx: Parameters<EffectProvider>[1],
  target: Parameters<EffectProvider>[2],
  garrisoned?: boolean,
): ReturnType<EffectProvider> {
  if (target.kind === 'tile') return [];
  const city = target.kind === 'city' ? state.cities[target.city] : undefined;
  const civ =
    target.kind === 'civ'
      ? target.civ
      : (city?.owner ?? (target.kind === 'unit' ? state.units[target.unit]?.owner : undefined));
  const pool = civ === undefined ? undefined : state.culture.civs[civ];
  if (!pool || civ === undefined) return [];
  const { rules } = ctx;
  if (!hasRuleset(rules)) return [];
  let districtTypes: string[] | undefined;
  const matches = (effect: Effect) => {
    const applies =
      target.kind === 'civ'
        ? effect.scope === 'civ'
        : target.kind === 'unit'
          ? effect.scope === 'units'
          : effect.scope === 'allCities' ||
            (effect.scope === 'capital' && city?.id === state.civs[civ]?.capital);
    return (
      applies &&
      effect.when.every(({ kind, params }) => {
        if (!city) return false;
        if (kind === 'city.garrisoned')
          return garrisoned ?? conditionEvaluators['city.garrisoned'](state, rules, city);
        if (kind === 'city.acquired')
          return (
            Array.isArray(params.in) &&
            conditionEvaluators['city.acquired'](city.acquired, params.in)
          );
        if (kind !== 'hasDistrict' || typeof params.district !== 'string') return false;
        districtTypes ??= activeDistricts(state, rules, city.id).flatMap(({ type }) => [
          type,
          baseDistrictType(rules, type),
        ]);
        return conditionEvaluators.hasDistrict({ district: params.district }, districtTypes);
      })
    );
  };
  const from = (id: string, kind: EffectSourceKind, effects: unknown) =>
    ((effects ?? []) as readonly Effect[]).filter(matches).map((effect) => ({
      effect: { ...effect, when: [] },
      source: { kind, id, civ, city: null },
    }));
  return [
    ...pool.policies.flatMap((id) => from(id, 'policy', rules.records[id]?.effects)),
    ...pool.treesCompleted.flatMap((id) => {
      const finisher = rules.records[id]?.finisher as { effects?: readonly Effect[] } | undefined;
      return from(id, 'policyTree', finisher?.effects);
    }),
  ];
}
