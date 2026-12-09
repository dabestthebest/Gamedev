import { expect, test } from 'vitest';
import { hashState } from '#rules/api.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { generateLand } from '#rules/mapgen/land.ts';
import {
  assignStarts,
  distance,
  isStartCandidate,
  placeStarts,
  ring,
  siteScore,
  startFairness,
} from '#rules/mapgen/placement.ts';
import { normalize } from '#rules/mapgen/normalize.ts';
import {
  legalResource,
  placeResources,
  resourceTotals,
  strategicFill,
} from '#rules/mapgen/resources.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-012-AC1 WP-012-AC2 WP-012-AC4 WP-012-AC6 MAP-530 MAP-610 MAP-710: place separate starts and legal resources deterministically', () => {
  const { state, ctx } = makeState(['g.']);
  const setup = { ...state.meta.setup, seed: 'placement', mapSize: 'mapsize.small' as const };
  function generate() {
    const { map, mainlandA, mainlandB } = generateLand(setup, ctx.rules, 0);
    const placed = placeStarts(setup, ctx.rules, map, mainlandA, mainlandB, 0, 12);
    expect(placed).toMatchObject({ retry: false });
    if (!placed || placed.retry) throw new Error('Expected usable starts');
    map.starts = placed.starts;
    expect(
      startFairness(
        map,
        ctx.rules,
        [...placed.starts].sort((a, b) => a - b),
      ),
    ).toEqual({
      land: true,
      expansion: true,
    });
    expect(distance(map, map.starts[0]!, map.starts[1]!)).toBeGreaterThanOrEqual(12);
    placeResources(map, ctx.rules, placed.cityStateSites, setup.seed, 0, false);
    expect(map.tiles.filter((tile) => tile.resource).length).toBeGreaterThan(70);
    map.tiles.forEach((tile, i) => {
      if (!tile.resource) return;
      expect(map.starts.every((start) => distance(map, start, i) > 1)).toBe(true);
      expect(
        legalResource(tile, tile.resource.slice(4) as Parameters<typeof legalResource>[1]),
      ).toBe(true);
    });
    return map;
  }
  expect(hashState(generate())).toBe(hashState(generate()));
});

test('WP-012-AC3 WP-012-AC5 MAP-570 MAP-580: a narrow strip has no expansion room', () => {
  const { state, ctx } = makeState(['g.g.g.g.g.g.g.g.g.g.g.g.g.g.g.g.g.g.g.g.']);
  expect(startFairness(state.map, ctx.rules, [0, 19])).toEqual({ land: true, expansion: false });
});

test('WP-012-AC3 WP-012-AC4 MAP-600 MAP-610: strongest start bias assigns first and protects its matched tiles', () => {
  const { state, ctx, tiles } = makeState(
    ['g.g.g.g.g.g.g.', ' g.g.g.g.g.g.g.', 'g.gAgXg.g.gBg.', ' g.g.g.g.g.g.g.'],
    { civs: [{ civType: 'civ.korea' }, { civType: 'civ.england' }] },
  );
  const { map } = state;
  map.tiles[tiles.X!]!.terrain = 'ter.coast';
  map.tiles[tiles.X!]!.landmass = 0;
  const rain = tiles.B! - 1;
  map.tiles[rain]!.feature = 'feat.rainforest';
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      'civ.korea': { startBias: [{ kind: 'feature', target: 'feat.rainforest', tier: 2 }] },
      'civ.england': { startBias: [{ kind: 'coast', target: null, tier: 1 }] },
    },
  };
  const assign = () => assignStarts(map, rules, state.meta.setup, 0, [tiles.B!, tiles.A!]);
  const assigned = assign();
  expect(assigned.starts).toEqual([tiles.B, tiles.A]);
  expect(assigned.biasTiles).toEqual(new Set([tiles.X, rain]));
  expect(assign()).toEqual(assigned);
  map.starts = assigned.starts;
  normalize(map, rules, 'balanced', [], assigned.biasTiles);
  expect(map.tiles[rain]).toMatchObject({ feature: 'feat.rainforest', relief: 'flat' });
});

test('WP-012-AC5 MAP-740 MAP-790: convert legal strategic sites and redistribute unavailable bonuses', () => {
  const { state, ctx } = makeState(
    Array.from({ length: 20 }, (_, row) => ' '.repeat(row % 2) + 'g.'.repeat(20)),
  );
  const { map } = state;
  map.starts = [105, 315];
  const errors = placeResources(map, ctx.rules, [], 'flat-grass', 0, false);
  for (const start of map.starts) {
    for (const [id, lo, hi] of [
      ['res.iron', 2, 3],
      ['res.coal', 3, 6],
      ['res.oil', 3, 6],
    ] as const) {
      expect(
        map.tiles.some(
          (tile, i) =>
            tile.resource === id && distance(map, start, i) >= lo && distance(map, start, i) <= hi,
        ),
      ).toBe(true);
    }
  }
  expect(errors['res.wheat']).toBeUndefined();
  expect(
    map.tiles.some(
      ({ resource, terrain, relief }) =>
        resource === 'res.iron' && terrain === 'ter.grassland' && relief === 'hills',
    ),
  ).toBe(true);
  const bonuses = ['res.rice', 'res.cattle', 'res.sheep', 'res.stone', 'res.copper'];
  expect(map.tiles.filter(({ resource }) => resource && bonuses.includes(resource))).toHaveLength(
    71,
  );
});

test('WP-012-AC6 MAP-780: eight remaining strategic copies divide in registry order', () => {
  expect(strategicFill(23, 15)).toEqual([
    { name: 'iron', count: 2 },
    { name: 'horses', count: 2 },
    { name: 'niter', count: 2 },
    { name: 'coal', count: 1 },
    { name: 'oil', count: 1 },
  ]);
});

test('WP-012-AC4 MAP-700: land and coast counts produce the canonical resource budgets', () => {
  expect(resourceTotals(636, 160)).toEqual({
    landLuxury: 37,
    strategic: 35,
    landBonus: 113,
    seaLuxury: 3,
    seaBonus: 16,
  });
});

test('WP-012-AC2 MAP-530: one mountain and two coast tiles pass, but two mountains or three coast tiles fail', () => {
  const { state } = makeState(
    Array.from({ length: 15 }, (_, row) => ' '.repeat(row % 2) + 'g.'.repeat(15)),
  );
  const center = 112;
  const [east, southeast, southwest, west] = neighbours(state, center).map(
    (i) => state.map.tiles[i]!,
  );
  east!.terrain = 'ter.coast';
  southeast!.relief = 'mountain';
  southwest!.relief = 'mountain';
  expect(isStartCandidate(state.map, center)).toBe(false);
  southwest!.relief = 'flat';
  southwest!.terrain = 'ter.coast';
  expect(isStartCandidate(state.map, center)).toBe(true);
  west!.terrain = 'ter.coast';
  expect(isStartCandidate(state.map, center)).toBe(false);
});

test('WP-012-AC2 MAP-540: exact unjittered ring score includes fresh water and hill bonuses', () => {
  const { state, ctx } = makeState(
    Array.from({ length: 9 }, (_, row) => ' '.repeat(row % 2) + 'g.'.repeat(9)),
  );
  const { map } = state;
  const center = 40;
  for (const i of ring(map, center, 2)) map.tiles[i]!.terrain = 'ter.plains';
  for (const i of ring(map, center, 3)) map.tiles[i]!.relief = 'hills';
  map.tiles[center]!.rivers = 1;
  map.tiles[center + 1]!.rivers = 8;
  expect(siteScore(map, ctx.rules, center)).toBe(444);
  map.tiles[center]!.relief = 'hills';
  expect(siteScore(map, ctx.rules, center)).toBe(454);
});
