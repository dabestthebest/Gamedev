import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { cityYields, foodToGrow } from '#rules/cities/economy.ts';
import { processRound } from '#rules/turn/order.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-034-AC1 CITY-240 CITY-250 CITY-360 CITY-370 CITY-540: citizen ties and Palace yields feed growth', () => {
  const { state, ctx, tiles } = makeState(['gAgBgC'], {
    units: { B: { owner: 0, type: 'unit.settler' } },
  });
  const unit = Object.values(state.units)[0]!;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: unit.id }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  expect(city.worked).toEqual([tiles.A]);
  const yields = cityYields(state, ctx, city);
  expect(yields.food.total).toBe(20);
  expect(yields.production.parts.map(({ label, value }) => [label, value])).toEqual([
    ['BD_CITY_CENTER', 10],
    ['BD_CITY_TILES', 0],
    ['bld.palace', 20],
  ]);
  expect(foodToGrow(ctx, 1)).toBe(120);
  city.food = 100;
  const events = processRound(state, ctx, SYSTEMS, { growth: ROUND_STEPS.growth }, {});
  expect(events).toContainEqual(expect.objectContaining({ type: 'CityGrew', population: 2 }));
  expect(city).toMatchObject({ population: 2, food: 0, worked: [tiles.A, tiles.C] });
  expectInvariants(state, ctx);
});
