import { expect, test } from 'vitest';
import {
  hasFreshWater,
  isCoastal,
  isPassable,
  isShallowWater,
  riverBetween,
} from '#rules/map/selectors.ts';
import { layoutKey, mapSize, mapType, validateMapSetup } from '#rules/mapgen/inputs.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-010-AC1 WP-010-AC2 WP-010-AC3 WP-010-AC4 WP-010-AC5 WP-010-AC6 MAP-100 MAP-110 MAP-120 TILE-030 TILE-100 TILE-110 TILE-120: classify adjacent tiles and validate map rows', () => {
  const { state, ctx, tiles } = makeState(['gAlBmC~Dg.', ' gEgFgGgHgI'], { rivers: [['E', 'F']] });
  expect(hasFreshWater(state, tiles.A!)).toBe(true);
  expect(isCoastal(state, tiles.A!)).toBe(false);
  expect(isShallowWater(state, tiles.D!)).toBe(true);
  expect(isPassable(state, tiles.C!)).toBe(false);
  expect(riverBetween(state, tiles.F!, tiles.E!)).toBe(true);
  expect(hasFreshWater(state, tiles.E!)).toBe(true);
  const setup = state.meta.setup;
  for (const [id, width, height] of [
    ['mapsize.small', 44, 26],
    ['mapsize.medium', 54, 32],
    ['mapsize.large', 60, 38],
  ] as const)
    expect(mapSize(ctx.rules, id)).toMatchObject({ width, height });
  expect(mapType(ctx.rules, 'maptype.pangaea')?.landShare).toBe(420);
  expect(mapType(ctx.rules, 'maptype.continents')?.layouts[layoutKey(4, true)]).toMatchObject({
    civsB: 2,
    shareA: 500,
  });
  expect(validateMapSetup({ ...setup, mapSize: 'mapsize.large' }, ctx.rules)).toMatchObject({
    ok: false,
    params: { field: 'players' },
  });
  expect(validateMapSetup({ ...setup, cityStateCount: 8 }, ctx.rules)).toMatchObject({
    ok: false,
    params: { field: 'cityStateCount' },
  });
  expect(validateMapSetup({ ...setup, cityStateCount: 7 }, ctx.rules)).toEqual({ ok: true });
  expect(validateMapSetup({ ...setup, mapType: 'maptype.random' }, ctx.rules)).toMatchObject({
    ok: false,
    params: { field: 'mapType' },
  });
  expect(validateMapSetup({ ...setup, mapSize: 'mapsize.invalid' }, ctx.rules)).toMatchObject({
    ok: false,
    params: { field: 'mapSize' },
  });
});
