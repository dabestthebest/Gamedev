import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { completeTech } from './completion.ts';
import { randomEurekaFallback } from './eurekas.ts';
import { availableResearch, futureTech, researchCost, techRow } from './selectors.ts';

export function grantFreeTechs(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  civ: CivId,
  count: number,
) {
  const research = state.tech.civs[civ];
  if (!research) return;
  for (let i = 0; i < count; i++) {
    const next =
      research.queue[0] ??
      availableResearch(state, ctx.rules, civ)
        .filter((id) => id !== futureTech)
        .map((id) => techRow(ctx.rules, id)!)
        .sort((a, b) => a.cost - b.cost || a.col - b.col || a.row - b.row)[0]?.id;
    if (next === undefined || next === futureTech) {
      const amount = randomEurekaFallback(state, ctx.rules, civ);
      research.overflow += amount;
      ctx.emit(
        { type: 'ResearchGranted', civ, amount, cause: 'free' },
        { tiles: [], civs: [civ], global: false },
      );
      continue;
    }
    const cost = researchCost(state, ctx.rules, civ, next)!;
    const cap = Math.max(
      (ctx.rules.constants.TECH?.OVERFLOW_TURNS ?? 5) * research.lastScience,
      cost,
    );
    research.overflow = Math.min(research.overflow + (research.progress[next] ?? 0), cap);
    completeTech(state, ctx, civ, techRow(ctx.rules, next)!, 'free');
  }
}
