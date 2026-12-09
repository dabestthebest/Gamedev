import type { GameState } from '#rules/_generated/registry.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { projectProduction } from '#rules/districts/projects.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, PolicyId } from '#rules/state/ids.ts';
import {
  canAdopt,
  civEraIndex,
  empireCulture,
  eligibility,
  policyCost,
  validatePolicy,
} from './policies.ts';

export { canAdopt, policyCost } from './policies.ts';
export { greatWorkSlotFor, greatWorksIn, slotsIn } from './greatWorks.ts';

export function policyStates(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  return ((ctx.rules.order.pol ?? []) as readonly PolicyId[]).map((policy) => {
    const result = validatePolicy(state, ctx, civ, policy);
    return {
      policy,
      state: result.ok
        ? 'adoptable'
        : result.reason === 'ERR_POL_ADOPTED'
          ? 'adopted'
          : result.reason,
    };
  });
}

export function turnsToNextPolicy(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
) {
  if (canAdopt(state, ctx, civ)) return 0;
  const seat = state.civs[civ];
  if (!seat?.alive || seat.kind !== 'major') return null;
  const era = civEraIndex(state, ctx.rules, civ);
  if (
    !((ctx.rules.order.pol ?? []) as readonly PolicyId[]).some(
      (id) => eligibility(state, ctx.rules, civ, id, era).ok,
    )
  )
    return null;
  const { income, cities } = cultureIncome(state, ctx, civ);
  if (income <= 0) return null;
  const remaining =
    policyCost(state, ctx, civ, cities).total - (state.culture.civs[civ]?.culture ?? 0);
  return Math.ceil(remaining / income);
}

export function cultureIncome(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  let culture = 0;
  let faith = 0;
  for (const city of cities) {
    const yields = cityYields(state, ctx, city);
    culture += yields.culture.total;
    faith += yields.faith.total;
  }
  return { income: empireCulture(state, ctx, civ, culture, faith).total, cities: cities.length };
}

export function cultureVictoryProgress(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
) {
  const id = 'proj.utopia';
  const project = ctx.rules.records[id];
  if (
    typeof project?.requiresPolicies !== 'number' ||
    typeof project.requiresEraIndex !== 'number' ||
    typeof project.baseCost !== 'number'
  )
    return null;
  const cost = project.baseCost;
  const cities = Object.values(state.cities).filter(({ owner }) => owner === civ);
  const isUtopia = (item: (typeof cities)[number]['queue'][number]) =>
    item.kind === 'project' && item.id === id;
  const key = `project:${id}`;
  const city =
    cities.find(({ queue }) => queue.some(isUtopia)) ??
    cities.find(({ progress }) => Object.hasOwn(progress, key));
  const progress = city?.progress[key] ?? 0;
  const production =
    city?.queue[0] && isUtopia(city.queue[0])
      ? projectProduction(state, ctx, city, id, cityYields(state, ctx, city).production.total)
      : 0;
  return {
    policies: state.culture.civs[civ]?.policies.length ?? 0,
    required: project.requiresPolicies,
    eraMet: civEraIndex(state, ctx.rules, civ) >= project.requiresEraIndex,
    utopia: city
      ? {
          city: city.id,
          progress,
          cost,
          turnsLeft: production > 0 ? Math.ceil((cost - progress) / production) : null,
        }
      : null,
  };
}
