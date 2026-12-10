import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { wonderStrength } from '#rules/combat/math.ts';
import { transact } from '#rules/engine/transaction.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { generateLand } from '#rules/mapgen/land.ts';
import { distance, placeStarts } from '#rules/mapgen/placement.ts';
import { placeWonders } from '#rules/mapgen/wonders.ts';
import { stepCost } from '#rules/movement/selectors.ts';
import { tileYield } from '#rules/tiles/selectors.ts';
import { routeYields } from '#rules/trade/yields.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-101-AC1 WP-101-AC2 WP-101-AC3 WP-101-AC6 MAP-630 MAP-640 MAP-650 MAP-670 MAP-680 MAP-690 WORLD-600 WORLD-610: sites and wonder shapes are separated and repeatable', () => {
  const { state, ctx } = makeState(['g.']);
  const setup = {
    ...state.meta.setup,
    seed: 'placement',
    mapSize: 'mapsize.small' as const,
    cityStateCount: 2,
  };
  function run() {
    const { map, mainlandA, mainlandB } = generateLand(setup, ctx.rules, 0);
    const placed = placeStarts(setup, ctx.rules, map, mainlandA, mainlandB, 0, 12);
    if (!placed || placed.retry) throw new Error('Expected usable starts');
    const { cityStateSites } = placed;
    expect(cityStateSites).toHaveLength(2);
    expect(cityStateSites.map((tile) => map.tiles[tile]!.landmass)).toEqual([mainlandB, mainlandA]);
    expect(distance(map, cityStateSites[0]!, cityStateSites[1]!)).toBeGreaterThanOrEqual(6);
    map.starts = placed.starts;
    for (const site of cityStateSites) {
      expect(map.tiles[site]!.feature).toBeNull();
      expect(map.starts.every((start) => distance(map, site, start) >= 7)).toBe(true);
    }
    const { naturalWonders, spacing } = placeWonders(map, ctx.rules, cityStateSites, setup.seed, 0);
    const occupied: number[] = [];
    expect(Object.keys(naturalWonders)).toHaveLength(3);
    for (const [id, tiles] of Object.entries(naturalWonders)) {
      expect(tiles).toHaveLength(Number(ctx.rules.records[id]?.tiles));
      if (tiles.length === 2) expect(neighbours({ map }, tiles[0]!).includes(tiles[1]!)).toBe(true);
      for (const tile of tiles) {
        expect(map.tiles[tile]).toMatchObject({ naturalWonder: id, feature: null, resource: null });
        expect(cityStateSites.every((site) => distance(map, tile, site) >= 3)).toBe(true);
        expect(map.starts.every((start) => distance(map, tile, start) >= 6)).toBe(true);
        expect(occupied.every((other) => distance(map, tile, other) >= (spacing ? 6 : 8))).toBe(
          true,
        );
      }
      occupied.push(...tiles);
    }
    return { cityStateSites, naturalWonders, spacing };
  }
  expect(run()).toEqual(run());
});

test('WP-101-AC4 WORLD-620 WORLD-630 WORLD-640 WORLD-650: adjacent yields count a two-tile wonder once and passing Matterhorn trains a unit', () => {
  const { state, ctx, tiles, units } = makeState(['gAgTg.g.gMg.gW', ' gZpHgKg.~R~.g.'], {
    units: { W: { owner: 0, type: 'unit.warrior' } },
    tiles: {
      A: { relief: 'hills' },
      T: { naturalWonder: 'nw.torres_del_paine' },
      Z: { naturalWonder: 'nw.torres_del_paine' },
      H: { relief: 'hills', feature: 'feat.woods' },
      K: { naturalWonder: 'nw.mount_kilimanjaro', relief: 'mountain' },
      M: { naturalWonder: 'nw.matterhorn', relief: 'mountain' },
      R: { naturalWonder: 'nw.great_barrier_reef' },
    },
  });
  const hills = tileYield(state, ctx, tiles.H!, 0);
  expect(
    hills.production.parts.filter(({ label }) => label === 'nw.torres_del_paine'),
  ).toMatchObject([{ value: 20 }]);
  expect(tileYield(state, ctx, tiles.R!, 0).science.total).toBe(20);
  const from = tiles.W!;
  const to = from - 1;
  const unit = units.W!;
  expect(applyCommand(state, { type: 'MoveUnit', civ: 0, unit, path: [to] }, ctx).ok).toBe(true);
  expect(state.world.alpineUnits).toEqual([unit]);
  state.map.tiles[from]!.relief = 'hills';
  expect(stepCost(state, ctx, unit, to, from)?.total).toBe(4);
  expect(wonderStrength(state, ctx, state.units[unit]!)).toEqual([]);
  expect(applyCommand(state, { type: 'MoveUnit', civ: 0, unit, path: [from] }, ctx).ok).toBe(true);
  expect(wonderStrength(state, ctx, state.units[unit]!)).toMatchObject([
    { label: 'nw.matterhorn', value: 3 },
  ]);
});

test('WP-101-AC5 WORLD-660: Cerro de Potosi adds gold only to international routes from an adjacent territory', () => {
  const { state, ctx, tiles, units } = makeState(['gAg.gWg.gBg.g.g.gC'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      C: { owner: 1, type: 'unit.settler' },
    },
    tiles: { W: { naturalWonder: 'nw.cerro_de_potosi', relief: 'mountain' } },
  });
  state.world.naturalWonders['nw.cerro_de_potosi'] = {
    tiles: [tiles.W!],
    discoveredBy: [],
    firstTurn: null,
  };
  for (const [label, civ] of [
    ['A', 0],
    ['B', 0],
    ['C', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  const city = (label: string) => state.map.tiles[tiles[label]!]!.city!;
  const gold = (origin: string, destination: string) => {
    const route = {
      id: 0,
      owner: 0,
      trader: 0,
      origin: city(origin),
      destination: city(destination),
      path: [tiles[origin]!, tiles[destination]!],
      started: 1,
      lockedUntil: 1,
      pathPos: 0,
      dir: 1 as const,
    };
    state.trade.routes[route.id] = route;
    return routeYields(state, ctx, route).gold.parts.filter(
      ({ label }) => label === 'nw.cerro_de_potosi',
    );
  };
  expect(gold('A', 'C')).toMatchObject([{ value: 30 }]);
  expect(gold('A', 'B')).toEqual([]);
  const adjacent = state.map.tiles[tiles.W! - 1]!;
  adjacent.city = adjacent.owner = null;
  expect(gold('A', 'C')).toEqual([]);
});

test('WP-101-AC1 WP-101-AC5 WORLD-670 WORLD-680: same-turn discoverers earn first gold once and only a recon discoverer gains XP', () => {
  const { state, ctx, tiles, units } = makeState(['gSgAg.g.g.gW'], {
    units: { S: { owner: 0, type: 'unit.scout' } },
    gold: { 0: 0, 1: 0 },
    tiles: { W: { naturalWonder: 'nw.uluru' } },
  });
  const wonder = 'nw.uluru';
  state.tech.civs[0] = {
    known: [],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  state.world.naturalWonders[wonder] = { tiles: [tiles.W!], discoveredBy: [], firstTurn: null };
  const result = applyCommand(
    state,
    { type: 'MoveUnit', civ: 0, unit: units.S!, path: [tiles.A!] },
    ctx,
  );
  if (!result.ok) throw new Error(result.reason);
  expect(result.events).toContainEqual(
    expect.objectContaining({
      type: 'NaturalWonderDiscovered',
      civ: 0,
      wonder,
      first: true,
      unit: units.S,
    }),
  );
  expect(state.units[units.S!]!.xp).toBe(10);
  expect(state.tech.civs[0]!.boosted['tech.astrology']).toBeDefined();
  const reveal = () =>
    transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, 1, [tiles.W!]), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
  expect(reveal()).toContainEqual(
    expect.objectContaining({
      type: 'NaturalWonderDiscovered',
      civ: 1,
      wonder,
      first: true,
      unit: null,
    }),
  );
  expect(reveal()).toEqual([]);
  expect(state.world.naturalWonders[wonder]).toMatchObject({ discoveredBy: [0, 1], firstTurn: 1 });
  expect(state.civs.map(({ gold }) => gold)).toEqual([500, 500, 0, 0]);
});
