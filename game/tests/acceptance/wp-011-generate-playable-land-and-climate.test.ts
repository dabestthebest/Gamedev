import { expect, test } from 'vitest';
import { hashState } from '#rules/api.ts';
import {
  isLand,
  isPassableLand,
  neighbour,
  neighbours,
  riverBetween,
} from '#rules/map/selectors.ts';
import { checkLandMask, classifyWater, components, fbm, generateLand } from '#rules/mapgen/land.ts';
import { nextRiverStep } from '#rules/mapgen/rivers.ts';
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

test('WP-011-AC3 MAP-240 MAP-410: nine water tiles form a lake, ten form a non-lake body', () => {
  const interior = 'g.' + 'o.'.repeat(9) + 'g.' + 'o.'.repeat(10) + 'g.';
  const land = 'g.'.repeat(interior.length / 2);
  const { state } = makeState([land, ' ' + interior, land]);
  const { map } = state;
  classifyWater(map);
  const middle = map.tiles.slice(map.width, 2 * map.width);
  expect(middle.slice(1, 10).map(({ terrain }) => terrain)).toEqual(Array(9).fill('ter.lake'));
  expect(middle.slice(11, 21).map(({ terrain }) => terrain)).toEqual(Array(10).fill('ter.coast'));
  expect(middle[1]?.waterBody).not.toBe(middle[11]?.waterBody);
});

test('WP-011-AC5 MAP-430 MAP-440: river edges prefer mouths, lower elevation, nearer water, then lower edge key', () => {
  const step = (edge: number, height: number, distance: number) => ({
    edge,
    far: { height, distance },
  });
  const choose = (a: ReturnType<typeof step>, b: ReturnType<typeof step>) =>
    nextRiverStep([a, b], (left, right) => left - right)?.edge;
  expect(choose(step(1, 1500, 1), step(2, -1, 0))).toBe(2);
  expect(choose(step(1, 1500, 1), step(2, 1200, 2))).toBe(2);
  expect(choose(step(1, 1200, 2), step(2, 1200, 1))).toBe(2);
  expect(choose(step(2, 1200, 1), step(1, 1200, 1))).toBe(1);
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
