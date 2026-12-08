import { expect, test } from 'vitest';
import { hashState } from '#rules/api.ts';
import { generateMap, placementChecks } from '#rules/mapgen/generate.ts';
import { baseYield, isFood, normalize } from '#rules/mapgen/normalize.ts';
import { ring } from '#rules/mapgen/placement.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-032-AC1 WP-032-AC2 WP-032-AC5 MAP-810 MAP-820 MAP-880: normalize a poor start and identify invalid separation', () => {
  const { state, ctx, tiles } = makeState([
    'g.g.g.g.g.',
    ' g.g.g.g.g.',
    'g.g.gAgBg.',
    ' g.g.g.g.g.',
    'g.g.g.g.g.',
  ]);
  const map = state.map;
  map.starts = [tiles.A!];
  normalize(map, ctx.rules, 'standard', []);
  expect(ring(map, tiles.A!, 1).some((i) => baseYield(map, ctx.rules, i, 'production') >= 2)).toBe(
    true,
  );
  expect(
    [...ring(map, tiles.A!, 1), ...ring(map, tiles.A!, 2)].filter((i) => isFood(map, ctx.rules, i))
      .length,
  ).toBeGreaterThanOrEqual(2);
  map.starts.push(tiles.B!);
  expect(placementChecks(map, state.meta.setup, ctx.rules, [], [], 12)).toContain('F2');
  expect(placementChecks(map, state.meta.setup, ctx.rules, [], [], 12)).toEqual(
    expect.arrayContaining(['F1', 'F11']),
  );
  expect(placementChecks(map, state.meta.setup, ctx.rules, [], [], 12)).toContain('F13');
});

test('WP-032-AC3 WP-032-AC4 WP-032-AC6 MAP-890: generated maps and diagnostics replay with no clock dependence', () => {
  const { state, ctx } = makeState(['g.']);
  const setup = { ...state.meta.setup, seed: 'placement', mapSize: 'mapsize.small' as const };
  const majors = setup.players.map(({ civType }, civ) => ({ civ, civType }));
  const gen = () => generateMap(setup, majors, ctx.rules);
  const result = gen();
  expect(result.map.starts).toHaveLength(2);
  expect(result.log.placementAttempts).toBeGreaterThan(0);
  expect(result.log.landAttempts).toBeGreaterThan(0);
  expect(result.log.landAttempts).toBeLessThanOrEqual(30);
  expect(result.log.landMaps).toBeLessThanOrEqual(Math.min(result.log.landAttempts, 8));
  expect(Object.keys(result.naturalWonders)).toHaveLength(3);
  expect(hashState(result)).toBe(hashState(gen()));
}, 15000);
