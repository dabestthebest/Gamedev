import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { resourcesOf } from '#rules/tiles/resources.ts';
import { militaryPower } from '#rules/units/selectors.ts';
import { canOfferResource } from './dealItems.ts';
import { atWar, friends, isMet, viewOf } from './selectors.ts';
import type { ProposalTerms } from './slice.ts';

type Demand = Extract<ProposalTerms, { kind: 'demand' }>;

const goldCap = (state: Readonly<GameState>, rules: Ruleset, to: CivId) =>
  10 * Math.floor(((state.civs[to]?.gold ?? 0) * rules.constants.DIP!.DEMAND_GOLD_MAX_PCT!) / 1000);

export function demandCandidates(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  to: CivId,
) {
  if (state.civs[to]?.kind !== 'major' || !state.civs[to]?.alive) return [];
  const gold = goldCap(state, ctx.rules, to);
  const terms: Demand[] =
    gold > 0 ? [{ kind: 'demand', take: [{ kind: 'gold', amount: gold }] }] : [];
  const resources = resourcesOf(state, ctx, to);
  for (const resource of Object.keys(resources) as (keyof typeof resources)[])
    if ((resources[resource] ?? 0) > 0 && ctx.rules.records[resource]?.class === 'luxury')
      terms.push({ kind: 'demand', take: [{ kind: 'resource', resource }] });
  return terms;
}

export function demandRefusal(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  terms: Demand,
  response: boolean,
) {
  if (
    from === to ||
    ![from, to].every((civ) => state.civs[civ]?.alive && state.civs[civ]?.kind === 'major')
  )
    return 'ERR_DIP_NOT_MAJOR';
  if (!isMet(state, from, to)) return 'ERR_DIP_NOT_MET';
  if (atWar(state, from, to)) return 'ERR_DIP_AT_WAR';
  if (friends(state, from, to)) return 'ERR_DIP_TREATY_ACTIVE';
  const { rules } = ctx;
  const dip = rules.constants.DIP!;
  const [item] = terms.take;
  const available =
    item?.kind === 'gold'
      ? Number.isSafeInteger(item.amount) &&
        item.amount > 0 &&
        item.amount <= goldCap(state, rules, to)
      : item?.kind === 'resource' &&
        rules.records[item.resource]?.class === 'luxury' &&
        canOfferResource(state, ctx, to, item.resource);
  if (terms.take.length !== 1 || !available) return 'ERR_DIP_ITEM_UNAVAILABLE';
  if (
    100 * militaryPower(state, rules, from) <
    dip.DEMAND_MIN_RATIO_PCT! * militaryPower(state, rules, to)
  )
    return 'ERR_DIP_STRENGTH';
  if (!response && (viewOf(state, from, to)?.cooldowns.demand ?? 0) > state.meta.turn)
    return 'ERR_DIP_COOLDOWN';
  return null;
}

export function evaluateDemand(state: Readonly<GameState>, rules: Ruleset, from: CivId, to: CivId) {
  return 100 * militaryPower(state, rules, from) >=
    rules.constants.DIP!.DEMAND_YIELD_RATIO_PCT! * militaryPower(state, rules, to)
    ? null
    : 'DIP_REJECT_STRENGTH';
}
