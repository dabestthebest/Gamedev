import { expect, test } from 'vitest';
import { planCivTurn } from '#ai/plan.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, cityYields } from '#rules/api.ts';
import type { Effect } from '#rules/effects/types.ts';
import { transact } from '#rules/engine/transaction.ts';
import { routeYields } from '#rules/trade/yields.ts';
import { processRound } from '#rules/turn/order.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function runningTrade(
  fixture: ReturnType<typeof makeState>,
  destinationLabel: string,
  sea = false,
) {
  const { state, ctx, units, tiles } = fixture;
  for (const label of ['A', destinationLabel])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units[label]! }, ctx).ok).toBe(
      true,
    );
  const origin = state.map.tiles[tiles.A!]!.city!;
  const destination = state.map.tiles[tiles[destinationLabel]!]!.city!;
  transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, 0, [...state.map.tiles.keys()]), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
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
  expect(
    applyCommand(
      state,
      {
        type: 'PurchaseItem',
        civ: 0,
        city: origin,
        item: { kind: 'unit', id: 'unit.trader' },
        currency: 'gold',
      },
      ctx,
    ).ok,
  ).toBe(true);
  const trader = Object.values(state.units).find(({ type }) => type === 'unit.trader')!;
  expect(
    applyCommand(state, { type: 'StartTradeRoute', civ: 0, unit: trader.id, destination }, ctx).ok,
  ).toBe(true);
  const route = Object.values(state.trade.routes)[0]!;
  processRound(state, ctx, SYSTEMS, { trade: ROUND_STEPS.trade }, {});
  return { trader, route };
}

test('WP-066-AC3 TRADE-440 TRADE-710 UNIT-410: a ranged attack cannot target a Trader shuttling on water', () => {
  const fixture = makeState(
    ['gA' + '~.'.repeat(9) + 'gB', ' ' + 'g.'.repeat(4) + 'gW' + 'g.'.repeat(6)],
    {
      gold: { 0: 200 },
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 0, type: 'unit.settler' },
        W: { owner: 1, type: 'unit.archer' },
      },
    },
  );
  const { state, ctx, units } = fixture;
  const { trader, route } = runningTrade(fixture, 'B', true);
  expect(trader).toMatchObject({ tile: 4, embarked: true });
  trader.hp = 1;
  state.diplomacy.pairs['0:1'] = {
    met: 1,
    status: 'war',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  };
  state.meta.activeCiv = 1;
  const attack = applyCommand(
    state,
    { type: 'RangedAttack', civ: 1, unit: units.W!, target: trader.tile },
    ctx,
  );
  expect(attack).toMatchObject({ ok: false, reason: 'ERR_COMBAT_INVALID_TARGET' });
  expect(state.units[trader.id]?.hp).toBe(1);
  expect(state.trade.routes[route.id]).toBe(route);
  expectInvariants(state, ctx);
});

test('WP-066-AC3 TRADE-030 TRADE-440 TRADE-710 TRADE-720: a barbarian moving onto a Trader plunders it without gold', () => {
  const fixture = makeState(['gAg.g.gWg.g.gB'], {
    turn: 21,
    gold: { 0: 200 },
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      W: { owner: 3, type: 'unit.warrior' },
    },
  });
  const { state, ctx, units } = fixture;
  const { trader, route } = runningTrade(fixture, 'B');
  expect(trader.tile).toBe(2);
  expect(state.map.tiles[trader.tile]!.owner).toBeNull();
  state.meta.activeCiv = 3;
  const move = applyCommand(
    state,
    { type: 'MoveUnit', civ: 3, unit: units.W!, path: [trader.tile] },
    ctx,
  );
  if (!move.ok) throw new Error(move.reason);
  expect(move.events).toContainEqual(
    expect.objectContaining({ type: 'TraderPlundered', unit: trader.id, by: 3, gold: 0 }),
  );
  expect(move.events).toContainEqual(
    expect.objectContaining({
      type: 'TradeRouteEnded',
      route: route.id,
      cause: 'traderLost',
      otherCiv: 3,
    }),
  );
  expect(state.units[trader.id]).toBeUndefined();
  expect(state.trade.routes[route.id]).toBeUndefined();
  expectInvariants(state, ctx);
});

test('WP-066-AC3 AI-900 TRADE-710: a naval raider plunders a reachable lone Trader before attacking a combat target', () => {
  const fixture = makeState(['gA' + '~.'.repeat(4) + '~G~W' + '~.'.repeat(3) + 'gB'], {
    turn: 21,
    gold: { 0: 200 },
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      G: { owner: 3, type: 'unit.caravel' },
      W: { owner: 0, type: 'unit.galley', hp: 40 },
    },
  });
  const { state, ctx, units, tiles } = fixture;
  const { trader, route } = runningTrade(fixture, 'B', true);
  expect(trader.tile).toBe(4);
  state.meta.activeCiv = 3;
  const target = trader.tile;
  const commands = planCivTurn(state, 3, ctx);
  expect(commands[0]).toEqual({ type: 'MoveUnit', civ: 3, unit: units.G!, path: [target] });
  expect(state.units[units.W!]?.tile).toBe(tiles.W);
  expect(state.units[trader.id]).toBeUndefined();
  expect(state.trade.routes[route.id]).toBeUndefined();
  expectInvariants(state, ctx);
});

test('WP-066-AC3 AI-900 TRADE-710 TRADE-730: a naval raider attacks instead of chasing a Trader immune in its own territory', () => {
  const fixture = makeState(['gA' + '~.'.repeat(4) + '~G~W' + '~.'.repeat(3) + 'gB'], {
    turn: 21,
    gold: { 0: 200 },
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      G: { owner: 3, type: 'unit.caravel' },
      W: { owner: 0, type: 'unit.galley', hp: 40 },
    },
  });
  const { state, ctx, units, tiles } = fixture;
  const { trader, route } = runningTrade(fixture, 'B', true);
  const effect = (ctx.rules.records['pol.commerce_caravan_guilds']!.effects as Effect[]).find(
    ({ kind }) => kind === 'tradeRoute.plunderImmune',
  )!;
  state.map.tiles[trader.tile]!.owner = trader.owner;
  const protectedContext: typeof ctx = {
    ...ctx,
    providedEffects: (state, context, target) => [
      ...ctx.providedEffects!(state, context, target),
      ...(target.kind === 'civ' && target.civ === trader.owner
        ? [
            {
              effect,
              source: {
                kind: 'policy' as const,
                id: 'pol.commerce_caravan_guilds',
                civ: trader.owner,
                city: null,
              },
            },
          ]
        : []),
    ],
  };
  state.meta.activeCiv = 3;
  const commands = planCivTurn(state, 3, protectedContext);
  expect(state.units[trader.id]).toBe(trader);
  expect(state.trade.routes[route.id]).toBe(route);
  expect(commands[0]).toEqual({ type: 'MeleeAttack', civ: 3, unit: units.G!, target: tiles.W });
  expectInvariants(state, protectedContext);
});

test('WP-066-AC1 WP-066-AC2 TRADE-410 TRADE-420 TRADE-500 TRADE-510 TRADE-600 TRADE-620 TRADE-650 TRADE-660: a route yields, shuttles, builds roads, establishes a post and changes after its lock', () => {
  const { state, ctx, units } = makeState(['gA' + 'g.'.repeat(3) + 'gB' + 'g.'.repeat(3) + 'gC'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      C: { owner: 0, type: 'unit.settler' },
    },
    gold: { 0: 2000 },
  });
  for (const unit of Object.values(units))
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const [origin, destination, alternate] = Object.values(state.cities);
  transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, 0, [...state.map.tiles.keys()]), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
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
  const foodBefore = cityYields(state, ctx, origin!).food.total;
  const productionBefore = cityYields(state, ctx, origin!).production.total;
  expect(
    applyCommand(
      state,
      {
        type: 'PurchaseItem',
        civ: 0,
        city: origin!.id,
        item: { kind: 'unit', id: 'unit.trader' },
        currency: 'gold',
      },
      ctx,
    ).ok,
  ).toBe(true);
  const trader = Object.values(state.units).find(({ type }) => type === 'unit.trader')!;
  expect(
    applyCommand(
      state,
      { type: 'StartTradeRoute', civ: 0, unit: trader.id, destination: destination!.id },
      ctx,
    ).ok,
  ).toBe(true);
  const route = Object.values(state.trade.routes)[0]!;
  expect(routeYields(state, ctx, route).food.total).toBe(10);
  expect(cityYields(state, ctx, origin!).food.total).toBe(foodBefore + 10);
  expect(cityYields(state, ctx, origin!).production.total).toBe(productionBefore + 10);
  const step = () => processRound(state, ctx, SYSTEMS, { trade: ROUND_STEPS.trade }, {});
  expect(step()).toContainEqual(
    expect.objectContaining({ type: 'UnitMoved', cause: 'route', path: [1, 2] }),
  );
  expect(step()).toContainEqual(
    expect.objectContaining({ type: 'UnitMoved', cause: 'route', path: [3, 4] }),
  );
  expect(route).toMatchObject({ pathPos: 4, dir: -1 });
  expect(step()).toContainEqual(
    expect.objectContaining({ type: 'UnitMoved', cause: 'route', path: [3, 2] }),
  );
  expect(state.map.tiles[3]!.road).toBe(true);
  state.meta.turn = route.lockedUntil - 1;
  const change = {
    type: 'ChangeTradeRoute',
    civ: 0,
    route: route.id,
    destination: alternate!.id,
  } as const;
  expect(applyCommand(state, change, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TRADE_LOCKED',
    params: { turnsLeft: 1 },
  });
  expect(step()).toContainEqual(
    expect.objectContaining({ type: 'TradingPostEstablished', civ: 0, city: destination!.id }),
  );
  state.meta.turn++;
  expect(applyCommand(state, change, ctx)).toMatchObject({ ok: true });
  expect(route).toMatchObject({
    destination: alternate!.id,
    pathPos: 0,
    dir: 1,
    started: state.meta.turn,
    lockedUntil: state.meta.turn + 10,
  });
  expect(trader.tile).toBe(origin!.tile);
  expect(state.trade.posts[destination!.id]).toEqual([0]);
  expectInvariants(state, ctx);
});
