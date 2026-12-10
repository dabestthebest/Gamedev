import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { settleContact } from '#rules/diplomacy/contact.ts';
import { validatePeace } from '#rules/diplomacy/peace.ts';
import { evaluatePeace, peaceSuggest } from '#rules/diplomacy/peaceValue.ts';
import { pairOf, viewOf } from '#rules/diplomacy/selectors.ts';
import type { Deal } from '#rules/diplomacy/slice.ts';
import { transact } from '#rules/engine/transaction.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture(turn = 53, warrior = false) {
  const { state, ctx, units, tiles } = makeState(['gAgBg.g.g.g.g.g.'], {
    turn,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
    units: warrior ? { B: { owner: 2, type: 'unit.warrior' } } : {},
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
    pairOf(state, a, b)!.met = 1;
  return { state, ctx, units, tiles };
}

test('WP-107a-AC1 DIP-410 DIP-430: peace is gated and creates a new declaration lock', () => {
  const { state, ctx } = fixture();
  const war = { type: 'DeclareWar', civ: 0, target: 1 } as const;
  const proposal = {
    type: 'Propose',
    civ: 0,
    to: 1,
    terms: { kind: 'peace', give: [], take: [] },
  } as const;
  expect(applyCommand(state, war, ctx).ok).toBe(true);
  const peace = () =>
    applyCommand(state, { ...proposal, terms: { ...proposal.terms, give: [], take: [] } }, ctx);
  state.meta.turn = 57;
  expect(peace()).toMatchObject({ ok: false, reason: 'ERR_DIP_MIN_WAR' });
  state.meta.turn = 58;
  const result = peace();
  expect(result.ok).toBe(true);
  if (!result.ok) return;
  expect(
    result.events
      .filter((event) => ['ProposalMade', 'ProposalAnswered', 'PeaceMade'].includes(event.type))
      .map((event) => event.type),
  ).toEqual(['ProposalMade', 'ProposalAnswered', 'PeaceMade']);
  expect(pairOf(state, 0, 1)).toMatchObject({
    status: 'peace',
    war: null,
    lastPeaceTurn: 58,
    peaceTreatyUntil: 68,
  });
  expect(applyCommand(state, war, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIP_PEACE_TREATY',
  });
});

const terms = (
  give: Deal['items'][number]['item'][] = [],
  take: Deal['items'][number]['item'][] = [],
) => ({ kind: 'peace' as const, give, take });

test('WP-107a-AC2 DIP-420: peace caps each side and refuses an ineligible city', () => {
  const { state, ctx } = fixture();
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  state.meta.turn = 58;
  state.civs[0]!.gold = 1000;
  expect(validatePeace(state, ctx, 0, 1, terms([{ kind: 'gold', amount: 500 }]))).toBeNull();
  expect(validatePeace(state, ctx, 0, 1, terms([{ kind: 'gold', amount: 501 }]))).toBe(
    'ERR_DIP_ITEM_UNAVAILABLE',
  );
  expect(validatePeace(state, ctx, 0, 1, terms([{ kind: 'goldPerTurn', amount: 10 }]))).toBe(
    'ERR_DIP_ITEM_UNAVAILABLE',
  );
  expect(validatePeace(state, ctx, 0, 1, terms([{ kind: 'city', city: 999 }]))).toBe(
    'ERR_DIP_CITY_NOT_TRADABLE',
  );
});

test('WP-107a-AC3 DIP-440 DIP-450: a reparations winner demands value until stalemate', () => {
  const { state, ctx } = fixture();
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  pairOf(state, 0, 1)!.war!.points[1] = 10;
  state.civs[0]!.gold = 1000;
  state.meta.turn = 58;
  expect(evaluatePeace(state, ctx, 1, 0, terms())).toBe('DIP_REJECT_PEACE_TERMS');
  expect(evaluatePeace(state, ctx, 1, 0, terms([], [{ kind: 'gold', amount: 500 }]))).toBeNull();
  state.meta.turn = 61;
  expect(evaluatePeace(state, ctx, 1, 0, terms())).toBeNull();
});

test('WP-107a-AC4 DIP-460: a suggestion retains offered items and adds lump gold first', () => {
  const { state, ctx } = fixture();
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  pairOf(state, 0, 1)!.war!.points[0] = 5;
  state.civs[1]!.gold = 1000;
  state.meta.turn = 58;
  const initial = terms([{ kind: 'gold', amount: 10 }]);
  expect(peaceSuggest(state, ctx, 0, 1, 'want', initial)).toEqual(
    terms(initial.give, [{ kind: 'gold', amount: 260 }]),
  );
  expect(initial.take).toEqual([]);
});

function deal(
  state: ReturnType<typeof fixture>['state'],
  id: number,
  b: number,
  items: Deal['items'],
) {
  return (state.diplomacy.deals[id] = {
    id,
    a: 0,
    b,
    items,
    origin: 'trade',
    start: 50,
    end: 70,
    missingTurns: { 0: 0, [b]: 0 },
  });
}
function round(state: ReturnType<typeof fixture>['state'], ctx: ReturnType<typeof fixture>['ctx']) {
  const civ = state.civs.findLast((seat) => seat.alive)!.id;
  state.meta.activeCiv = civ;
  state.meta.phase = 'ai';
  const result = applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx);
  if (!result.ok) throw Error(result.reason);
  return result.events;
}

test('WP-107a-AC5 DIP-680: sources and partial payments are delivered in deal ID order', () => {
  const { state, ctx } = fixture();
  const source = state.map.tiles[0]!;
  Object.assign(source, { owner: 0, resource: 'res.silk', improvement: 'imp.plantation' });
  const items: Deal['items'] = [
    { from: 0, item: { kind: 'resource', resource: 'res.silk' } },
    { from: 0, item: { kind: 'goldPerTurn', amount: 50 } },
  ];
  const second = deal(state, 9, 2, items);
  const first = deal(state, 7, 1, items);
  state.civs[0]!.gold = 60;
  expect([0, 1, 2].map((civ) => availableCopies(state, ctx, civ)['res.silk'])).toEqual([0, 1, 0]);
  round(state, ctx);
  expect(state.civs.slice(1, 3).map((civ) => civ.gold)).toEqual([50, 10]);
  expect([first.missingTurns[0], second.missingTurns[0]]).toEqual([0, 1]);
  Object.assign(state.map.tiles[1]!, {
    owner: 0,
    resource: 'res.silk',
    improvement: 'imp.plantation',
  });
  state.civs[0]!.gold = 100;
  round(state, ctx);
  expect(second.missingTurns[0]).toBe(0);
});

test('WP-107a-AC6 DIP-690 DIP-700: a war refund is prorated; expiry revokes passage', () => {
  const { state, ctx, units, tiles } = fixture(60, true);
  deal(state, 7, 1, [
    { from: 0, item: { kind: 'openBorders' } },
    { from: 1, item: { kind: 'gold', amount: 640 } },
  ]);
  state.civs[0]!.gold = 1000;
  const result = applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx);
  if (!result.ok) throw Error(result.reason);
  expect(state.civs[0]!.gold).toBe(680);
  expect(state.civs[1]!.gold).toBe(320);
  expect(viewOf(state, 1, 0)!.untrustworthyUntil).toBe(100);
  expect(result.events).toContainEqual(
    expect.objectContaining({ type: 'DealEnded', deal: 7, cause: 'war' }),
  );
  deal(state, 8, 2, [{ from: 0, item: { kind: 'openBorders' } }]);
  viewOf(state, 0, 2)!.openBorders = true;
  state.map.tiles[tiles.B!]!.owner = 0;
  state.meta.turn = 69;
  const events = round(state, ctx);
  expect(viewOf(state, 0, 2)!.openBorders).toBe(false);
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'DealEnded', deal: 8, cause: 'expired' }),
  );
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'UnitMoved', unit: units.B, cause: 'expelled' }),
  );
});
