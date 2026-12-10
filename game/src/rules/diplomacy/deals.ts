import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import { addGold } from '#rules/engine/treasury.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { allocateId } from '#rules/state/allocate.ts';
import type { CivId } from '#rules/state/ids.ts';
import { runningDeals } from '#rules/tiles/resources.ts';
import { canGrantBorders, canOfferResource, netIncome } from './dealItems.ts';
import { atWar, friends, isMet, viewOf } from './selectors.ts';
import type { Deal, DealItem, ProposalTerms } from './slice.ts';

export type DealTerms = Extract<ProposalTerms, { kind: 'deal' }>;
const livingMajor = (state: Readonly<GameState>, id: CivId) =>
  state.civs[id]?.alive && state.civs[id]?.kind === 'major';

export function remainingGpt(state: Readonly<GameState>, ctx: RulesContext<Ruleset>, civ: CivId) {
  const dip = ctx.rules.constants.DIP!;
  const cap = state.civs[civ]?.isHuman ? dip.GPT_CAP_HUMAN_PCT! : dip.GPT_CAP_AI_PCT!;
  const outgoing = runningDeals(state)
    .flatMap(({ items }) => items)
    .reduce(
      (sum, { from, item }) =>
        sum + (from === civ && item.kind === 'goldPerTurn' ? item.amount : 0),
      0,
    );
  return Math.max(0, 10 * Math.floor((netIncome(state, ctx, civ) * cap) / 100) - outgoing);
}

const goldItem = (item: DealItem) => item.kind === 'gold' || item.kind === 'goldPerTurn';
const mixedDurations = (a: readonly DealItem[], b: readonly DealItem[]) =>
  a.some(({ kind }) => kind === 'gold') && b.some(({ kind }) => kind !== 'gold' && kind !== 'city');

export function validateDeal(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  from: CivId,
  to: CivId,
  { give, take }: DealTerms,
) {
  if (from === to || !livingMajor(state, from) || !livingMajor(state, to))
    return 'ERR_DIP_NOT_MAJOR';
  if (!isMet(state, from, to)) return 'ERR_DIP_NOT_MET';
  if (atWar(state, from, to)) return 'ERR_DIP_AT_WAR';
  if (!give.length && !take.length) return 'ERR_DIP_ITEM_UNAVAILABLE';
  if (give.length && take.length && give.every(goldItem) && take.every(goldItem))
    return 'ERR_DIP_GOLD_FOR_GOLD';
  if (
    take.length &&
    !friends(state, from, to) &&
    (mixedDurations(give, take) || mixedDurations(take, give))
  )
    return 'ERR_DIP_LUMP_NEEDS_FRIENDSHIP';
  for (const [giver, receiver, items] of [
    [from, to, give],
    [to, from, take],
  ] as const) {
    const seen = new Set<string>();
    for (const item of items) {
      if (item.kind === 'city') return 'ERR_DIP_CITY_NOT_TRADABLE';
      const key = item.kind === 'resource' ? item.resource : item.kind;
      if (seen.has(key)) return 'ERR_DIP_ITEM_UNAVAILABLE';
      seen.add(key);
      if (item.kind === 'resource') {
        if (!canOfferResource(state, ctx, giver, item.resource)) return 'ERR_DIP_ITEM_UNAVAILABLE';
      } else if (item.kind === 'openBorders') {
        if (!canGrantBorders(state, giver, receiver)) return 'ERR_DIP_ITEM_UNAVAILABLE';
      } else {
        if (!Number.isSafeInteger(item.amount) || item.amount <= 0)
          return 'ERR_DIP_ITEM_UNAVAILABLE';
        if (item.kind === 'gold' && item.amount > state.civs[giver]!.gold)
          return 'ERR_DIP_ITEM_UNAVAILABLE';
        if (item.kind === 'goldPerTurn' && item.amount > remainingGpt(state, ctx, giver))
          return 'ERR_DIP_GPT_CAP';
      }
    }
  }
  return null;
}

export function concludeDeal(
  state: GameState,
  ctx: RulesContext<Ruleset>,
  a: CivId,
  b: CivId,
  { give, take }: DealTerms,
  origin: Deal['origin'] = take.length ? 'trade' : 'gift',
) {
  const id = allocateId(state.meta);
  const items = [
    ...give.map((item) => ({ from: a, item })),
    ...take.map((item) => ({ from: b, item })),
  ];
  for (const { from, item } of items) {
    const to = from === a ? b : a;
    if (item.kind === 'gold') {
      addGold(state, ctx, from, -item.amount, 'deal');
      addGold(state, ctx, to, item.amount, 'deal');
    } else if (item.kind === 'openBorders') viewOf(state, from, to)!.openBorders = true;
  }
  const start = state.meta.turn;
  if (items.some(({ item }) => item.kind !== 'gold'))
    state.diplomacy.deals[id] = {
      id,
      a,
      b,
      items,
      start,
      end: start + ctx.rules.constants.DIP!.DEAL_TURNS!,
      missingTurns: { [a]: 0, [b]: 0 },
      origin,
    };
  ctx.emit({ type: 'DealConcluded', deal: id, a, b }, { civs: [a, b], tiles: [], global: false });
}
