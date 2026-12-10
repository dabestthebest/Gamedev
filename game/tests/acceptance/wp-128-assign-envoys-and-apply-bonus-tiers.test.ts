import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { countCityStates, turnsToNextEnvoy } from '#rules/citystates/envoys.ts';
import { cultureOf } from '#rules/culture/grants.ts';
import { transact } from '#rules/engine/transaction.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gAgBgCgDgEgFgGgHgIgJgK'], {
    civs: [
      { civType: 'civ.rome', human: true },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
    ],
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  const { state, ctx, units } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.cityStates.states[1] = {
    type: 'cs.geneva',
    city: null,
    envoys: {},
    suzerain: null,
    quests: {},
    firstMet: null,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: null,
    levyReadyTurn: 0,
  };
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 16, deliver: true });
  return { ...f, city, run };
}

test('WP-128-AC1 WP-128-AC2 WP-128-AC5 CS-300 CS-310 CS-320 CS-330: Medieval Consulates influence and direct grants', () => {
  function replay() {
    const { state, ctx, run } = fixture();
    state.cityStates.influence[0] = { points: 380, unspent: 0 };
    state.tech.civs[0] = {
      known: ['tech.education'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    cultureOf(state, 0).policies.push('pol.commerce_consulates');
    const events = processRound(state, ctx, SYSTEMS, { cityStates: ROUND_STEPS.cityStates }, {});
    expect(state.cityStates.influence[0]).toEqual({ points: 25, unspent: 1 });
    expect(events.filter(({ type }) => type === 'EnvoysEarned')).toMatchObject([
      { civ: 0, count: 1, source: 'influence' },
    ]);
    run((active) =>
      active.emit(
        { type: 'CivEraEntered', civ: 0, era: 'era.medieval' },
        { civs: [0], tiles: [], global: false },
      ),
    );
    expect(state.cityStates.influence[0]?.unspent).toBe(2);
    run((active) =>
      active.emit(
        {
          type: 'EffectGranted',
          target: { kind: 'civ', civ: 0 },
          effect: { kind: 'grant', scope: 'civ', params: { what: 'envoys', count: 2 }, when: [] },
          source: { kind: 'greatPerson', id: 'person.test', civ: 0, city: null },
        },
        { civs: [0], tiles: [], global: false },
      ),
    );
    expect(state.cityStates.influence[0]?.unspent).toBe(4);
    expect(ctx.rules.constants.CS?.CS_ENVOY_COST).toBe(400);
    return hashState(state);
  }
  expect(replay()).toBe(replay());
});

test('WP-128-AC3 WP-128-AC4 WP-128-AC6 CS-340 CS-350 CS-360 CS-400 CS-410 CS-420: envoy gates and active district tiers', () => {
  const { state, ctx, city, tiles, run } = fixture();
  state.cityStates.influence[0] = { points: 0, unspent: 6 };
  const send = (count: number) =>
    applyCommand(state, { type: 'SendEnvoy', civ: 0, cityState: 1, count }, ctx);
  const before = hashState(state);
  expect(send(1)).toMatchObject({ ok: false, reason: 'ERR_CS_NOT_MET' });
  expect(hashState(state)).toBe(before);
  const pair = state.diplomacy.pairs['0:1']!;
  pair.met = state.meta.turn;
  expect(countCityStates(state, 0, 0, false)).toBe(1);
  const campus = {
    tile: tiles.C!,
    city: city.id,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    progress: 0,
    cost: 0,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  } as const;
  state.districts.byTile[tiles.C!] = { ...campus, buildings: [] };
  state.map.tiles[tiles.C!]!.city = city.id;
  state.map.tiles[tiles.C!]!.owner = 0;
  const tiers = () =>
    cityYields(state, ctx, city).science.parts.filter(({ source }) => source?.kind === 'cityState');
  expect(send(1).ok).toBe(true);
  expect(tiers().map(({ value }) => value)).toEqual([20]);
  expect(send(2).ok).toBe(true);
  expect(tiers().map(({ value }) => value)).toEqual([20, 20]);
  expect(send(3).ok).toBe(true);
  expect(tiers().map(({ value }) => value)).toEqual([20, 20, 20]);
  state.districts.byTile[tiles.C!]!.pillaged = true;
  expect(tiers().map(({ value }) => value)).toEqual([20]);
  pair.status = 'war';
  expect(tiers()).toEqual([]);
  expect(send(1)).toMatchObject({ ok: false, reason: 'ERR_CS_AT_WAR' });
  run((active) =>
    active.emit(
      { type: 'CivEliminated', civ: 0, by: null },
      { civs: [0], tiles: [], global: false },
    ),
  );
  expect(state.cityStates.influence[0]).toBeUndefined();
  expect(state.cityStates.states[1]!.envoys[0]).toBeUndefined();
});

test('WP-128-AC2 CS-300 CS-310 CS-320: Ancient influence earns an envoy on step 20; no roster earns nothing', () => {
  const { state, ctx, run } = fixture();
  const step = () => processRound(state, ctx, SYSTEMS, { cityStates: ROUND_STEPS.cityStates }, {});
  expect(turnsToNextEnvoy(state, ctx, 0)).toBe(20);
  for (let i = 1; i < 20; i++)
    expect(step().some((event) => event.type === 'EnvoysEarned')).toBe(false);
  expect(step()).toContainEqual(
    expect.objectContaining({ type: 'EnvoysEarned', source: 'influence', count: 1 }),
  );
  expect(state.cityStates.influence[0]).toEqual({ points: 0, unspent: 1 });
  delete state.cityStates.states[1];
  expect(turnsToNextEnvoy(state, ctx, 0)).toBeNull();
  expect(step().some((event) => event.type === 'EnvoysEarned')).toBe(false);
  expect(
    run((active) =>
      active.emit(
        { type: 'CivEraEntered', civ: 0, era: 'era.classical' },
        { civs: [0], tiles: [], global: false },
      ),
    ).some((event) => event.type === 'EnvoysEarned'),
  ).toBe(false);
  expect(state.cityStates.influence[0]).toEqual({ points: 0, unspent: 1 });
});

test('WP-128-AC4 CS-410 CS-420: Militaristic production applies only to military queues', () => {
  const { state, ctx, city } = fixture();
  state.cityStates.states[1]!.type = 'cs.kabul';
  state.cityStates.states[1]!.envoys[0] = 1;
  state.diplomacy.pairs['0:1']!.met = state.meta.turn;
  const military = () =>
    cityYields(state, ctx, city).production.parts.filter(({ source }) => source?.id === 'cs.kabul');
  expect(military()).toEqual([]);
  city.queue = [{ kind: 'unit', id: 'unit.builder' }];
  expect(military()).toEqual([]);
  city.queue = [{ kind: 'unit', id: 'unit.warrior' }];
  expect(military()).toMatchObject([{ value: 20, params: { cityState: 'cs.kabul', count: 1 } }]);
});
