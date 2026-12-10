import { expect, test } from 'vitest';
import { applyCommand, hashState, tradableItems, validateCommand, warPreview } from '#rules/api.ts';
import { addPair, pairKey, settleContact } from '#rules/diplomacy/contact.ts';
import { viewOf } from '#rules/diplomacy/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const setup = makeState(['g.g.g.'], {
    turn: 60,
    gold: { 0: 100, 1: 80 },
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
  });
  settleContact(setup.state, setup.ctx);
  return setup;
}

test('WP-120d-AC1 UI-640: show inventories and limits only after contact', () => {
  const { state, ctx } = fixture();
  expect(tradableItems(state, ctx, 0, 1)).toBeNull();
  addPair(state, pairKey(0, 1)).met = 50;
  const before = hashState(state);
  const inventory = tradableItems(state, ctx, 0, 1)!;
  expect(inventory.give.treasury).toBe(1000);
  expect(inventory.take?.treasury).toBe(800);
  expect(inventory.give.items).toContainEqual({
    item: { kind: 'gold', amount: 10 },
    limit: 1000,
    reason: null,
  });
  expect(inventory.give.items).toContainEqual({
    item: { kind: 'openBorders' },
    limit: null,
    reason: 'ERR_DIP_ITEM_UNAVAILABLE',
  });
  expect(tradableItems(state, ctx, 0, 1, 'gift')?.take).toBeNull();
  expect(hashState(state)).toBe(before);
});

test('WP-120d-AC2 WP-120d-AC3 UI-650: forecast the actual declaration without changing the game', () => {
  const { state, ctx } = fixture();
  const command = { type: 'DeclareWar', civ: 0, target: 1 } as const;
  expect(warPreview(state, ctx, command)).toEqual(validateCommand(state, command, ctx));
  addPair(state, pairKey(0, 1)).met = 50;
  viewOf(state, 1, 0)!.promises.push({
    kind: 'promise.no_war',
    made: 50,
    until: 80,
    state: 'active',
  });
  const remaining = ctx.rules.constants.DIP!.DEAL_TURNS! / 2;
  state.diplomacy.deals[1] = {
    id: 1,
    a: 0,
    b: 1,
    origin: 'trade',
    start: 50,
    end: 60 + remaining,
    missingTurns: {},
    items: [
      { from: 1, item: { kind: 'gold', amount: 300 } },
      { from: 0, item: { kind: 'openBorders' } },
    ],
  };
  state.meta.nextId = 2;
  const before = hashState(state);
  const revision = ctx.cache.rev;
  const preview = warPreview(state, ctx, command);
  expect(warPreview(state, ctx, command)).toEqual(preview);
  expect(hashState(state)).toBe(before);
  expect(ctx.cache.rev).toBe(revision);
  if (!preview.ok) throw new Error(preview.reason);
  expect(preview.consequences).toMatchObject({
    casusBelli: 'casus.surprise',
    promises: [{ asker: 1, promise: 'promise.no_war' }],
    deals: [{ id: 1, other: 1, refund: 150, brokeDeal: true }],
    participants: [],
  });
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(viewOf(state, 1, 0)?.grievances).toBe(preview.consequences.consequences[0]?.grievances);
  expect(state.civs[0]?.gold).toBe(850);
});
