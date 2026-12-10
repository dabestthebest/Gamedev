import { expect, test } from 'vitest';
import { tradeView } from '#ai/tradeView.ts';
import { planTrader, routeScore } from '#ai/trader.ts';
import { createBitset, encodeBitset } from '#core/bitset.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { breakdownPart, breakdown } from '#rules/tiles/selectors.ts';
import { routeOptions } from '#rules/trade/selectors.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture(sea = false, wheel = true) {
  const { state, ctx, units, tiles } = makeState([sea ? 'gA~.~.~HgXgB' : 'gAg.g.gHgXgB'], {
    units: {
      A: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.trader' },
      ],
      B: { owner: 1, type: 'unit.settler' },
    },
  });
  const settler = (civ: number) =>
    Object.values(state.units).find((unit) => unit.owner === civ && unit.type === 'unit.settler')!
      .id;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: settler(0) }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: settler(1) }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  const trader = Object.values(state.units).find(({ type }) => type === 'unit.trader')!;
  const from = state.map.tiles[tiles.A!]!.city!;
  const to = state.map.tiles[tiles.B!]!.city!;
  trader.homeCity = from;
  if (wheel)
    state.tech.civs[0] = {
      known: sea ? ['tech.the_wheel', 'tech.shipbuilding'] : ['tech.the_wheel'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      lifetime: 0,
      lastScience: 0,
      futureTechs: 0,
    };
  state.diplomacy.pairs['0:1'] = {
    met: 1,
    status: 'peace',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  };
  const district = (tile: number, type: 'dist.harbor' | 'dist.campus') => {
    state.map.tiles[tile]!.owner = 1;
    state.map.tiles[tile]!.city = to;
    state.districts.byTile[tile] = {
      tile,
      city: to,
      type,
      builtAs: type,
      complete: true,
      progress: 0,
      cost: 0,
      pillaged: false,
      hp: 0,
      strikeTurn: null,
      buildings: [],
    };
  };
  if (sea) district(tiles.H!, 'dist.harbor');
  district(tiles.X!, 'dist.campus');
  ctx.cache.visible.set(0, new Set());
  state.civs[0]!.explored = encodeBitset(createBitset(state.map.tiles.length));
  const all = [...state.map.tiles.keys()];
  transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, 0, all), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  return {
    state,
    ctx,
    from,
    to,
    trader,
    tiles,
    units,
    options: () => routeOptions(state, ctx, 0, trader.id),
    view: () => tradeView(state, 0, trader.id, ctx),
  };
}

test('WP-070e-AC2 WP-070e-AC6 AI-040 AI-740: hidden border changes cannot alter remembered paths', () => {
  const { state, ctx, tiles, options } = fixture();
  const before = options();
  expect(before).toHaveLength(1);
  state.map.tiles[tiles.H!]!.owner = state.civs.find(({ kind }) => kind === 'barbarian')!.id;
  expect(options()).toEqual(before);
  ctx.cache.visible.get(0)!.add(tiles.H!);
  expect(options()).toEqual([]);
});

test('WP-070e-AC3 AI-040 AI-740: a remembered Harbor stays usable in planning until its loss is visible', () => {
  const { state, ctx, tiles, options } = fixture(true);
  const before = options();
  expect(before[0]?.path).toContain(tiles.H);
  delete state.districts.byTile[tiles.H!];
  expect(options()).toEqual(before);
  ctx.cache.visible.get(0)!.add(tiles.H!);
  expect(options()).toEqual([]);
});

test('WP-070e-AC4 AI-040 AI-740: destination ownership and districts use remembered data', () => {
  const { state, ctx, tiles, to, options } = fixture();
  const before = options();
  expect(before[0]).toMatchObject({
    destination: to,
    owner: 1,
    yields: { science: { total: 10 } },
  });
  delete state.districts.byTile[tiles.X!];
  expect(options()).toEqual(before);
  ctx.cache.visible.get(0)!.add(tiles.X!);
  expect(options()[0]?.yields.science.total).toBe(0);
  const barbarian = state.civs.find(({ kind }) => kind === 'barbarian')!.id;
  state.cities[to]!.owner = barbarian;
  state.map.tiles[tiles.B!]!.owner = barbarian;
  expect(options()[0]?.owner).toBe(1);
  ctx.cache.visible.get(0)!.add(tiles.B!);
  expect(options()).toEqual([]);
});

test('WP-070e-AC5 AI-740 TRADE-420: the planner respects capacity and route locks without writes', () => {
  const empty = fixture(false, false);
  expect(empty.options()).toEqual([]);
  const { state, from, to, trader, view } = fixture();
  const before = structuredClone(state);
  expect(planTrader(view(), 0, trader.id)).toEqual([
    { type: 'StartTradeRoute', civ: 0, unit: trader.id, destination: to },
  ]);
  expect(state).toEqual(before);
  state.trade.routes[99] = {
    id: 99,
    owner: 0,
    trader: trader.id,
    origin: from,
    destination: to,
    path: [...state.map.tiles.keys()],
    started: 1,
    lockedUntil: 11,
    pathPos: 0,
    dir: 1,
  };
  const locked = view();
  expect(
    planTrader(
      {
        ...locked,
        options() {
          throw new Error('locked route searched');
        },
      },
      0,
      trader.id,
    ),
  ).toEqual([]);
});

test('WP-070e-AC1 AI-740: focused international yields outscore a road-connected domestic route', () => {
  const { view, options } = fixture();
  const option = options()[0]!;
  const base = view();
  const focused = { ...base, focus: 'science' as const, withoutRoad: () => false };
  const yields = (food: number, production: number, gold: number, science: number) =>
    Object.fromEntries(
      Object.entries({ food, production, gold, science }).map(([kind, value]) => [
        kind,
        breakdown('T10', [breakdownPart('test', value)]),
      ]),
    ) as typeof option.yields;
  const domestic = { ...option, owner: 0, population: 6, yields: yields(30, 20, 0, 0) };
  const international = { ...option, yields: yields(0, 0, 70, 10) };
  expect(routeScore(focused, 0, domestic)).toBe(600_000);
  expect(routeScore(focused, 0, international)).toBe(925_000);
  expect(routeScore({ ...focused, withoutRoad: () => true }, 0, domestic)).toBe(900_000);
});
