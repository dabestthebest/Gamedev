import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, validateCommand } from '#rules/api.ts';
import { addPair, pairKey, settleContact } from '#rules/diplomacy/contact.ts';
import { dealSuggest } from '#rules/diplomacy/dealSuggest.ts';
import { dealValue } from '#rules/diplomacy/dealValue.ts';
import type { DealTerms } from '#rules/diplomacy/deals.ts';
import { deliverDeals, expireDeals } from '#rules/diplomacy/delivery.ts';
import { viewOf } from '#rules/diplomacy/selectors.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

const silk = { kind: 'resource', resource: 'res.silk' } as const;
const lump = (amount: number) => ({ kind: 'gold' as const, amount });
const gpt = (amount: number) => ({ kind: 'goldPerTurn' as const, amount });
const command = (give: DealTerms['give'], take: DealTerms['take'] = [], civ = 0) => ({
  type: 'Propose' as const,
  civ,
  to: 1 - civ,
  terms: { kind: 'deal' as const, give, take },
});

function fixture() {
  const setup = makeState(['g.g.g.'], {
    turn: 60,
    gold: { 0: 100, 1: 100 },
    civs: [{ civType: 'civ.rome', human: true }, { civType: 'civ.korea' }],
  });
  const { state, ctx } = setup;
  const step = (run: typeof settleContact) =>
    transact(state, ctx, SYSTEMS, (active) => run(state, active), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
  step(settleContact);
  addPair(state, pairKey(0, 1)).met = 60;
  const prior = ctx.providedEffects;
  ctx.providedEffects = (s, active, target) => [
    ...(prior?.(s, active, target) ?? []),
    ...(target.kind === 'civ'
      ? [
          {
            source: { kind: 'belief' as const, id: 'belief.test', civ: target.civ, city: null },
            effect: {
              kind: 'yield.flat',
              scope: 'civ' as const,
              params: { yield: 'gold', amount: 120 },
              when: [],
            },
          },
        ]
      : []),
  ];
  Object.assign(state.map.tiles[0]!, {
    owner: 0,
    resource: silk.resource,
    improvement: 'imp.plantation',
  });
  return { ...setup, step };
}

test('WP-109-AC1 DIP-630 DIP-700: mixed payment records delivery and expires at the round step', () => {
  const { state, ctx, step } = fixture();
  const result = applyCommand(state, command([silk], [gpt(30)]), ctx);
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ProposalAnswered', accepted: true }),
    ]),
  });
  expect(Object.values(state.diplomacy.deals)).toMatchObject([
    {
      origin: 'trade',
      start: 60,
      end: 80,
      items: [
        { from: 0, item: silk },
        { from: 1, item: gpt(30) },
      ],
    },
  ]);
  step(deliverDeals);
  expect(state.civs.slice(0, 2).map(({ gold }) => gold)).toEqual([1030, 970]);
  state.meta.turn = 79;
  expect(step(expireDeals)).toContainEqual(
    expect.objectContaining({ type: 'DealEnded', cause: 'expired' }),
  );
  expect(state.diplomacy.deals).toEqual({});
});

test('WP-109-AC2 ARCH-410 DIP-630 DIP-640 DIP-650: gifts answer and transfer immediately', () => {
  const { state, ctx } = fixture();
  expect(validateCommand(state, command([silk], [lump(600)]), ctx)).toMatchObject({
    reason: 'ERR_DIP_LUMP_NEEDS_FRIENDSHIP',
  });
  const result = applyCommand(state, command([lump(500)]), ctx);
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ProposalAnswered', accepted: true }),
      expect.objectContaining({ type: 'DealConcluded' }),
    ]),
  });
  expect(state.civs.map(({ gold }) => gold).slice(0, 2)).toEqual([500, 1500]);
  expect(state.diplomacy.proposals).toEqual({});
  expect(state.diplomacy.deals).toEqual({});
});

test('WP-109-AC3 DIP-660 DIP-670: gold-only swaps and already-committed income are refused', () => {
  const { state, ctx } = fixture();
  expect(validateCommand(state, command([lump(500)], [gpt(30)]), ctx)).toMatchObject({
    reason: 'ERR_DIP_GOLD_FOR_GOLD',
  });
  state.diplomacy.deals[100] = {
    id: 100,
    a: 0,
    b: 1,
    items: [{ from: 1, item: gpt(40) }],
    start: 59,
    end: 79,
    missingTurns: {},
    origin: 'peace',
  };
  state.meta.activeCiv = 1;
  expect(validateCommand(state, command([gpt(30)], [], 1), ctx)).toMatchObject({
    reason: 'ERR_DIP_GPT_CAP',
  });
  expect(validateCommand(state, command([gpt(20)], [], 1), ctx)).toMatchObject({ ok: true });
});

test('WP-109-AC4 DIP-710 DIP-720 DIP-730: human acceptance revalidates the pending deal', () => {
  const { state, ctx } = fixture();
  state.meta.activeCiv = 1;
  expect(applyCommand(state, command([lump(30)], [], 1), ctx)).toMatchObject({ ok: true });
  const [proposal] = Object.values(state.diplomacy.proposals);
  state.meta.activeCiv = 0;
  state.civs[1]!.gold = 0;
  const answer = { type: 'RespondProposal', civ: 0, proposal: proposal!.id } as const;
  expect(validateCommand(state, { ...answer, accept: true }, ctx)).toMatchObject({
    reason: 'ERR_DIP_ITEM_UNAVAILABLE',
  });
  expect(applyCommand(state, { ...answer, accept: false }, ctx)).toMatchObject({ ok: true });
  expect(viewOf(state, 1, 0)!.cooldowns['decline:gift']).toBe(80);
  expect(state.diplomacy.deals).toEqual({});
});

test('WP-109-AC5 DIP-730 DIP-740 DIP-750 DIP-770: neutral valuation and additive suggestions', () => {
  const { state, ctx } = fixture();
  const terms = command([silk], [gpt(40)]).terms;
  expect(dealValue(state, ctx, 1, 0, terms)).toMatchObject({
    receive: 720,
    give: 800,
    required: 880,
    accept: false,
    gap: 160,
    reason: 'DIP_REJECT_VALUE',
  });
  expect(dealValue(state, ctx, 1, 0, command([silk], [gpt(30)]).terms)).toMatchObject({
    receive: 720,
    give: 600,
    required: 660,
    accept: true,
    gap: 0,
  });
  const offer = command([], [gpt(30)]).terms;
  expect(dealSuggest(state, ctx, 1, 0, offer, 'want')).toEqual({ ...offer, give: [silk] });
  viewOf(state, 1, 0)!.untrustworthyUntil = 80;
  expect(dealValue(state, ctx, 1, 0, terms).receive).toBe(0);
});

test('WP-109-AC6 DIP-780: the human valuation uses markup 100 and greed zero', () => {
  const { state, ctx } = fixture();
  const terms = command([gpt(40)], [silk], 1).terms;
  expect(dealValue(state, ctx, 0, 1, terms)).toMatchObject({ give: 2160, required: 2160 });
  state.meta.activeCiv = 1;
  expect(validateCommand(state, command([gpt(40)], [silk], 1), ctx)).toMatchObject({
    reason: 'ERR_DIP_AI_GATE',
  });
});
