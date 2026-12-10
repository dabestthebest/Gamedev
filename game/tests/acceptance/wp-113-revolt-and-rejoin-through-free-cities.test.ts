import { expect, test } from 'vitest';
import { decodeBitset, encodeBitset, setBit } from '#core/bitset.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import {
  applyCommand,
  captureLoyaltyPreview,
  foundingLoyalty,
  hashState,
  loyaltyLens,
  pressureDetails,
  validateCommand,
} from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { checkLoyalty } from '#rules/loyalty/invariants.ts';
import { freeCityChange } from '#rules/loyalty/pressure.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const { state, ctx, units } = makeState(['gAg.g.g.g.g.gXg.g.g.gBg.gCg.g.g.'], {
    seed: 'wp-113',
    turn: 80,
    units: {
      A: { owner: 0, type: 'unit.settler' },
      X: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      C: { owner: 0, type: 'unit.warrior' },
    },
  });
  for (const [label, civ] of [
    ['A', 0],
    ['X', 0],
    ['B', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ === 0 ? 'player' : 'ai';
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  const [capital, city, enemy] = Object.values(state.cities);
  state.units[units.C!]!.tile = city!.tile;
  enemy!.population = 12;
  const free = state.civs.find(({ kind }) => kind === 'freeCities')!.id;
  const step = () =>
    transact(state, ctx, SYSTEMS, (active) => ROUND_STEPS.loyalty(state, active), {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    });
  return { state, ctx, units, capital: capital!, city: city!, enemy: enemy!, free, step };
}

test('WP-113-AC1 WP-113-AC2 LOY-500 LOY-510 LOY-520 LOY-530: revolt expels the original garrison before spawning a defender', () => {
  const { state, ctx, units, city, free, step } = fixture();
  state.loyalty.cities[city.id]!.value = 50;
  for (const civ of [0, 1])
    state.tech.civs[civ] = {
      known: ['tech.bronze_working'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  const events = step().filter(({ type }) =>
    ['CityRevolted', 'CityTransferred', 'UnitMoved', 'UnitCreated'].includes(type),
  );
  expect(events).toMatchObject([
    { type: 'CityRevolted', city: city.id, from: 0 },
    { type: 'CityTransferred', city: city.id, how: 'revolted', to: free },
    { type: 'UnitMoved', unit: units.C, cause: 'expelled' },
    { type: 'UnitCreated', owner: free, unitType: 'unit.spearman', cause: 'spawned' },
  ]);
  expect(state.loyalty.cities[city.id]).toEqual({ value: 500, lastDelta: 0 });
  expect(state.loyalty.revolted[city.id]).toEqual({ turn: 80, from: 0 });
  expect(city).toMatchObject({ owner: free, population: 1, captureChoice: null });
  const defender = Object.values(state.units).find(({ owner }) => owner === free)!;
  expect(defender).toMatchObject({ tile: city.tile, hp: 100, xp: 0, order: { kind: 'fortify' } });
  delete state.units[defender.id];
  state.meta.turn = 85;
  expect(step().some(({ type }) => type === 'UnitCreated')).toBe(false);
  state.meta.turn = 90;
  expect(step()).toContainEqual(expect.objectContaining({ type: 'UnitCreated', owner: free }));
  expect(checkLoyalty(state, ctx)).toEqual([]);
});

test('WP-113-AC3 WP-113-AC4 WP-113-AC6 LOY-550 LOY-600 LOY-610 LOY-620 LOY-630 LOY-910 LOY-920: a Free City joins the AI or offers to the human', () => {
  for (const accept of [true, false]) {
    const { state, ctx, capital, city, enemy, free, step } = fixture();
    state.loyalty.cities[city.id]!.value = 50;
    step();
    expect(city.owner).toBe(free);
    state.meta.activeCiv = 0;
    state.meta.phase = 'player';
    const command = { type: 'AnswerFreeCity', city: city.id, civ: 0, accept } as const;
    const before = hashState(state);
    expect(applyCommand(state, command, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_LOY_NO_OFFER',
    });
    expect(hashState(state)).toBe(before);
    capital.population = 60;
    enemy.population = 5;
    state.loyalty.cities[city.id]!.value = 20;
    expect(freeCityChange(state, ctx, city).target).toBe(0);
    expect(step()).toContainEqual(
      expect.objectContaining({ type: 'FreeCityOffer', to: 0, city: city.id, seenBy: [0] }),
    );
    expect(state.loyalty.joinOffers[city.id]).toBe(0);
    expect(validateCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_TURN_BLOCKED',
      params: { kind: 'freeCityOffer' },
    });
    step();
    expect(state.loyalty.cities[city.id]).toEqual({ value: 0, lastDelta: 0 });
    expect(applyCommand(state, command, ctx).ok).toBe(true);
    expect(state.loyalty.joinOffers[city.id]).toBeUndefined();
    if (accept) {
      expect(city.owner).toBe(0);
      expect(state.loyalty.cities[city.id]!.value).toBe(1000);
      expect(Object.values(state.units).some(({ owner }) => owner === free)).toBe(false);
    } else {
      expect(state.loyalty.barred[city.id]).toEqual([0]);
      expect(state.loyalty.cities[city.id]!.value).toBe(500);
      enemy.population = 60;
      state.loyalty.cities[city.id]!.value = 20;
      expect(step()).toContainEqual(expect.objectContaining({ type: 'FreeCityJoined', to: 1 }));
      expect(city.owner).toBe(1);
      expect(state.loyalty.barred[city.id]).toBeUndefined();
    }
    expect(checkLoyalty(state, ctx)).toEqual([]);
    state.loyalty.cities[city.id]!.value = 17;
    expect(checkLoyalty(state, ctx)).toMatchObject([{ code: 'LOYALTY_VALUE' }]);
  }
});

test('WP-113-AC5 LOY-800 LOY-810 LOY-820 LOY-830 LOY-840: the founding forecast and lens exclude unexplored cities', () => {
  const { state, ctx, city, enemy } = fixture();
  const explored = decodeBitset(state.civs[0]!.explored, state.map.tiles.length);
  setBit(explored, enemy.tile, false);
  state.civs[0]!.explored = encodeBitset(explored);
  const before = hashState(state);
  const pressure = pressureDetails(state, ctx, city.id)!;
  expect(pressure.foreign.parts).toMatchObject([
    {
      label: 'BD_LOY_SOURCE',
      params: { city: enemy.id, population: 12, factor: 3, pct: 100 },
      value: 360,
    },
  ]);
  const forecast = foundingLoyalty(state, ctx, 0, city.tile - 1);
  expect(forecast).toMatchObject({ F: 0, band: 'stable' });
  const lens = loyaltyLens(state, ctx, 0, false);
  expect(lens.cities.map(({ city }) => city)).toContain(city.id);
  expect(lens.cities.map(({ city }) => city)).not.toContain(enemy.id);
  expect(lens.arrows.some(({ from }) => from === enemy.id)).toBe(false);
  expect(captureLoyaltyPreview(state, ctx, city.id, 1)).toMatchObject({ start: 600 });
  expect(hashState(state)).toBe(before);
});
