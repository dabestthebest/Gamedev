import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { updateAttitude } from '#rules/diplomacy/attitude.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { attitude, routesBetween } from '#rules/diplomacy/selectors.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { EventPayload, RulesContext } from '#rules/engine/types.ts';
import { pressureBreakdown } from '#rules/religion/pressure.ts';
import { routeYields } from '#rules/trade/yields.ts';
import { createUnit } from '#rules/units/placement.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const { state, ctx, units, tiles } = makeState(['gAg.g.gXg.gBg.g.g.gC', ' ' + 'g.'.repeat(10)], {
    seed: 'wp-119',
    turn: 60,
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      C: { owner: 0, type: 'unit.settler' },
      X: { owner: 1, type: 'unit.warrior' },
    },
  });
  type Context = RulesContext<typeof ctx.rules>;
  const transactStep = (run: (active: Context) => void) =>
    transact(state, ctx, SYSTEMS, run, { logged: new Set(), depthMax: 8, deliver: true });
  const emit = (payload: EventPayload) =>
    transactStep((active) => active.emit(payload, { tiles: [], civs: [], global: true }));
  for (const [label, civ] of [
    ['A', 0],
    ['B', 1],
    ['C', 0],
  ] as const) {
    state.meta.activeCiv = civ;
    const result = applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx);
    if (!result.ok) throw new Error(`${label}: ${result.reason}`);
  }
  transactStep((active) => revealTiles(state, active, 0, [...state.map.tiles.keys()]));
  const a = state.map.tiles[tiles.A!]!.city!;
  const b = state.map.tiles[tiles.B!]!.city!;
  const c = state.map.tiles[tiles.C!]!.city!;
  const pair = addPair(state, pairKey(0, 1));
  pair.met = 10;
  const seedRoute = (id: number, destination: number, path: number[], pathPos: number) => {
    const spec = {
      owner: 0,
      type: 'unit.trader',
      cause: 'purchased',
      tile: path[pathPos]!,
      charges: 0,
      xpBonusPct: 0,
      movesBonus: 0,
      homeCity: a,
    } as const;
    transactStep((active) => {
      const unit = createUnit(state, active, spec)!;
      state.trade.routes[id] = {
        id,
        owner: 0,
        trader: unit,
        origin: a,
        destination,
        path,
        started: 50,
        lockedUntil: 60,
        pathPos,
        dir: -1,
      };
    });
    return state.trade.routes[id]!;
  };
  return { state, ctx, units, tiles, pair, a, b, c, seedRoute, emit, transactStep };
}

test('WP-119-AC1 WP-119-AC2 WP-119-AC5 TRADE-700: war ends foreign routes before returning a domestic route to its origin and re-pathing', () => {
  const run = () => {
    const { state, tiles, pair, b, c, seedRoute, emit } = fixture();
    for (const tile of state.map.tiles) if (tile.owner === 1) tile.owner = null;
    state.map.tiles[tiles.B!]!.owner = 1;
    const domestic = seedRoute(1, c, [0, 1, 2, 3, 4, 14, 15, 6, 7, 8, 9], 3);
    const foreign = seedRoute(2, b, [0, 1, 2, 3, 4, 5], 4);
    state.map.tiles[3]!.owner = 1;
    pair.status = 'war';
    const events = emit({
      type: 'WarDeclared',
      aggressor: 1,
      target: 0,
      casusBelli: 'casus.surprise',
      joined: [],
      reason: null,
    });
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'TradeRouteEnded',
        route: foreign.id,
        cause: 'war',
        otherCiv: 1,
      }),
    );
    expect(events.findIndex(({ type }) => type === 'TradeRouteEnded')).toBeLessThan(
      events.findIndex((event) => event.type === 'UnitMoved' && event.unit === domestic.trader),
    );
    expect(state.units[foreign.trader]?.tile).toBe(tiles.A);
    expect(state.trade.routes[domestic.id]).toMatchObject({ started: 50, pathPos: 0, dir: 1 });
    expect(domestic.path).not.toContain(3);
    expect(state.units[domestic.trader]?.tile).toBe(tiles.A);
    return { hash: hashState(state), events };
  };
  expect(run()).toEqual(run());
});

test('WP-119-AC2 WP-119-AC6 TRADE-710 TRADE-720 TRADE-730: immunity only protects the Trader on its own territory', () => {
  const { state, ctx, pair, units, b, seedRoute, emit } = fixture();
  const route = seedRoute(1, b, [0, 1, 2, 3, 4, 5], 3);
  pair.status = 'war';
  const active = ctx.providedEffects!;
  ctx.providedEffects = (view, context, target) => [
    ...active(view, context, target),
    ...(target.kind === 'civ' && target.civ === 0
      ? [
          {
            effect: {
              kind: 'tradeRoute.plunderImmune',
              scope: 'civ' as const,
              params: { where: 'ownTerritory' },
              when: [],
            },
            source: {
              kind: 'policy' as const,
              id: 'pol.commerce_caravan_guilds',
              city: null,
              civ: 0,
            },
          },
        ]
      : []),
  ];
  const move = () =>
    emit({
      type: 'UnitMoved',
      unit: units.X!,
      owner: 1,
      path: [3],
      embarked: false,
      cause: 'advance',
    });
  const gold = state.civs[1]!.gold;
  state.map.tiles[3]!.owner = 0;
  expect(move().map(({ type }) => type)).toEqual(['UnitMoved']);
  expect(state.trade.routes[route.id]).toBe(route);
  state.map.tiles[3]!.owner = null;
  expect(move()).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ type: 'TraderPlundered', unit: route.trader, gold: 500 }),
      expect.objectContaining({ type: 'TradeRouteEnded', route: route.id, cause: 'traderLost' }),
    ]),
  );
  expect(state.units[route.trader]).toBeUndefined();
  expect(state.civs[1]!.gold).toBe(gold + 500);
  expect(state.stats[1]?.['trade.traders_plundered']).toBe(1);
});

test('WP-119-AC3 TRADE-740: spawning a hostile defender returns the Trader without plunder', () => {
  const { state, b, seedRoute, transactStep } = fixture();
  const route = seedRoute(1, b, [0, 1, 2, 3, 4, 5], 2);
  const owner = state.civs.find(({ kind }) => kind === 'freeCities')!.id;
  const events = transactStep((active) => {
    expect(
      createUnit(state, active, {
        owner,
        type: 'unit.warrior',
        cause: 'spawned',
        tile: 2,
        charges: 0,
        xpBonusPct: 0,
        movesBonus: 0,
        homeCity: null,
      }),
    ).not.toBeNull();
  });
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'UnitMoved',
      cause: 'route',
      unit: route.trader,
      path: [0],
    }),
  );
  expect(events.some(({ type }) => type === 'TraderPlundered' || type === 'TradeRouteEnded')).toBe(
    false,
  );
  expect(state.trade.routes[route.id]).toMatchObject({ pathPos: 0, dir: 1 });
  expect(state.units[route.trader]?.tile).toBe(0);
});

test('WP-119-AC1 WP-119-AC3 WP-119-AC4 TRADE-800 TRADE-810 TRADE-820 TRADE-830: a major route carries pressure both ways and contributes attitude and alliance points', () => {
  const { state, ctx, a, b, pair, seedRoute, transactStep } = fixture();
  const route = seedRoute(1, b, [0, 1, 2, 3, 4, 5], 0);
  pair.alliance = {
    since: 50,
    level: 1,
    points: 100,
    endsTurn: null,
    noticeBy: null,
    lastEurekaTurn: null,
  };
  for (const [city, religion] of [
    [a, 'religion.a'],
    [b, 'religion.b'],
  ] as const)
    state.religion.cities[city] = {
      pressure: { [religion]: 100 },
      followers: { [religion]: 1 },
      majority: religion,
      inquisitionReadyTurn: null,
      immuneUntil: null,
    };
  const routePressure = (city: number, religion: `religion.${string}`) =>
    pressureBreakdown(state, ctx, city)[religion]?.parts.filter(
      ({ label }) => label === 'BD_REL_ROUTE',
    ) ?? [];
  expect(routePressure(a, 'religion.b')).toMatchObject([
    { value: ctx.rules.constants.REL!.TRADE_ROUTE_PRESSURE },
  ]);
  expect(routePressure(b, 'religion.a')).toHaveLength(1);
  expect(routesBetween(state, 1, 0)).toBe(1);
  expect(routesBetween(state, 0, 0)).toBe(0);
  for (const [from, to] of [
    [0, 1],
    [1, 0],
  ] as const)
    expect(attitude(state, ctx.rules, from, to)?.lines).toContainEqual(
      expect.objectContaining({
        key: 'attitude.trade_routes',
        value: 20,
      }),
    );
  expect(routeYields(state, ctx, route).gold.parts).toContainEqual(
    expect.objectContaining({
      op: 'add',
      value: 20,
      source: expect.objectContaining({ kind: 'alliance' }),
    }),
  );
  transactStep((active) => updateAttitude(state, active));
  expect(pair.alliance.points).toBe(115);
  delete state.trade.routes[route.id];
  state.meta.turn++;
  transactStep((active) => updateAttitude(state, active));
  expect(pair.alliance.points).toBe(125);
  expect(routePressure(b, 'religion.a')).toEqual([]);
});
