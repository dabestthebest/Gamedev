import { applyCommand } from '#rules/api.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { distributeFollowers, majority, recomputeFollowers } from '#rules/religion/followers.ts';
import { expect, test } from 'vitest';
import { makeState } from '../support/makeState.ts';

test('WP-115a-AC1 REL-510 REL-515: founding a city initializes its religion without a conversion', () => {
  const { state, ctx, units } = makeState(['gS'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const result = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  expect(result.ok).toBe(true);
  expect(result.ok && result.events.some(({ type }) => type === 'CityConverted')).toBe(false);
  expect(state.religion.cities[state.civs[0]!.capital!]).toEqual({
    pressure: { none: 100 },
    followers: { none: 1 },
    majority: null,
    inquisitionReadyTurn: null,
    immuneUntil: null,
  });
});

test('WP-115a-AC2 WP-115a-AC3 REL-530 REL-540 REL-550: rounding preserves population and emits only majority changes', () => {
  expect(distributeFollowers({ 'religion.islam': 1, 'religion.buddhism': 1, none: 1 }, 2)).toEqual({
    none: 1,
    'religion.buddhism': 1,
    'religion.islam': 0,
  });
  expect(distributeFollowers({ 'religion.islam': 0 }, 3)).toEqual({ none: 3 });
  expect(distributeFollowers({ 'religion.islam': 150, none: 50 }, 2)).toEqual({
    'religion.islam': 2,
    none: 0,
  });

  const { state, ctx, units } = makeState(['gS'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const record = state.religion.cities[city]!;
  record.pressure = { none: 50, 'religion.buddhism': 150, 'religion.islam': 100 };
  const recompute = (population: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (active) => recomputeFollowers(state, active, city, 'population', null, population),
      { logged: new Set(), depthMax: 8, deliver: true },
    ).filter(({ type }) => type === 'CityConverted');
  expect(recompute(3)).toMatchObject([{ from: null, to: 'religion.buddhism', by: null }]);
  expect(majority(state, city)).toBe('religion.buddhism');
  expect(recompute(2)).toMatchObject([
    { city, from: 'religion.buddhism', to: null, cause: 'population', by: null },
  ]);
  expect(record.followers).toEqual({ none: 0, 'religion.buddhism': 1, 'religion.islam': 1 });
  expect(majority(state, city)).toBeNull();
  expect(recompute(2)).toEqual([]);
});
