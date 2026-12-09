import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, cityYields } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { routeYields } from '#rules/trade/yields.ts';
import { processRound } from '#rules/turn/order.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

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
