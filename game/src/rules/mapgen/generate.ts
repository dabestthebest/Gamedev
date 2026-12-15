import { roundHalfUp } from '#core/fixed.ts';
import { int, rngFor } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { isPassableLand } from '#rules/map/selectors.ts';
import type { CivId, CivTypeId } from '#rules/state/ids.ts';
import type { GameSetup, MapState } from '#rules/state/types.ts';
import { mapSize, mapType, validateMapSetup } from './inputs.ts';
import { components, generateLand } from './land.ts';
import { isFood, isGood, normalize, rebalanceHills } from './normalize.ts';
import {
  distance,
  isStartCandidate,
  placeStarts,
  ring,
  siteScore,
  startFairness,
} from './placement.ts';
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
      map.starts.every(
        (i) => isStartCandidate(map, i) && !map.tiles[i]!.resource && !map.tiles[i]!.naturalWonder,
      ),
  );
  test('F2', separated(map.starts, D));
  test(
    'F3',
    map.starts.every((a) =>
      map.starts.some((b) => a !== b && map.tiles[a]!.landmass === map.tiles[b]!.landmass),
    ),
  );
  const fairness = startFairness(map, rules, map.starts);
  test('F4', fairness.land);
  test('F5', fairness.expansion);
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
  const wonders = new Map<string, number[]>();
  for (const [i, tile] of map.tiles.entries()) {
    if (!tile.naturalWonder) continue;
    const previous = wonders.get(tile.naturalWonder) ?? [];
    previous.push(i);
    wonders.set(tile.naturalWonder, previous);
  }
  const groups = [...wonders.values()];
  test(
    'F11',
    groups.length === setup.players.length + 1 &&
      groups.every((group, index) =>
        groups
          .slice(index + 1)
          .every((other) => group.every((a) => other.every((b) => distance(map, a, b) >= 6))),
      ),
  );
  if (setup.villages)
    test(
      'F12',
      huts.length === roundHalfUp(map.tiles.filter((t) => t.landmass > 0).length * 20, 1000) &&
        map.starts.every((s) =>
          huts.some((h) => distance(map, s, h) >= 3 && distance(map, s, h) <= 6),
        ),
    );
  const land = map.tiles.filter((tile) => tile.landmass > 0);
  const shareWithin = (count: number, total: number, target: number, tolerance: number) =>
    total > 0 && Math.abs(Math.trunc((1000 * count) / total) - target) <= tolerance;
  const landTarget = mapType(rules, setup.mapType)?.landShare;
  test(
    'F13',
    landTarget !== undefined &&
      shareWithin(land.length, map.tiles.length, landTarget, 20) &&
      (
        [
          ['ter.grassland', 410, 40],
          ['ter.plains', 330, 40],
          ['ter.desert', 100, 30],
          ['ter.tundra', 120, 30],
          ['ter.snow', 40, 20],
        ] as const
      ).every(([terrain, target, tolerance]) =>
        shareWithin(
          land.filter((tile) => tile.terrain === terrain).length,
          land.length,
          target,
          tolerance,
        ),
      ) &&
      shareWithin(land.filter((tile) => tile.relief === 'hills').length, land.length, 180, 30) &&
      shareWithin(land.filter((tile) => tile.relief === 'mountain').length, land.length, 80, 20),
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
  if (
    majors.length !== setup.players.length ||
    majors.some(({ civ, civType }, i) => civ !== i || civType !== setup.players[i]!.civType)
  )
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
    mainlandB: 0,
    shortfalls: {},
  };
  type Attempt = Omit<MapGenResult, 'log'> & {
    biasScores: (number | null)[];
    shortfalls: Record<string, number>;
    failedChecks: string[];
    spacing: number;
    mainlandB: number;
  };
  type Land = ReturnType<typeof generateLand>;
  let best: Attempt | undefined;
  let bestLand: { land: Land; index: number } | undefined;
  let bestRejectedLand: { land: Land; index: number } | undefined;
  function place(
    land: Land,
    index: number,
    trial: number,
    min: number,
    relaxed = false,
  ): Attempt | 'retry' | undefined {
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
    if (sites.retry) return 'retry';
    map.starts = sites.starts;
    const { cityStateSites } = sites;
    const { naturalWonders, spacing } = placeWonders(
      map,
      rules,
      cityStateSites,
      setup.seed,
      attempt,
    );
    const shortfalls = placeResources(
      map,
      rules,
      cityStateSites,
      setup.seed,
      attempt,
      setup.startQuality === 'legendary',
      sites.biasTiles,
    );
    normalize(map, rules, setup.startQuality, cityStateSites, sites.biasTiles);
    rebalanceHills(map, rules, new Set([...cityStateSites, ...sites.biasTiles]));
    const placedVillages = setup.villages ? villages(map, cityStateSites, setup.seed, attempt) : [];
    const failedChecks = placementChecks(map, setup, rules, cityStateSites, placedVillages, min);
    if (!land.landMask.accepted && !failedChecks.includes('F14')) failedChecks.push('F14');
    return {
      map,
      cityStateSites,
      naturalWonders,
      spacing,
      mainlandB: land.mainlandB,
      biasScores: sites.biasScores,
      villages: placedVillages,
      shortfalls: { ...land.shortfalls, ...shortfalls },
      failedChecks,
    };
  }
  function result(placement: Attempt): MapGenResult {
    const { shortfalls, failedChecks, spacing, mainlandB, biasScores, ...placed } = placement;
    Object.assign(log, {
      shortfalls,
      failedChecks,
      nwSpacingRelaxed: spacing,
      mainlandB,
      biasScores,
    });
    return { ...placed, log };
  }
  function tryLand(land: Land, index: number) {
    log.landMaps++;
    bestLand ??= { land, index };
    let consecutiveStartFailures = 0;
    for (let trial = 0; trial < 10; trial++) {
      const candidate = place(land, index, trial, D);
      if (!candidate) break;
      if (candidate === 'retry') {
        if (++consecutiveStartFailures >= 2 && setup.startQuality !== 'standard') break;
        continue;
      }
      consecutiveStartFailures = 0;
      if (!candidate.failedChecks.length) return candidate;
      if (!best || candidate.failedChecks.length < best.failedChecks.length) {
        best = candidate;
        bestLand = { land, index };
      }
    }
  }
  for (let index = 0; index < 30 && log.landMaps < 8; index++) {
    const land = generateLand(setup, rules, index);
    log.landAttempts++;
    if (!land.landMask.accepted) {
      if (
        !bestRejectedLand ||
        land.landMask.mainlandShare > bestRejectedLand.land.landMask.mainlandShare
      )
        bestRejectedLand = { land, index };
      continue;
    }
    const candidate = tryLand(land, index);
    if (candidate) return result(candidate);
  }
  if (log.landMaps === 0 && bestRejectedLand)
    tryLand(bestRejectedLand.land, bestRejectedLand.index);
  log.fallback = true;
  const { land, index } = bestLand!;
  for (let min = D - 1; min >= 9; min--) {
    const candidate = place(land, index, 10 + (D - 1 - min), min);
    if (!candidate || candidate === 'retry') continue;
    if (!candidate.failedChecks.length) {
      log.relaxedStartDistance = min;
      return result(candidate);
    }
    if (!best || candidate.failedChecks.length < best.failedChecks.length) best = candidate;
  }
  if (!best) {
    const candidate = place(land, index, 10 + (D - 9), D, true);
    if (candidate !== 'retry') best = candidate;
  }
  if (!best) throw new Error('ERR_MAPGEN_SETUP: no eligible major starts');
  return result(best);
}
