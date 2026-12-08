import { expect, test } from 'vitest';
import { hashState } from '#rules/api.ts';
import {
  isLand,
  isPassableLand,
  neighbour,
  neighbours,
  riverBetween,
} from '#rules/map/selectors.ts';
import { checkLandMask, components, fbm, generateLand } from '#rules/mapgen/land.ts';
import { generateMap } from '#rules/mapgen/generate.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-011-AC1 WP-011-AC2 WP-011-AC4 WP-011-AC6 MAP-145 MAP-200 MAP-310 MAP-410 MAP-480: integer noise, connected passes and classified water', () => {
  const { state, ctx } = makeState(['g.']);
  expect(fbm([1, 2, 3, 4], 20, 13, 1, 64)).toBe(55803);
  expect(fbm([1, 2, 3, 4], 100, 77, 4, 64)).toBe(340540);
  expect(fbm([1, 2, 3, 4], 333, 210, 6, 152)).toBe(905832);
  const setup = { ...state.meta.setup, seed: 'climate', mapSize: 'mapsize.small' as const };
  const { map, mainlandA, mainlandB } = generateLand(setup, ctx.rules, 0);
  expect(mainlandA).not.toBe(mainlandB);
  expect(hashState(map)).toBe(hashState(generateLand(setup, ctx.rules, 0).map));
  for (const id of new Set(map.tiles.map((tile) => tile.landmass))) {
    if (id)
      expect(
        components(map, (i) => map.tiles[i]!.landmass === id && isPassableLand({ map }, i)),
      ).toHaveLength(1);
  }
  expect(map.tiles.some((tile) => tile.feature === 'feat.rainforest')).toBe(true);
  expect(map.rivers.length).toBeGreaterThan(0);
  for (const river of map.rivers) {
    expect(river.edges.length).toBeGreaterThanOrEqual(4);
    for (const [a, dir] of river.edges) {
      const b = neighbour({ map }, a, dir)!;
      expect(a).toBeLessThan(b);
      expect(riverBetween({ map }, b, a)).toBe(true);
    }
  }
  map.tiles.forEach((tile, i) => {
    if (tile.terrain === 'ter.ocean')
      expect(neighbours({ map }, i).some((n) => isLand({ map }, n))).toBe(false);
    if (tile.feature === 'feat.ice') expect(tile.terrain).toBe('ter.ocean');
  });
});

test('WP-011-AC3 WP-011-AC5 MAP-250 MAP-430: reject a fragmented land mask and replay its river paths', () => {
  const { state, ctx } = makeState(['g.g.g.g.~.~.g.g.']);
  expect(checkLandMask(state.map, null, false)).toEqual({ mainlandShare: 666, accepted: false });
  const setup = { ...state.meta.setup, seed: 'river-sink', mapSize: 'mapsize.small' as const };
  const generate = () => generateLand(setup, ctx.rules, 0);
  const first = generate();
  expect(first.map.rivers.length).toBeGreaterThan(0);
  expect(generate()).toEqual(first);
});

test('WP-011-AC7 MAP-490 MAP-500: feature bands stay within the cap and feature shortfalls reach diagnostics', () => {
  const { state, ctx } = makeState(['g.']);
  const setup = { ...state.meta.setup, seed: 'climate', mapSize: 'mapsize.small' as const };
  const { map, shortfalls } = generateLand(setup, ctx.rules, 0);
  for (let row = 0; row < map.height; row += 5) {
    const band = map.tiles.slice(row * map.width, (row + 5) * map.width);
    const forests = band.filter(
      ({ feature }) => feature === 'feat.woods' || feature === 'feat.rainforest',
    );
    const land = band.filter((_, i) => isLand({ map }, row * map.width + i));
    expect(forests.length).toBeLessThanOrEqual(Math.floor((450 * land.length) / 1000));
  }
  const land = map.tiles.filter((_, i) => isLand({ map }, i)).length;
  const oases = map.tiles.filter(({ feature }) => feature === 'feat.oasis').length;
  expect(oases + (shortfalls['feat.oasis'] ?? 0)).toBe(Math.round(land / 100));
  const majors = setup.players.map(({ civType }, civ) => ({ civType, civ }));
  const result = generateMap(setup, majors, ctx.rules);
  const selectedLand = generateLand(setup, ctx.rules, result.log.landAttempts - 1);
  expect(result.log.fallback).toBe(false);
  for (const feature of ['feat.rainforest', 'feat.woods', 'feat.marsh', 'feat.oasis'])
    expect(result.log.shortfalls[feature]).toBe(selectedLand.shortfalls[feature]);
});
