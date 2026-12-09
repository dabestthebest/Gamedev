import { int } from '#core/rng.ts';
import type { RngState } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, TechId } from '#rules/state/ids.ts';
import { completeTech } from './completion.ts';
import { researchCost, techRow } from './selectors.ts';

const noEureka = new Set([
  'tech.pottery',
  'tech.mining',
  'tech.animal_husbandry',
  'tech.future_tech',
]);

export function randomEurekaPool(
  state: Readonly<GameState>,
  rules: Ruleset,
  civ: CivId,
  era: number,
) {
  const research = state.tech.civs[civ];
  if (!research) return [];
  const maxEra = era + (rules.constants.TECH?.RANDOM_EUREKA_ERA_SPAN ?? 1);
  return ((rules.order.tech ?? []) as readonly TechId[])
    .flatMap((id) => {
      const tech = techRow(rules, id);
      if (!tech || noEureka.has(id) || research.known.includes(id) || id in research.boosted)
        return [];
      const index = rules.records[tech.era]?.eraIndex;
      return typeof index === 'number' && index >= era && index <= maxEra ? [tech] : [];
    })
    .sort((a, b) => a.col - b.col || a.row - b.row);
}

export function grantVillageEureka(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  era: number,
  rng: RngState,
) {
  const research = state.tech.civs[civ]!;
  const { TECH } = ctx.rules.constants;
  const scope = { tiles: [], civs: [civ], global: false };
  const pool = randomEurekaPool(state, ctx.rules, civ, era);
  if (pool.length) {
    const row = pool[int(rng, 0, pool.length - 1)]!;
    const { id } = row;
    const bonus = (ctx.providedEffects?.(state, ctx, { kind: 'civ', civ }) ?? []).reduce(
      (total, { effect }) =>
        total +
        (effect.kind === 'eureka.pct' &&
        !effect.when.length &&
        typeof effect.params.pct === 'number'
          ? effect.params.pct
          : 0),
      0,
    );
    research.boosted[id] = Math.min(
      TECH?.EUREKA_PERCENT_MAX ?? 50,
      (TECH?.EUREKA_PERCENT ?? 30) + bonus,
    );
    ctx.emit({ type: 'EurekaTriggered', civ, tech: id, cause: 'village' }, scope);
    const cost = researchCost(state, ctx.rules, civ, id)!;
    const progress = research.progress[id] ?? 0;
    if (progress >= cost) {
      const cap = Math.max((TECH?.OVERFLOW_TURNS ?? 5) * research.lastScience, cost);
      research.overflow = Math.min(research.overflow + progress - cost, cap);
      completeTech(state, ctx, civ, row, 'eureka');
    }
    return;
  }
  const amount = randomEurekaFallback(state, ctx.rules, civ);
  research.overflow += amount;
  ctx.emit({ type: 'ResearchGranted', civ, amount, cause: 'village' }, scope);
}

export function randomEurekaFallback(state: Readonly<GameState>, rules: Ruleset, civ: CivId) {
  const research = state.tech.civs[civ]!;
  const { TECH } = rules.constants;
  const costs = ((rules.order.tech ?? []) as readonly TechId[]).flatMap((id) => {
    const tech = techRow(rules, id);
    return tech && !research.known.includes(id) ? [tech.cost] : [];
  });
  const base = costs.length
    ? Math.min(...costs)
    : Math.floor(
        ((TECH?.FUTURE_TECH_BASE_COST ?? 1110) *
          10 *
          (100 + (TECH?.FUTURE_TECH_STEP_PERCENT ?? 10) * research.futureTechs)) /
          100,
      );
  return Math.floor((base * (TECH?.EUREKA_FALLBACK_PERCENT ?? 30)) / 100);
}
