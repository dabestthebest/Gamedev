import { expect, test } from 'vitest';
import { hashState } from '#rules/api.ts';
import { generateLand } from '#rules/mapgen/land.ts';
import { assignStarts, distance, placeStarts, startFairness } from '#rules/mapgen/placement.ts';
import { normalize } from '#rules/mapgen/normalize.ts';
import { legalResource, placeResources } from '#rules/mapgen/resources.ts';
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
    placeResources(map, placed.cityStateSites, setup.seed, 0, false);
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
