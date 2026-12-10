import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId, ResourceId } from '#rules/state/ids.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { resourceValue } from './dealItems.ts';
import { dealValue } from './dealValue.ts';
import { remainingGpt, validateDeal } from './deals.ts';
import type { DealTerms } from './deals.ts';
import type { DealItem } from './slice.ts';

export function dealSuggest(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  evaluator: CivId,
  proposer: CivId,
  terms: DealTerms,
  mode: 'want' | 'give',
): DealTerms | null {
  let offer = terms;
  const legal = (proposal: DealTerms) => !validateDeal(state, ctx, proposer, evaluator, proposal);
  const value = (proposal: DealTerms) => dealValue(state, ctx, evaluator, proposer, proposal);
  const accepted = (proposal: DealTerms) => legal(proposal) && value(proposal).accept;
  const want = mode === 'want';
  if (!want && !accepted(terms)) return null;
  if (want && accepted(terms)) return terms;
  const side = want ? 'give' : 'take';
  const giver = want ? proposer : evaluator;
  const receiver = want ? evaluator : proposer;
  const receiverCopies = availableCopies(state, ctx, receiver);
  const extend = (item: DealItem): DealTerms => ({ ...offer, [side]: [...offer[side], item] });
  for (const kind of ['luxury', 'strategic'] as const) {
    for (const resource of ([...(ctx.rules.order.res ?? [])] as ResourceId[]).sort()) {
      if (ctx.rules.records[resource]?.class !== kind) continue;
      if (
        kind === 'luxury'
          ? receiverCopies[resource]
          : resourceValue(state, ctx, receiver, resource, true) <= 0
      )
        continue;
      const next = extend({ kind: 'resource', resource });
      if (!legal(next)) continue;
      if (want) {
        if (value(next).accept) return next;
        if (value(next).receive > value(offer).receive) offer = next;
      } else if (value(next).accept) offer = next;
    }
  }
  if (want) {
    const next = extend({ kind: 'openBorders' });
    if (legal(next)) {
      if (value(next).accept) return next;
      if (value(next).receive > value(offer).receive) offer = next;
    }
  }
  for (const [kind, max] of [
    ['goldPerTurn', remainingGpt(state, ctx, giver)],
    ['gold', state.civs[giver]?.gold ?? 0],
  ] as const) {
    if (max < 1) continue;
    const candidate = (amount: number) => extend({ kind, amount });
    if (!legal(candidate(max))) continue;
    if (want && !accepted(candidate(max))) {
      if (value(candidate(max)).receive > value(offer).receive) offer = candidate(max);
      continue;
    }
    if (!want && !accepted(candidate(1))) continue;
    let lo = 1;
    let hi = max;
    while (lo < hi) {
      const mid = Math.floor((lo + hi + Number(!want)) / 2);
      if (want === accepted(candidate(mid))) hi = mid - Number(!want);
      else lo = mid + Number(want);
    }
    if (want) return candidate(lo);
    offer = candidate(lo);
  }
  return accepted(offer) ? offer : null;
}
