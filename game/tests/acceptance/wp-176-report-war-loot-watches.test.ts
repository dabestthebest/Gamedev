import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { beginWar, endWar, reconcileCityStateWars } from '#rules/diplomacy/warLifecycle.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record } from '#tools/sim/collectors.ts';
import { row } from '#tools/sim/measure.ts';
import tileMetric from '#tools/sim/metrics/tile.ts';
import tradeMetric from '#tools/sim/metrics/trade.ts';
import { warWatch } from '#tools/sim/war-watch.ts';

function cityState(city: number, suzerain: number, type: 'cs.geneva' | 'cs.brussels') {
  return {
    city,
    type,
    suzerain,
    envoys: { [suzerain]: 5 },
    quests: {},
    firstMet: suzerain,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: null,
    levyReadyTurn: 0,
  };
}

test('WP-176-AC1 WP-176-AC2 TEST-490 TILE-920 DIST-650: report pillage counts and separate loot yields for each war', () => {
  const { state, ctx, tiles, units } = makeState(['gWgS'], {
    units: { W: { owner: 0, type: 'unit.warrior' }, S: { owner: 1, type: 'unit.settler' } },
    activeCiv: 1,
    turn: 25,
  });
  const watched = warWatch();
  ctx.observeWar = watched.observe;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  state.map.tiles[tiles.W!]!.improvement = 'imp.farm';
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 16, deliver: true });
  run((active) => beginWar(state, active, 0, 1, 'casus.surprise'));
  expect(
    applyCommand(state, { type: 'Pillage', civ: 0, tile: tiles.W!, unit: units.W! }, ctx).ok,
  ).toBe(true);
  run((active) => endWar(state, active, 1, 0));
  state.meta.turn = 60;
  run((active) => beginWar(state, active, 1, 0, 'casus.formal'));
  const game = { wars: watched.wars, majors: [{ civ: 0 }, { civ: 1 }], turn: 61 } as Record;
  expect(tileMetric.collect(game, [])).toEqual(
    expect.arrayContaining([
      row('Major war 0/1 from T25: pillage events', 1),
      row('Major war 0/1 from T25: pillage gold loot', 20),
      row('Major war 0/1 from T25: pillage science loot', 0),
      row('Major war 0/1 from T60: pillage events', 0),
      row('Major war 0/1 from T60: pillage gold loot', 0),
    ]),
  );
});

test('WP-176-AC3 TEST-490 TRADE-710 DIP-880 CS-800: assign Trader plunders to the city-state’s actual enemy', () => {
  const { state, ctx, tiles, units } = makeState(['gAgBgCgDgEgFgGgHgIgJgKgLgMgNgOgPgQ'], {
    turn: 30,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
      { kind: 'cityState', cityStateType: 'cs.brussels' },
    ],
    units: { A: { owner: 2, type: 'unit.warrior' }, B: { owner: 1, type: 'unit.trader' } },
  });
  const watched = warWatch();
  ctx.observeWar = watched.observe;
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 16, deliver: true });
  run((active) => {
    createCityStateCity(state, active, 2, tiles.K!, []);
    createCityStateCity(state, active, 3, tiles.Q!, []);
  });
  state.cityStates.states[2] = cityState(state.civs[2]!.capital!, 0, 'cs.geneva');
  state.cityStates.states[3] = cityState(state.civs[3]!.capital!, 1, 'cs.brussels');
  const joined: number[] = [];
  run((active) => {
    beginWar(state, active, 0, 1, 'casus.surprise');
    reconcileCityStateWars(state, active, joined);
  });
  expect(joined).toEqual([2, 3]);
  const events = run((active) =>
    active.emit(
      {
        type: 'UnitMoved',
        unit: units.A!,
        owner: 2,
        path: [tiles.B!],
        embarked: false,
        cause: 'order',
      },
      { tiles: [tiles.B!], civs: [2], global: false },
    ),
  );
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'TraderPlundered', by: 2, owner: 1 }),
  );
  const game = { wars: watched.wars, majors: [{ civ: 0 }, { civ: 1 }] } as Record;
  expect(
    tradeMetric.collect(game, events).filter(({ metric }) => metric.startsWith('City-state war')),
  ).toEqual([
    row('City-state war 1/2 from T30: Trader plunders', 1),
    row('City-state war 0/3 from T30: Trader plunders', 0),
  ]);
});
