import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState, policyDeferredOwners } from '#rules/api.ts';
import { cultureOf } from '#rules/culture/grants.ts';
import { pairOf } from '#rules/diplomacy/selectors.ts';
import { removeCity, transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { citizenPressure, pressureSources } from '#rules/loyalty/pressure.ts';
import { localLoyalty } from '#rules/loyalty/sources.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gAgEg.g.gBg.g.g.gCg.g.g.gD'], {
    seed: 'wp-112',
    turn: 62,
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      C: { owner: 0, type: 'unit.settler' },
      D: { owner: 0, type: 'unit.settler' },
      E: { owner: 0, type: 'unit.warrior' },
    },
  });
  const { state, ctx, units } = f;
  for (const [label, civ] of [
    ['A', 0],
    ['B', 1],
    ['C', 0],
    ['D', 0],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ === 0 ? 'player' : 'ai';
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  const [a, b, c, d] = Object.values(state.cities);
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 16, deliver: true });
  return { ...f, run, a: a!, b: b!, c: c!, d: d! };
}

test('WP-112-AC2 LOY-010 LOY-020 LOY-030 LOY-040: founding, transfer and revolt memory use exact starts', () => {
  const { state, run, a, c } = fixture();
  expect(state.loyalty.cities[a.id]).toEqual({ value: 1000, lastDelta: 0 });
  for (const [turn, from, how, expected] of [
    [62, 0, 'returned', 600],
    [70, 0, 'returned', 1000],
    [62, 1, 'returned', 1000],
    [62, 0, 'ceded', 600],
    [62, null, 'ceded', 1000],
  ] as const) {
    state.meta.turn = turn;
    run((ctx) => transferCity(state, ctx, c, 2, 'revolted'));
    expect(state.loyalty.cities[c.id]).toEqual({ value: 500, lastDelta: 0 });
    state.loyalty.joinOffers[c.id] = 0;
    state.loyalty.barred[c.id] = [1];
    if (from === null) delete state.loyalty.revolted[c.id];
    else state.loyalty.revolted[c.id] = { turn: 50, from };
    run((ctx) => transferCity(state, ctx, c, 0, how));
    expect(state.loyalty.cities[c.id]).toEqual({ value: expected, lastDelta: 0 });
    expect(state.loyalty.joinOffers[c.id]).toBeUndefined();
    expect(state.loyalty.barred[c.id]).toBeUndefined();
    expect(state.loyalty.revolted[c.id]?.from ?? null).toBe(from);
  }
});

test('WP-112-AC3 LOY-050 LOY-100 LOY-110 LOY-120: nearby living majors contribute age-adjusted pressure in city order', () => {
  const { state, ctx, run, a, b, c, d } = fixture();
  a.population = 3;
  b.population = 8;
  state.eras.civs[0] = { ...initialEra(ctx.rules), age: 'dark' };
  state.eras.civs[1] = { ...initialEra(ctx.rules), age: 'golden' };
  expect(pressureSources(state, ctx, a)).toEqual([
    { city: a.id, civ: 0, distance: 0, amount: 105 },
    { city: b.id, civ: 1, distance: 4, amount: 360 },
  ]);
  run((active) => transferCity(state, active, b, 2, 'revolted'));
  expect(pressureSources(state, ctx, a).map(({ city }) => city)).toEqual([a.id]);
  Object.assign(state.loyalty, {
    joinOffers: { [c.id]: 0 },
    barred: { [c.id]: [1] },
    revolted: { [c.id]: { turn: 50, from: 0 } },
  });
  run((active) => removeCity(state, active, c));
  expect(Object.values(state.loyalty).every((records) => !Object.hasOwn(records, c.id))).toBe(true);
  expect(state.loyalty.cities[d.id]).toBeDefined();
});

test('WP-112-AC1 WP-112-AC4 WP-112-AC5 LOY-130 LOY-140 LOY-200 LOY-210 LOY-220 LOY-230 LOY-240 LOY-250: occupied city support uses current state', () => {
  const { state, ctx, a, b, units } = fixture();
  a.population = 6;
  a.worked = [];
  b.population = 25;
  a.acquired = { how: 'captured', turn: 50, from: 1 };
  const pair = pairOf(state, 0, 1)!;
  pair.status = 'war';
  const religion = 'religion.buddhism';
  state.religion.religions[religion] = {
    id: religion,
    customName: null,
    founder: 0,
    holyCity: a.id,
    beliefs: [],
    enhanced: false,
    founded: 50,
  };
  state.religion.cities[a.id]!.majority = religion;
  expect(citizenPressure(state, ctx, a)).toEqual({ own: 420, foreign: 750, pressure: -7 });
  const before = hashState(state);
  expect(localLoyalty(state, ctx, a)).toMatchObject({
    amenities: -30,
    garrison: 0,
    occupation: -50,
    religion: 30,
    starvation: -40,
  });
  expect(hashState(state)).toBe(before);
  const policy = 'pol.honor_military_caste';
  expect(policyDeferredOwners(state, ctx.rules, 0, policy)).toEqual([]);
  cultureOf(state, 0).policies.push(policy);
  state.units[units.E!]!.tile = a.tile;
  expect(localLoyalty(state, ctx, a)).toMatchObject({
    amenities: 0,
    garrison: 30,
    occupation: 0,
    effects: [{ amount: 20, source: { kind: 'policy', id: policy } }],
  });
  pair.status = 'peace';
  pair.alliance = {
    since: 50,
    points: 0,
    level: 1,
    endsTurn: null,
    lastEurekaTurn: null,
    noticeBy: null,
  };
  expect(citizenPressure(state, ctx, a)).toEqual({ own: 420, foreign: 0, pressure: 10 });
});

test('WP-112-AC6 LOY-260: Aethelflaed grant includes nearby same-owner records and preserves last delta', () => {
  const { state, ctx, run, a, b, c, d } = fixture();
  const grant = (
    ctx.rules.records['person.aethelflaed']!.grants as {
      loyalty: { target: number; other: number };
    }[]
  )[0]!.loyalty;
  state.loyalty.cities[c.id] = { value: 300, lastDelta: -100 };
  state.loyalty.cities[d.id]!.value = 900;
  state.loyalty.cities[a.id]!.value = 500;
  state.loyalty.cities[b.id]!.value = 500;
  run((active) =>
    active.emit(
      {
        type: 'EffectGranted',
        target: { kind: 'city', city: c.id },
        effect: {
          kind: 'grant',
          scope: 'thisCity',
          params: { kind: 'loyalty', ...grant },
          when: [],
        },
        source: { kind: 'greatPerson', id: 'person.aethelflaed', civ: 0, city: c.id },
      },
      { tiles: [c.tile], civs: [0], global: false },
    ),
  );
  expect(state.loyalty.cities[c.id]).toEqual({ value: 800, lastDelta: -100 });
  expect(state.loyalty.cities[d.id]!.value).toBe(1000);
  expect(state.loyalty.cities[a.id]!.value).toBe(500);
  expect(state.loyalty.cities[b.id]!.value).toBe(500);
});
