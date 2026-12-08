import { expect, test } from 'vitest';
import { hashState } from '#rules/api.ts';
import { generateLand } from '#rules/mapgen/land.ts';
import { distance, placeStarts, startFairness } from '#rules/mapgen/placement.ts';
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
