import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { cityYields, growCities, growthState } from '#rules/cities/economy.ts';
import { pairOf } from '#rules/diplomacy/selectors.ts';
import { transact } from '#rules/engine/transaction.ts';
import { majorChange, turnsToZero } from '#rules/loyalty/change.ts';
import { loyaltyLevel } from '#rules/loyalty/effects.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gAg.g.g.g.g.g.g.gXg.g.g.gB'], {
    seed: 'wp-130',
    turn: 50,
    units: {
      A: { owner: 0, type: 'unit.settler' },
      X: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
    },
  });
  const { state, ctx, units } = f;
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
  enemy!.population = 8;
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 16, deliver: true });
  const step = () => run((active) => ROUND_STEPS.loyalty(state, active));
  return { ...f, capital: capital!, city: city!, enemy: enemy!, step, run };
}

test('WP-130-AC1 WP-130-AC2 WP-130-AC5 LOY-300 LOY-310 LOY-320 LOY-330: forward-settle pressure updates levels and rates deterministically', () => {
  function scenario() {
    const { state, ctx, city, step, run } = fixture();
    const record = state.loyalty.cities[city.id]!;
    expect(majorChange(state, ctx, city)).toMatchObject({
      total: -100,
      parts: [{ label: 'BD_LOY_PRESSURE', value: -100 }],
    });
    expect(turnsToZero(record.value, -100)).toBe(10);
    const baseline = cityYields(state, ctx, city);
    const batches = [step(), step(), step()];
    expect(record).toEqual({ value: 700, lastDelta: -100 });
    expect(loyaltyLevel(state, ctx.rules, city.id)).toBe('wavering');
    const yields = cityYields(state, ctx, city);
    expect(yields.food).toEqual(baseline.food);
    expect(yields.science.parts.at(-1)).toMatchObject({
      label: 'BD_LOY_YIELD',
      source: { kind: 'loyalty', id: 'wavering' },
      value: -2,
    });
    const food = yields.food.total;
    expect(food).toBeGreaterThan(0);
    run((active) => growCities(state, active));
    expect(city.food).toBe(Math.floor((food * 75) / 100));
    record.value = 250;
    expect(growthState(state, ctx, city)).toBe('stopped');
    expect(cityYields(state, ctx, city).science.total).toBe(0);
    return { batches, hash: hashState(state) };
  }
  expect(scenario()).toEqual(scenario());
});

test('WP-130-AC3 LOY-340 LOY-350 LOY-400 LOY-410: original-capital protection and free-city effect exclusion', () => {
  const { state, ctx, city, enemy, step } = fixture();
  state.civs[1]!.originalCapital = city.id;
  state.loyalty.cities[city.id]!.value = 100;
  city.acquired = { how: 'captured', turn: 45, from: 1 };
  pairOf(state, 0, 1)!.status = 'war';
  expect(majorChange(state, ctx, city).total).toBe(-150);
  const events = step();
  expect(state.loyalty.cities[city.id]).toEqual({ value: 10, lastDelta: -90 });
  expect(events.some((event) => event.type === 'LoyaltyWarning' && event.city === city.id)).toBe(
    false,
  );
  expect(cityYields(state, ctx, city).science.total).toBe(0);
  enemy.owner = 2;
  state.loyalty.cities[enemy.id]!.value = 100;
  expect(loyaltyLevel(state, ctx.rules, enemy.id)).toBeNull();
  expect(
    ctx
      .providedEffects?.(state, ctx, { kind: 'city', city: enemy.id })
      .some(({ source }) => source.kind === 'loyalty'),
  ).toBe(false);
});

test('WP-130-AC4 WP-130-AC6 LOY-420 LOY-430 LOY-700 LOY-710: warnings use applied delta and capture choices freeze loyalty', () => {
  const { state, ctx, city, step } = fixture();
  const record = state.loyalty.cities[city.id]!;
  record.value = 500;
  expect(step().some((event) => event.type === 'LoyaltyWarning')).toBe(false);
  expect(record.value).toBe(400);
  record.value = 300;
  expect(step()).toContainEqual(
    expect.objectContaining({
      type: 'LoyaltyWarning',
      city: city.id,
      turnsToRevolt: 2,
    }),
  );
  expect(record.value).toBe(200);
  const pair = pairOf(state, 0, 1)!;
  city.acquired = { how: 'captured', turn: 45, from: 1 };
  pair.status = 'war';
  expect(majorChange(state, ctx, city).total).toBe(-150);
  pair.status = 'peace';
  expect(majorChange(state, ctx, city).total).toBe(-100);
  pair.status = 'war';
  expect(majorChange(state, ctx, city).total).toBe(-150);
  city.captureChoice = { captor: 0, from: 1, options: ['keep', 'raze'] };
  expect(step().some((event) => event.type === 'LoyaltyWarning')).toBe(false);
  expect(record).toEqual({ value: 200, lastDelta: 0 });
});
