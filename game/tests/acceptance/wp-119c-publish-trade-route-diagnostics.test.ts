import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import {
  applyCommand,
  hashState,
  routeDiagnostics,
  routeOptions,
  tradeCapacity,
  tradeCapacityBreakdown,
} from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-119c-AC1 WP-119c-AC2 WP-119c-AC3 UI-550 TRADE-320 trade diagnostics explain observed refusals without changing valid AI options', () => {
  const { state, ctx, units, tiles } = makeState(
    ['gA' + 'g.'.repeat(4) + 'gB' + 'g.'.repeat(5) + 'gC'],
    {
      units: {
        A: [
          { owner: 0, type: 'unit.settler' },
          { owner: 0, type: 'unit.trader' },
        ],
        B: { owner: 0, type: 'unit.settler' },
        C: { owner: 1, type: 'unit.settler' },
      },
    },
  );
  for (const civ of [0, 1]) {
    state.meta.activeCiv = civ;
    for (const { id } of Object.values(state.units).filter(
      ({ owner, type }) => owner === civ && type === 'unit.settler',
    ))
      expect(applyCommand(state, { type: 'FoundCity', civ, unit: id }, ctx).ok).toBe(true);
  }
  state.meta.activeCiv = 0;
  const trader = Object.values(state.units).find(({ type }) => type === 'unit.trader')!;
  const [from, relay, to] = ['A', 'B', 'C'].map((label) => state.map.tiles[tiles[label]!]!.city!);
  trader.homeCity = from!;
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
  transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, 0, [...state.map.tiles.keys()]), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  state.diplomacy.pairs['0:1'] = {
    met: null,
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
  const read = () => routeDiagnostics(state, ctx, 0, trader.id);
  const target = () =>
    read().find(({ origin, destination }) => origin === from && destination === to);
  expect(target()).toBeUndefined();
  expect(routeDiagnostics(state, ctx, 1, trader.id)).toEqual([]);
  state.diplomacy.pairs['0:1']!.met = 1;
  const before = hashState(state);
  const options = routeOptions(state, ctx, 0, trader.id);
  expect(target()).toMatchObject({
    ok: false,
    reason: 'ERR_TRADE_OUT_OF_RANGE',
    params: { needed: 22, range: 20 },
    suggestedRelay: relay,
  });
  expect(read()).toEqual(read());
  expect(routeOptions(state, ctx, 0, trader.id)).toEqual(options);
  expect(hashState(state)).toBe(before);
  expect(tradeCapacityBreakdown(state, ctx, 0)).toMatchObject({
    total: tradeCapacity(state, ctx, 0),
    parts: [{ label: 'BD_TRADE_CAP_BASE', value: 1 }],
  });
  state.trade.posts[relay!] = [0];
  expect(target()).toMatchObject({
    ok: true,
    range: 20,
    legs: [
      { cost: 10, relay: { city: relay, tile: tiles.B } },
      { cost: 12, relay: null },
    ],
    partnerGold: 20,
    postIn: 10,
  });
  expect(routeDiagnostics(state, ctx, 0, units.C!)).toEqual([]);
});
