import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { createDerivedCache, transact } from '#rules/engine/transaction.ts';
import { tradeCapacity } from '#rules/trade/capacity.ts';
import { tradeDestination } from '#rules/trade/paths.ts';
import { traderNeedsOrders } from '#rules/trade/routes.ts';
import { routeOptions } from '#rules/trade/selectors.ts';
import { processRound } from '#rules/turn/order.ts';
import { createUnit } from '#rules/units/placement.ts';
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

test.each([true, false])(
  'WP-065-AC7 TRADE-330 TRADE-350: war invalidates leg searches and revalidates routes (detour: %s)',
  (detour) => {
    const { state, ctx, units, tiles } = makeState(
      ['gAg.g.gXg.g.gB', detour ? ' ' + 'g.'.repeat(7) : ' ' + 'm.'.repeat(7)],
      {
        units: {
          A: { owner: 0, type: 'unit.settler' },
          B: { owner: 0, type: 'unit.settler' },
        },
      },
    );
    for (const label of ['A', 'B'])
      expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units[label]! }, ctx).ok).toBe(
        true,
      );
    const origin = state.map.tiles[tiles.A!]!.city!;
    const destination = state.map.tiles[tiles.B!]!.city!;
    state.tech.civs[0] = {
      known: ['tech.the_wheel'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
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
    state.map.tiles[tiles.X!]!.owner = 1;
    let trader = -1;
    const allTiles = [...state.map.tiles.keys()];
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => {
        revealTiles(state, tx, 0, allTiles);
        trader = createUnit(state, tx, {
          owner: 0,
          type: 'unit.trader',
          tile: tiles.A!,
          homeCity: origin,
          cause: 'reward',
          charges: 0,
          xpBonusPct: 0,
          movesBonus: 0,
        })!;
      },
      { logged: new Set(), depthMax: 8, deliver: true },
    );
    ctx.cache.visible.set(0, new Set(allTiles));
    const cached = () => routeOptions(state, ctx, 0, trader);
    const fresh = () => {
      const cache = createDerivedCache();
      cache.visible = ctx.cache.visible;
      return routeOptions(state, { ...ctx, cache }, 0, trader);
    };
    expect(cached().find((option) => option.origin === origin)?.path).toContain(tiles.X);
    expect(cached()).toEqual(fresh());
    const start = applyCommand(
      state,
      { type: 'StartTradeRoute', civ: 0, unit: trader, destination },
      ctx,
    );
    expect(start.ok).toBe(true);
    const route = Object.values(state.trade.routes)[0]!;
    const { started, lockedUntil } = route;
    state.units[trader]!.tile = route.path[1]!;
    route.pathPos = 1;
    ctx.cache.visible.set(0, new Set(allTiles));
    expect(cached().find((option) => option.origin === destination)?.path).toContain(tiles.X);
    const events = transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => {
        state.diplomacy.pairs['0:1']!.status = 'war';
        tx.emit(
          {
            type: 'WarDeclared',
            aggressor: 1,
            target: 0,
            casusBelli: 'casus.surprise',
            joined: [],
            reason: null,
          },
          { tiles: [], civs: [0, 1], global: false },
        );
      },
      { logged: new Set(), depthMax: 8, deliver: true },
    );
    expect(state.units[trader]!.tile).toBe(tiles.A);
    if (detour) {
      expect(state.trade.routes[route.id]).toMatchObject({
        started,
        lockedUntil,
        pathPos: 0,
        dir: 1,
      });
      expect(route.path).not.toContain(tiles.X);
      expect(route.path).toHaveLength(8);
    } else {
      expect(state.trade.routes[route.id]).toBeUndefined();
      expect(events).toContainEqual(
        expect.objectContaining({
          type: 'TradeRouteEnded',
          route: route.id,
          owner: 0,
          origin,
          destination,
          cause: 'war',
          otherCiv: 1,
        }),
      );
    }
    expect(cached()).toEqual(fresh());
  },
);

test('WP-065-AC4 WP-065-AC5 TRADE-150 TRADE-170 TRADE-200 TRADE-210: idle Traders can rehome to a legal origin and capacity blocks additional starts', () => {
  const { state, ctx, cities } = corridor('gA' + 'g.'.repeat(5) + 'gB', ['A', 'B']);
  const [origin, destination] = cities as [number, number];
  const tile = state.cities[origin]!.tile;
  const traders: number[] = [];
  transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      for (let i = 0; i < 2; i++)
        traders.push(
          createUnit(state, tx, {
            owner: 0,
            type: 'unit.trader',
            tile,
            homeCity: origin,
            cause: 'reward',
            charges: 0,
            xpBonusPct: 0,
            movesBonus: 0,
          })!,
        );
    },
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  const [first, second] = traders as [number, number];
  const start = (unit: number, city: number) =>
    applyCommand(state, { type: 'StartTradeRoute', civ: 0, unit, destination: city }, ctx);
  expect(tradeCapacity(state, ctx, 0)).toBe(0);
  expect(start(first, destination)).toMatchObject({
    ok: false,
    reason: 'ERR_TRADE_CAPACITY',
    params: { used: 0, max: 0 },
  });
  state.tech.civs[0] = {
    known: ['tech.the_wheel'],
    queue: ['tech.pottery'],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect(tradeCapacity(state, ctx, 0)).toBe(1);
  const result = start(first, destination);
  if (!result.ok) throw new Error(result.reason);
  const route = Object.values(state.trade.routes)[0]!;
  expect(result.events).toContainEqual(
    expect.objectContaining({
      type: 'TradeRouteStarted',
      route: route.id,
      owner: 0,
      origin,
      destination,
    }),
  );
  expect(
    applyCommand(state, { type: 'CancelTradeRoute', civ: 0, route: route.id }, ctx),
  ).toMatchObject({
    ok: false,
    reason: 'ERR_TRADE_LOCKED',
    params: { turnsLeft: 10 },
  });
  expect(traderNeedsOrders(state, ctx, 0)).toEqual([]);
  state.districts.byTile[1] = {
    tile: 1,
    city: origin,
    type: 'dist.commercial_hub',
    builtAs: 'dist.commercial_hub',
    complete: true,
    progress: 0,
    cost: 1000,
    pillaged: true,
    hp: 100,
    strikeTurn: null,
    buildings: [],
  };
  expect(tradeCapacity(state, ctx, 0)).toBe(2);
  expect(start(second, destination)).toMatchObject({ ok: false, reason: 'ERR_TRADE_DUPLICATE' });
  expect(traderNeedsOrders(state, ctx, 0)).toEqual([second]);
  expect(
    applyCommand(state, { type: 'SetUnitOrder', civ: 0, unit: second, order: 'automate' }, ctx).ok,
  ).toBe(true);
  expect(traderNeedsOrders(state, ctx, 0)).toEqual([]);
  expect(
    applyCommand(state, { type: 'RehomeTrader', civ: 0, unit: second, city: destination }, ctx).ok,
  ).toBe(true);
  expect(state.units[second]).toMatchObject({
    homeCity: destination,
    tile: state.cities[destination]!.tile,
  });
  expect(start(second, origin).ok).toBe(true);
  expect(state.units[second]!.order).toEqual({ kind: 'automate' });
  expect(state.stats[0]?.['trade.routes_started']).toBe(2);
  delete state.districts.byTile[1];
  processRound(state, ctx, SYSTEMS, { trade: ROUND_STEPS.trade }, {});
  expect(Object.keys(state.trade.routes)).toHaveLength(2);
  state.map.tiles[4]!.relief = 'mountain';
  state.map.tiles[4]!.road = false;
  const events = processRound(state, ctx, SYSTEMS, { trade: ROUND_STEPS.trade }, {});
  expect(events.filter(({ type }) => type === 'TradeRouteEnded')).toMatchObject([
    { route: route.id, origin, destination, cause: 'cityLost', otherCiv: null },
    { origin: destination, destination: origin, cause: 'cityLost', otherCiv: null },
  ]);
  expect(Object.keys(state.trade.routes)).toHaveLength(0);
  expectInvariants(state, ctx);
});
