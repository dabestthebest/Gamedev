import { expect, test } from 'vitest';
import { hashState } from '#rules/api.ts';
import { generateMap, placementChecks } from '#rules/mapgen/generate.ts';
import { generateLand } from '#rules/mapgen/land.ts';
import { baseYield, isFood, normalize } from '#rules/mapgen/normalize.ts';
import { placeStarts, ring } from '#rules/mapgen/placement.ts';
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

test('WP-032-AC2 MAP-800 MAP-820: prefer a food floor pair, then use the poorest fallback', () => {
  const { state, ctx, tiles } = makeState(
    Array.from(
      { length: 9 },
      (_, r) =>
        ' '.repeat(r % 2) + (r === 4 ? 'm.'.repeat(4) + 'gA' + 'm.'.repeat(4) : 'm.'.repeat(9)),
    ),
  );
  const { map } = state;
  const start = tiles.A!;
  const [coast, plains, grass] = ring(map, start, 2);
  map.starts = [start];
  for (const [i, terrain] of [
    [coast!, 'ter.coast'],
    [plains!, 'ter.plains'],
    [grass!, 'ter.grassland'],
  ] as const)
    Object.assign(map.tiles[i]!, { terrain, relief: 'flat' });
  const rules = {
    ...ctx.rules,
    records: {
      ...Object.fromEntries(
        Object.entries(ctx.rules.records).filter(([id]) => !id.startsWith('res.')),
      ),
      'res.rice': { yields: { food: 10 } },
      'res.cattle': { yields: { food: 10 } },
      'res.wheat': { yields: { food: 10 } },
      'res.fish': { yields: { food: 10 } },
    },
  };
  normalize(map, rules, 'standard', []);
  expect(map.tiles[grass!]!.resource).toBe('res.rice');
  expect(map.tiles[coast!]!.resource).toBe('res.fish');
  expect(map.tiles[plains!]!.resource).toBeNull();
});

test('WP-032-AC4 MAP-890: regular placement abandons an empty candidate list, last resort fills from land', () => {
  const { state, ctx } = makeState(
    Array.from({ length: 10 }, (_, r) => ' '.repeat(r % 2) + 'g.'.repeat(10)),
  );
  const { map } = state;
  const run = (lastResort: boolean) =>
    placeStarts(state.meta.setup, ctx.rules, map, map.tiles[0]!.landmass, 0, 10, 12, lastResort);
  expect(run(false)).toBeNull();
  expect(run(true)).toMatchObject({
    retry: false,
    starts: [expect.any(Number), expect.any(Number)],
  });
  expect(run(true)).toEqual(run(true));
});

test('WP-032-AC4 MAP-890: abandon a land map that cannot fit three starts and count all placement attempts', () => {
  const { state, ctx } = makeState(['g.'], {
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
  });
  const setup = {
    ...state.meta.setup,
    seed: 'retry-114',
    mapSize: 'mapsize.small' as const,
    startQuality: 'standard' as const,
    cityStateCount: 5,
  };
  const { map, mainlandA, mainlandB, landMask } = generateLand(setup, ctx.rules, 0);
  expect(landMask.accepted).toBe(true);
  expect(placeStarts(setup, ctx.rules, map, mainlandA, mainlandB, 0, 12)).toBeNull();
  const majors = setup.players.map(({ civType }, civ) => ({ civ, civType }));
  expect(generateMap(setup, majors, ctx.rules).log).toMatchObject({
    landAttempts: 2,
    landMaps: 2,
    placementAttempts: 5,
    fallback: false,
    failedChecks: [],
    relaxedStartDistance: null,
  });
});
