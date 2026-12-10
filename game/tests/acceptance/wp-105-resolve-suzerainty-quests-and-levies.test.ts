import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { levyPrice } from '#rules/citystates/levies.ts';
import { suzerainMargin } from '#rules/citystates/suzerain.ts';
import { transact } from '#rules/engine/transaction.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { processRound } from '#rules/turn/order.ts';
import { computeVisible } from '#rules/visibility/sight.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gAgBgCgDgEgFgGgHgIgJgKgLgMgNgOgPgQ'], {
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
    ],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.archer' },
      K: { owner: 2, type: 'unit.archer', hp: 71, moves: 5, xp: 14 },
      L: { owner: 2, type: 'unit.archer' },
    },
    gold: { 0: 200 },
    turn: 16,
  });
  const { state, ctx, tiles, units } = f;
  state.tech.civs[0] = {
    known: [],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 16, deliver: true });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  run((active) => createCityStateCity(state, active, 2, tiles.K!, [tiles.L!, tiles.M!]));
  const target = state.civs[2]!.capital!;
  const record = (state.cityStates.states[2] = {
    city: target,
    type: 'cs.geneva',
    envoys: { 0: 3, 1: 2 },
    suzerain: 0,
    quests: { 0: null, 1: null },
    firstMet: 0,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: null,
    levyReadyTurn: 0,
  }) as (typeof state.cityStates.states)[number];
  for (const key of ['0:2', '1:2'] as const) state.diplomacy.pairs[key]!.met = 16;
  const step = () => processRound(state, ctx, SYSTEMS, { cityStates: ROUND_STEPS.cityStates }, {});
  return { ...f, city, record, run, step };
}

test('WP-105-AC1 WP-105-AC2 CS-500 CS-510 CS-520 CS-530: incumbent tie and dynamic Geneva benefits', () => {
  const { state, ctx, city, tiles, record, step } = fixture();
  for (const at of [tiles.K!, tiles.L!]) {
    state.map.tiles[at]!.resource = 'res.silk';
    if (at !== tiles.K) state.map.tiles[at]!.improvement = 'imp.plantation';
  }
  expect(suzerainMargin(state, ctx.rules, 2, 0).margin).toBe(1);
  expect(suzerainMargin(state, ctx.rules, 2, 1).margin).toBe(2);
  expect(availableCopies(state, ctx, 0)['res.silk']).toBe(1);
  expect(computeVisible(state, ctx, 0).has(tiles.K!)).toBe(true);
  expect(cityYields(state, ctx, city).science.parts).toContainEqual(
    expect.objectContaining({ label: 'cs.geneva', value: 4 }),
  );
  state.meta.activeCiv = 1;
  state.cityStates.influence[1] = { points: 0, unspent: 2 };
  const send = () =>
    applyCommand(state, { type: 'SendEnvoy', civ: 1, cityState: 2, count: 1 }, ctx);
  expect(send()).toMatchObject({
    ok: true,
    events: expect.not.arrayContaining([expect.objectContaining({ type: 'SuzerainChanged' })]),
  });
  expect(suzerainMargin(state, ctx.rules, 2, 0).margin).toBe(0);
  expect(send()).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'SuzerainChanged', from: 0, to: 1 }),
    ]),
  });
  expect(availableCopies(state, ctx, 1)['res.silk']).toBe(1);
  expect(availableCopies(state, ctx, 0)['res.silk']).toBe(0);
  expect(computeVisible(state, ctx, 1).has(tiles.K!)).toBe(true);
  expect(computeVisible(state, ctx, 0).has(tiles.K!)).toBe(false);
  record.envoys[1] = 3;
  record.suzerain = null;
  expect(step().some(({ type }) => type === 'SuzerainChanged')).toBe(false);
  expect(suzerainMargin(state, ctx.rules, 2, 0).margin).toBe(1);
});

test('WP-105-AC3 WP-105-AC4 WP-105-AC6 CS-540 CS-600 CS-610 CS-620 CS-630 CS-640: quest payout, competition and deterministic refill', () => {
  function replay() {
    const { state, tiles, record, run, step } = fixture();
    const tile = tiles.Q!;
    const quest = { kind: 'quest.clear_camp' as const, target: String(tile), issued: 16 };
    record.quests[0] = { ...quest };
    record.quests[1] = { ...quest };
    state.meta.turn = 30;
    const events = run((ctx) =>
      ctx.emit(
        { type: 'CampDestroyed', tile, by: 0, gold: 0 },
        { tiles: [tile], civs: [0], global: false },
      ),
    );
    expect(events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'QuestCompleted', civ: 0 }),
        expect.objectContaining({ type: 'EnvoysEarned', civ: 0, source: 'quest' }),
        expect.objectContaining({ type: 'QuestEnded', civ: 1, cause: 'otherCompleted' }),
      ]),
    );
    expect(record.envoys[0]).toBe(4);
    expect(record.questEmptied).toEqual({ 0: 30, 1: 30 });
    state.map.tiles[tile]!.improvement = 'imp.barbarian_camp';
    state.meta.turn = 44;
    expect(step().filter(({ type }) => type === 'QuestIssued')).toHaveLength(0);
    state.meta.turn = 45;
    const refill = step().filter(({ type }) => type === 'QuestIssued');
    expect(refill).toHaveLength(2);
    return { refill, hash: hashState(state) };
  }
  expect(replay()).toEqual(replay());
});

test('WP-105-AC1 WP-105-AC4 WP-105-AC5 CS-700 CS-710 CS-720 CS-730 CS-740: levy pays the exact price, triggers Machinery and returns units', () => {
  const { state, ctx, units, record, step } = fixture();
  const levy = { type: 'LevyMilitary' as const, civ: 0, cityState: 2 };
  const unit = state.units[units.K!]!;
  unit.order = { kind: 'fortify' };
  expect(levyPrice(state, ctx, 2)).toMatchObject({
    total: 1000,
    parts: [
      { label: 'BD_LEVY_UNIT', value: 500, params: { unit: units.K, unitType: 'unit.archer' } },
      { label: 'BD_LEVY_UNIT', value: 500, params: { unit: units.L, unitType: 'unit.archer' } },
    ],
  });
  expect(applyCommand(state, levy, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'LevyStarted',
        units: [units.K, units.L],
        gold: 1000,
        until: 28,
      }),
      expect.objectContaining({ type: 'EurekaTriggered', civ: 0, tech: 'tech.machinery' }),
    ]),
  });
  expect(state.civs[0]!.gold).toBe(1000);
  expect(state.units[unit.id]).toMatchObject({ owner: 0, hp: 71, moves: 5, xp: 14, order: null });
  expect(applyCommand(state, { type: 'DisbandUnit', civ: 0, unit: unit.id }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CS_LEVIED_UNIT',
  });
  state.meta.turn = 27;
  step();
  expect(record.levy).not.toBeNull();
  state.meta.turn = 28;
  expect(step()).toEqual(
    expect.arrayContaining([expect.objectContaining({ type: 'LevyEnded', cause: 'expired' })]),
  );
  expect(record.levy).toBeNull();
  expect(record.levyReadyTurn).toBe(38);
  expect(state.units[unit.id]).toMatchObject({ owner: 2, hp: 71, moves: 0, xp: 14, order: null });
});
