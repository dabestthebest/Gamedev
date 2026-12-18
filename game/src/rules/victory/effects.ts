import type { Ruleset } from '#data/ruleset.ts';
import type { EffectProvider } from '#rules/effects/types.ts';
import { difficultyRow } from '#rules/engine/difficulty.ts';

function hasDifficulties(rules: unknown): rules is Pick<Ruleset, 'difficulties'> {
  return typeof rules === 'object' && rules !== null && 'difficulties' in rules;
}

export const difficultyEffects: EffectProvider = (state, { rules }, target) => {
  if (target.kind !== 'city' && target.kind !== 'civ') return [];
  if (!hasDifficulties(rules)) return [];
  const city = target.kind === 'city' ? state.cities[target.city] : undefined;
  const civ = target.kind === 'civ' ? target.civ : city?.owner;
  if (civ === undefined || state.civs[civ]?.kind !== 'major') return [];
  const { id, effects } = difficultyRow(state, { rules });
  return effects
    .filter(({ scope }) => scope === (target.kind === 'city' ? 'allCities' : 'civ'))
    .map((effect) => ({ effect, source: { kind: 'difficulty', id, civ, city: null } }));
};
