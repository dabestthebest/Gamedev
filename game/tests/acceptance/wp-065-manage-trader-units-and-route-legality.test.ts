import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { tradeDestination } from '#rules/trade/paths.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function corridor(row: string, labels: readonly string[]) {
  const fixture = makeState([row], {
    units: Object.fromEntries(labels.map((label) => [label, { owner: 0, type: 'unit.settler' }])),
  });
  const { state, ctx, tiles, units } = fixture;
  const cities = labels.map((label) => {
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units[label]! }, ctx).ok).toBe(
      true,
    );
    return state.map.tiles[tiles[label]!]!.city!;
  });
  transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, 0, [...state.map.tiles.keys()]), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  expectInvariants(state, ctx);
  return { ...fixture, cities };
}

test('WP-065-AC1 WP-065-AC6 TRADE-300 TRADE-310: Shipbuilding permits the eleven-point coastal path and ice blocks it', () => {
  const { state, ctx, cities } = corridor('gA' + '~.'.repeat(9) + 'gB', ['A', 'B']);
  const path = () => tradeDestination(state, ctx.rules, 0, cities[0]!, cities[1]!);
  expect(path()).toEqual({ ok: false, reason: 'ERR_TRADE_NO_PATH' });
  state.tech.civs[0] = {
    known: ['tech.shipbuilding'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const expected = {
    ok: true,
    path: Array.from({ length: 11 }, (_, i) => i),
    cost: 11,
    usesWater: true,
  };
  expect(path()).toEqual(expected);
  expect(path()).toEqual(expected);
  state.map.tiles[5]!.feature = 'feat.ice';
  expect(path()).toEqual({ ok: false, reason: 'ERR_TRADE_NO_PATH' });
});

test('WP-065-AC6 TRADE-300 TRADE-320 TRADE-330: a trading post relays an out-of-range leg but cannot bypass hostile tiles', () => {
  const { state, ctx, cities } = corridor('gA' + 'g.'.repeat(5) + 'gR' + 'g.'.repeat(5) + 'gB', [
    'A',
    'R',
    'B',
  ]);
  const [origin, relay, destination] = cities as [number, number, number];
  const path = () => tradeDestination(state, ctx.rules, 0, origin, destination);
  expect(tradeDestination(state, ctx.rules, 0, origin, origin)).toEqual({
    ok: false,
    reason: 'ERR_TRADE_SAME_CITY',
  });
  expect(path()).toEqual({
    ok: false,
    reason: 'ERR_TRADE_OUT_OF_RANGE',
    params: { needed: 24, range: 20 },
  });
  state.trade.posts[relay] = [0];
  expect(path()).toEqual({
    ok: true,
    path: Array.from({ length: 13 }, (_, i) => i),
    cost: 24,
    usesWater: false,
  });
  state.map.tiles[5]!.owner = state.civs.find(({ kind }) => kind === 'barbarian')!.id;
  expect(path()).toEqual({ ok: false, reason: 'ERR_TRADE_NO_PATH' });
});
