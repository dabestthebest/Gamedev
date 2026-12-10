import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, validateCommand } from '#rules/api.ts';
import { settleContact } from '#rules/diplomacy/contact.ts';
import { denouncementBlocks } from '#rules/diplomacy/denounce.ts';
import { grantsPassage, pairOf, viewOf } from '#rules/diplomacy/selectors.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

const friendship = { since: 50, until: 65, noticeBy: 1 };
const command = { type: 'Denounce', civ: 0, target: 1 } as const;

function fixture() {
  const { state, ctx } = makeState(['g.g.g.'], {
    turn: 62,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
  });
  transact(state, ctx, SYSTEMS, (active) => settleContact(state, active), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  for (const [a, b] of [
    [0, 1],
    [0, 2],
    [1, 2],
  ] as const)
    pairOf(state, a, b)!.met = 55;
  return { state, ctx };
}

test('WP-108a-AC1 DIP-480: refuses unmet, wartime, treaty, and repeated denunciations', () => {
  const { state, ctx } = fixture();
  const pair = pairOf(state, 0, 1)!;
  pair.met = null;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_NOT_MET' });
  pair.met = 55;
  pair.status = 'war';
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_AT_WAR' });
  pair.status = 'peace';
  pair.friendship = friendship;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_TREATY_ACTIVE' });
  pair.friendship = null;
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_ALREADY' });
});

test('WP-108a-AC2 DIP-490: removes trade and its passage, but preserves peace terms', () => {
  const { state, ctx } = fixture();
  pairOf(state, 1, 2)!.friendship = friendship;
  const shared = { a: 0, b: 1, start: 60, end: 80, missingTurns: {} };
  state.diplomacy.deals[7] = {
    ...shared,
    id: 7,
    origin: 'peace',
    items: [{ from: 0, item: { kind: 'openBorders' } }],
  };
  state.diplomacy.deals[9] = {
    ...shared,
    id: 9,
    origin: 'trade',
    items: [
      { from: 1, item: { kind: 'openBorders' } },
      { from: 0, item: { kind: 'goldPerTurn', amount: 30 } },
    ],
  };
  viewOf(state, 0, 1)!.openBorders = viewOf(state, 1, 0)!.openBorders = true;
  state.diplomacy.proposals[10] = {
    id: 10,
    from: 1,
    to: 0,
    turn: 62,
    terms: { kind: 'friendship' },
  };
  const result = applyCommand(state, command, ctx);
  if (!result.ok) throw Error(result.reason);
  expect(
    result.events.filter(({ type }) => type === 'DealEnded' || type === 'Denounced'),
  ).toMatchObject([
    { type: 'DealEnded', cause: 'denounced', deal: 9 },
    { type: 'Denounced', by: 0, target: 1 },
  ]);
  expect(Object.keys(state.diplomacy.deals)).toEqual(['7']);
  expect(state.diplomacy.proposals[10]).toBeUndefined();
  expect(grantsPassage(state, 0, 1)).toBe(true);
  expect(grantsPassage(state, 1, 0)).toBe(false);
  expect(viewOf(state, 1, 0)).toMatchObject({ grievances: 100, untrustworthyUntil: 102 });
  expect(viewOf(state, 2, 0)!.modifiers).toContainEqual(
    expect.objectContaining({
      key: 'attitude.denounced_friend',
      value: -50,
    }),
  );
});

test('WP-108a-AC3 DIP-500: only gifts and peace bypass the bidirectional proposal gate', () => {
  const { state, ctx } = fixture();
  viewOf(state, 1, 0)!.denounced = state.meta.turn;
  const gift = { kind: 'deal' as const, give: [{ kind: 'gold' as const, amount: 30 }], take: [] };
  const trade = { ...gift, take: [{ kind: 'goldPerTurn' as const, amount: 10 }] };
  const propose = (terms: typeof gift | typeof trade) =>
    validateCommand(state, { type: 'Propose', civ: 0, to: 1, terms }, ctx);
  expect(propose(trade)).toMatchObject({ reason: 'ERR_DIP_DENOUNCED' });
  expect(propose(gift)).toMatchObject({ reason: 'ERR_ENGINE_UNIMPLEMENTED_COMMAND' });
  expect(denouncementBlocks(state, ctx.rules, 0, 1, { kind: 'peace', give: [], take: [] })).toBe(
    false,
  );
  expect(denouncementBlocks(state, ctx.rules, 1, 0, { kind: 'friendship' })).toBe(true);
});
