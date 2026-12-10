import type { Ruleset } from '#data/ruleset.ts';
import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { CivId } from '#rules/state/ids.ts';
import { resourceDelivered, resourcesOf, runningDeals } from '#rules/tiles/resources.ts';
import { applyAttitudeModifier } from './attitude.ts';
import { viewOf } from './selectors.ts';
import type { Deal } from './slice.ts';

type Cause = Extract<GameEvent, { type: 'DealEnded' }>['cause'];

export function dealClosure(
  deal: Deal,
  turn: number,
  dealTurns: number,
  cause: Cause,
  breaker: CivId,
  gold: number,
) {
  const other = deal.a === breaker ? deal.b : deal.a;
  let refund = 0;
  if (deal.end <= turn) return { other, refund, brokeDeal: false };
  for (const { from, item } of deal.items)
    if (from === other && item.kind === 'gold')
      refund += Math.min(gold - refund, Math.floor((item.amount * (deal.end - turn)) / dealTurns));
  const breach =
    cause === 'broken' ||
    ((cause === 'war' || cause === 'denounced') &&
      (deal.origin === 'trade' || deal.origin === 'peace'));
  const brokeDeal =
    breach &&
    deal.items.some(
      ({ from, item }) => from === breaker && item.kind !== 'gold' && item.kind !== 'city',
    );
  return { other, refund, brokeDeal };
}

export function endDeal(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  deal: Deal,
  cause: Cause,
  breaker?: CivId,
) {
  const dip = ctx.rules.constants.DIP!;
  const { a, b, id } = deal;
  if (breaker !== undefined) {
    const { other, refund, brokeDeal } = dealClosure(
      deal,
      state.meta.turn,
      dip.DEAL_TURNS!,
      cause,
      breaker,
      state.civs[breaker]!.gold,
    );
    if (refund) {
      addGold(state, ctx, breaker, -refund, 'dealRefund');
      addGold(state, ctx, other, refund, 'dealRefund');
    }
    if (brokeDeal) {
      const view = viewOf(state, other, breaker);
      if (view) view.untrustworthyUntil = state.meta.turn + dip.UNTRUSTWORTHY_TURNS!;
      applyAttitudeModifier(state, ctx, other, breaker, 'attitude.broke_deal');
    }
  }
  delete state.diplomacy.deals[id];
  for (const { from, item } of deal.items) {
    if (item.kind !== 'openBorders') continue;
    const to = from === a ? b : a;
    const view = viewOf(state, from, to);
    if (view) view.openBorders = false;
    ctx.requestRelocation([to]);
  }
  ctx.emit(
    { type: 'DealEnded', deal: id, a, b, cause },
    { civs: [a, b], tiles: [], global: false },
  );
}

export function deliverDeals(state: GameState, ctx: RulesContext<Ruleset>) {
  const limit = ctx.rules.constants.DIP!.DELIVERY_MISS_TURNS!;
  const sources = new Map<CivId, ReturnType<typeof resourcesOf>>();
  const deals = runningDeals(state);
  for (const deal of deals) {
    const missed = new Set<CivId>();
    const shortGold = new Set<CivId>();
    for (const { from, item } of deal.items) {
      const to = from === deal.a ? deal.b : deal.a;
      if (item.kind === 'goldPerTurn') {
        const amount = Math.min(item.amount, state.civs[from]!.gold);
        addGold(state, ctx, from, -amount, 'deal');
        addGold(state, ctx, to, amount, 'deal');
        if (amount < item.amount) {
          missed.add(from);
          shortGold.add(from);
        }
      } else if (item.kind === 'resource') {
        const own = sources.get(from) ?? resourcesOf(state, ctx, from);
        sources.set(from, own);
        if (!resourceDelivered(deals, deal.id, from, item.resource, own[item.resource] ?? 0))
          missed.add(from);
      }
    }
    const failed = [deal.a, deal.b]
      .sort((a, b) => a - b)
      .filter((civ) => {
        const count = missed.has(civ) ? (deal.missingTurns[civ] ?? 0) + 1 : 0;
        deal.missingTurns[civ] = count;
        return count >= limit;
      });
    const breaker = failed.find((civ) => shortGold.has(civ));
    if (breaker !== undefined) endDeal(state, ctx, deal, 'broken', breaker);
    else if (failed.length) endDeal(state, ctx, deal, 'resourceLost', failed[0]);
  }
}

export function expireDeals(state: GameState, ctx: RulesContext<Ruleset>) {
  for (const deal of Object.values(state.diplomacy.deals))
    if (deal.end <= state.meta.turn + 1) endDeal(state, ctx, deal, 'expired');
}
