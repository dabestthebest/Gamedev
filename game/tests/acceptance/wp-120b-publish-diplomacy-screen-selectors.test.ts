import { expect, test } from 'vitest';
import {
  attitude,
  dealSuggest,
  dealValue,
  hashState,
  peaceSuggest,
  relationship,
  warScore,
} from '#rules/api.ts';
import { addPair, pairKey, settleContact } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-120b-AC1 WP-120b-AC2 WP-120b-AC3 UI-620 UI-630 UI-640 UI-650: publish deterministic diplomacy reads', () => {
  const { state, ctx } = makeState(['g.g.g.'], {
    gold: { 0: 1000 },
    civs: [{ civType: 'civ.rome', human: true }, { civType: 'civ.korea' }],
  });
  settleContact(state, ctx);
  expect(relationship(state, ctx.rules, 0, 1)).toBeNull();
  expect(attitude(state, ctx.rules, 1, 0)).toBeNull();
  addPair(state, pairKey(0, 1)).met = state.meta.turn;
  const snapshot = hashState(state);
  expect(relationship(state, ctx.rules, 0, 1)).toMatchObject({ label: 'neutral' });
  expect(attitude(state, ctx.rules, 1, 0)).toMatchObject({ band: 'neutral', total: 0 });
  const gift = { kind: 'deal' as const, give: [{ kind: 'gold' as const, amount: 100 }], take: [] };
  expect(dealValue(state, ctx, 1, 0, gift)).toMatchObject({ receive: 100, accept: true });
  expect(dealSuggest(state, ctx, 1, 0, gift, 'want')).toEqual(gift);
  expect(warScore(state, ctx.rules, 0, 1)).toBe(0);
  expect(peaceSuggest(state, ctx, 0, 1, 'want')).toEqual({ kind: 'peace', give: [], take: [] });
  expect(hashState(state)).toBe(snapshot);
});
