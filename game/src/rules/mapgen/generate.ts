import { roundHalfUp } from '#core/fixed.ts';
import { int, rngFor } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { baseTileValue, isPassableLand, pathDistances } from '#rules/map/selectors.ts';
import type { CivId, CivTypeId } from '#rules/state/ids.ts';
import type { GameSetup, MapState } from '#rules/state/types.ts';
import { mapSize, validateMapSetup } from './inputs.ts';
import { components, generateLand } from './land.ts';
import { isFood, isGood, normalize } from './normalize.ts';
import { distance, placeStarts, ring, siteScore } from './placement.ts';
import { placeResources } from './resources.ts';
import type { MapGenResult, MapGenLog } from './types.ts';
import { placeWonders } from './wonders.ts';

function villages(map: MapState, sites: number[], seed: string, attempt: number) {
  const total = roundHalfUp(map.tiles.filter((t) => t.landmass > 0).length * 20, 1000);
  const result: number[] = [];
  const rng = rngFor(seed, 'map', 'villages', attempt);
  function add(filter: (i: number) => boolean) {
    const options = map.tiles.flatMap((t, i) =>
      isPassableLand({ map }, i) &&
      !t.resource &&
      !t.naturalWonder &&
      filter(i) &&
      [...map.starts, ...sites, ...result].every((j) => distance(map, i, j) >= 3)
        ? [i]
        : [],
    );
    if (options.length) result.push(options[int(rng, 0, options.length - 1)]!);
    return options.length > 0;
  }
  for (const start of map.starts)
    add(
      (i) => map.tiles[start]!.landmass === map.tiles[i]!.landmass && distance(map, i, start) <= 6,
    );
  while (result.length < total && add(() => true)) {}
  return result;
}

export function placementChecks(
  map: MapState,
  setup: GameSetup,
  rules: Ruleset,
  sites: number[],
  huts: number[],
  D: number,
) {
  const checks: string[] = [];
  const test = (name: string, pass: boolean) => {
    if (!pass) checks.push(name);
  };
  const separated = (tiles: number[], min: number) =>
    tiles.every((a, index) => tiles.slice(index + 1).every((b) => distance(map, a, b) >= min));
  test(
    'F1',
    new Set(map.starts).size === setup.players.length &&
      map.starts.every((i) => isPassableLand({ map }, i)),
  );
  test('F2', separated(map.starts, D));
  test(
    'F3',
    map.starts.every((a) =>
      map.starts.some((b) => a !== b && map.tiles[a]!.landmass === map.tiles[b]!.landmass),
    ),
  );
  const shares = map.starts.map(() => [] as [number, number][]);
  const paths = map.starts.map((start) => pathDistances({ map }, [start], map.tiles.length));
  for (const i of map.tiles.keys()) {
    let closest = -1,
      d = Infinity;
    paths.forEach((path, index) => {
      const distance = path.get(i) ?? Infinity;
      if (distance < d) {
        closest = index;
        d = distance;
      }
    });
    if (closest >= 0) shares[closest]!.push([i, d]);
  }
  const shareSizes = shares.map(
    (part) => part.filter(([i, d]) => d <= 10 && baseTileValue(rules, map.tiles[i]!) >= 3).length,
  );
  test('F4', 100 * Math.max(...shareSizes) <= 130 * Math.min(...shareSizes));
  const room = shares.map((part, index) => {
    const used = [map.starts[index]!];
    for (const [i] of part.sort((a, b) => a[1] - b[1] || a[0] - b[0])) {
      if (
        map.tiles[i]!.terrain !== 'ter.snow' &&
        used.every((s) => distance(map, i, s) >= 4) &&
        pathDistances({ map }, [i], 2).size >= 8
      )
        used.push(i);
    }
    return used.length - 1;
  });
  test('F5', Math.min(...room) >= 5 && 100 * Math.max(...room) <= 140 * Math.min(...room));
  const luxuries = new Set(
    [
      'wine',
      'silk',
      'spices',
      'incense',
      'cotton',
      'dyes',
      'furs',
      'ivory',
      'salt',
      'silver',
      'diamonds',
      'marble',
      'pearls',
      'whales',
    ].map((id) => 'res.' + id),
  );
  test(
    'F6',
    map.starts.every(
      (i) =>
        [1, 2, 3]
          .flatMap((d) => ring(map, i, d))
          .filter((j) => {
            const id = map.tiles[j]!.resource;
            return id !== null && luxuries.has(id);
          }).length === (setup.startQuality === 'legendary' ? 4 : 3),
    ),
  );
  test(
    'F7',
    map.starts.every((start) =>
      ['horses', 'iron', 'niter', 'coal', 'oil'].every((name) => {
        const near = name === 'horses' || name === 'iron';
        return (near ? [2, 3] : [3, 4, 5, 6]).some((d) =>
          ring(map, start, d).some(
            (i) =>
              map.tiles[i]!.resource === 'res.' + name &&
              (near || map.tiles[i]!.landmass === map.tiles[start]!.landmass),
          ),
        );
      }),
    ),
  );
  test(
    'F8',
    map.starts.every(
      (i) =>
        [...ring(map, i, 1), ...ring(map, i, 2)].filter((j) => isFood(map, rules, j)).length >= 2,
    ),
  );
  if (setup.startQuality !== 'standard') {
    const scores = map.starts.map((i) => siteScore(map, rules, i));
    test(
      'F9',
      1000 * Math.min(...scores) >= 900 * Math.max(...scores) &&
        map.starts.every((i) =>
          [1, 2, 3].every(
            (d) => ring(map, i, d).filter((j) => isGood(map, rules, j)).length >= d + 1,
          ),
        ),
    );
  }
  test(
    'F10',
    sites.length === setup.cityStateCount &&
      separated(sites, 6) &&
      sites.every((s) => map.starts.every((a) => distance(map, s, a) >= 7)),
  );
  test(
    'F11',
    new Set(map.tiles.flatMap((tile) => (tile.naturalWonder ? [tile.naturalWonder] : []))).size ===
      setup.players.length + 1,
  );
  if (setup.villages)
    test(
      'F12',
      huts.length === roundHalfUp(map.tiles.filter((t) => t.landmass > 0).length * 20, 1000) &&
        map.starts.every((s) =>
          huts.some((h) => distance(map, s, h) >= 3 && distance(map, s, h) <= 6),
        ),
    );
  const masses = new Set(map.tiles.filter((t) => t.landmass > 0).map((t) => t.landmass));
  test(
    'F14',
    [...masses].every(
      (id) =>
        components(map, (i) => map.tiles[i]!.landmass === id && isPassableLand({ map }, i))
          .length <= 1,
    ),
  );
  return checks;
}

export function generateMap(
  setup: GameSetup,
  majors: { civ: CivId; civType: CivTypeId }[],
  rules: Ruleset,
): MapGenResult {
  const valid = validateMapSetup(setup, rules);
  if (!valid.ok) throw new Error(valid.reason + ': ' + valid.params.field);
  if (majors.length !== setup.players.length || majors.some(({ civ }, i) => civ !== i))
    throw new Error('ERR_MAPGEN_SETUP: majors');
  const D = mapSize(rules, setup.mapSize)!.startMinDistance;
  const log: MapGenLog = {
    landAttempts: 0,
    landMaps: 0,
    placementAttempts: 0,
    fallback: false,
    failedChecks: [],
    relaxedStartDistance: null,
    nwSpacingRelaxed: 0,
    shortfalls: {},
  };
  type Attempt = Omit<MapGenResult, 'log'> & {
    shortfalls: Record<string, number>;
    failedChecks: string[];
    spacing: number;
  };
  type Land = ReturnType<typeof generateLand>;
  let best: Attempt | undefined;
  let bestLand: { land: Land; index: number } | undefined;
  function place(
    land: Land,
    index: number,
    trial: number,
    min: number,
    relaxed = false,
  ): Attempt | undefined {
    log.placementAttempts++;
    const map: MapState = {
      ...land.map,
      tiles: land.map.tiles.map((tile) => ({ ...tile })),
    };
    const attempt = 100 * index + trial;
    const sites = placeStarts(
      setup,
      rules,
      map,
      land.mainlandA,
      land.mainlandB,
      attempt,
      min,
      relaxed,
    );
    if (!sites) return;
    map.starts = sites.starts;
    const { cityStateSites } = sites;
    const { naturalWonders, spacing } = placeWonders(map, cityStateSites, setup.seed, attempt);
    const shortfalls = placeResources(
      map,
      cityStateSites,
      setup.seed,
      attempt,
      setup.startQuality === 'legendary',
    );
    normalize(map, rules, setup.startQuality, cityStateSites);
    const placedVillages = setup.villages ? villages(map, cityStateSites, setup.seed, attempt) : [];
    return {
      map,
      cityStateSites,
      naturalWonders,
      spacing,
      villages: placedVillages,
      shortfalls,
      failedChecks: placementChecks(map, setup, rules, cityStateSites, placedVillages, min),
    };
  }
  function result(placement: Attempt): MapGenResult {
    const { shortfalls, failedChecks, spacing, ...placed } = placement;
    Object.assign(log, { shortfalls, failedChecks, nwSpacingRelaxed: spacing });
    return { ...placed, log };
  }
  for (let index = 0; index < 8; index++) {
    const land = generateLand(setup, rules, index);
    log.landAttempts++;
    log.landMaps++;
    bestLand ??= { land, index };
    for (let trial = 0; trial < 10; trial++) {
      const candidate = place(land, index, trial, D);
      if (!candidate) break;
      if (!candidate.failedChecks.length) return result(candidate);
      if (!best || candidate.failedChecks.length < best.failedChecks.length) {
        best = candidate;
        bestLand = { land, index };
      }
    }
  }
  log.fallback = true;
  const { land, index } = bestLand!;
  for (let min = D - 1; min >= 9; min--) {
    const candidate = place(land, index, 10 + (D - 1 - min), min);
    if (!candidate) continue;
    if (!candidate.failedChecks.length) {
      log.relaxedStartDistance = min;
      return result(candidate);
    }
    if (!best || candidate.failedChecks.length < best.failedChecks.length) best = candidate;
  }
  best ??= place(land, index, 11 + (D - 9), D, true);
  if (!best) throw new Error('ERR_MAPGEN_SETUP: no eligible major starts');
  return result(best);
}
