import { hexDistance, hexRing, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import { int, rngFor } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  baseTileValue,
  hasFreshWater,
  hasRiver,
  isCoastal,
  isImpassable,
  isLand,
  isPassableLand,
  neighbours,
  pathDistances,
} from '#rules/map/selectors.ts';
import type { GameSetup, MapState } from '#rules/state/types.ts';

const origin = (map: MapState, i: number) => toAxial(tileOffset(i, map.width));
export const distance = (map: MapState, a: number, b: number) =>
  hexDistance(origin(map, a), origin(map, b));
export function ring(map: MapState, i: number, radius: number) {
  return hexRing(origin(map, i), radius).flatMap((hex) => {
    const index = tileIndex(toOffset(hex), map.width, map.height);
    return index === null ? [] : [index];
  });
}
export function siteScore(map: MapState, rules: Ruleset, tile: number) {
  return (
    [1, 2, 3].reduce(
      (sum, d) =>
        sum +
        (4 - d) * ring(map, tile, d).reduce((v, i) => v + baseTileValue(rules, map.tiles[i]!), 0),
      0,
    ) +
    (hasFreshWater({ map }, tile) ? 30 : 0) +
    (isCoastal({ map }, tile) ? 15 : 0) +
    (map.tiles[tile]!.relief === 'hills' ? 10 : 0)
  );
}

export function startFairness(map: MapState, rules: Ruleset, starts: readonly number[]) {
  return fairnessSearch(map, rules)(starts);
}

function fairnessSearch(map: MapState, rules: Ruleset) {
  const usable = map.tiles.map((tile) => baseTileValue(rules, tile) >= 3);
  const expandable: (boolean | undefined)[] = [];
  const cache = new Map<number, { steps: Int32Array; ordered: number[] }>();
  function paths(start: number) {
    const cached = cache.get(start);
    if (cached) return cached;
    const distances = pathDistances({ map }, [start], map.tiles.length);
    const steps = new Int32Array(map.tiles.length).fill(map.tiles.length + 1);
    for (const [tile, d] of distances) steps[tile] = d;
    const ordered = [...distances.keys()].sort((a, b) => steps[a]! - steps[b]! || a - b);
    const result = { steps, ordered };
    cache.set(start, result);
    return result;
  }
  const owners = new Int32Array(map.tiles.length);
  return (starts: readonly number[], requireLand = false) => {
    const distances = starts.map(paths);
    const usableLand = starts.map(() => 0);
    for (const tile of map.tiles.keys()) {
      let owner = -1;
      let steps = map.tiles.length + 1;
      for (let seat = 0; seat < distances.length; seat++) {
        const d = distances[seat]!.steps[tile]!;
        if (d < steps) {
          steps = d;
          owner = seat;
        }
      }
      owners[tile] = owner;
      if (steps <= 10 && usable[tile]) usableLand[owner]!++;
    }
    const land =
      usableLand.length > 0 && 100 * Math.max(...usableLand) <= 130 * Math.min(...usableLand);
    if (requireLand && !land) return { land, expansion: false };
    const sites = distances.map(({ ordered }, seat) => {
      const marked = [starts[seat]!];
      for (const tile of ordered) {
        if (owners[tile] !== seat || map.tiles[tile]!.terrain === 'ter.snow') continue;
        if (!marked.every((site) => distance(map, site, tile) >= 4)) continue;
        if ((expandable[tile] ??= pathDistances({ map }, [tile], 2).size >= 8)) marked.push(tile);
      }
      return marked.length - 1;
    });
    const min = Math.min(...sites);
    return { land, expansion: min >= 5 && 100 * Math.max(...sites) <= 140 * min };
  };
}

const inStartRows = (map: MapState, tile: number) => {
  const outside = Math.trunc((map.height * 150) / 1000);
  const { row } = tileOffset(tile, map.width);
  return row >= outside && row < map.height - outside;
};

type StartBias = {
  kind: 'coast' | 'river' | 'hills' | 'terrain' | 'feature';
  target: string | null;
  tier: 1 | 2 | 3;
};

export function assignStarts(
  map: MapState,
  rules: Ruleset,
  setup: Pick<GameSetup, 'seed' | 'players'>,
  attempt: number,
  sites: readonly number[],
) {
  const free = [...sites].sort((a, b) => a - b);
  const rng = rngFor(setup.seed, 'map', 'assign', attempt);
  const starts: number[] = [];
  const biasScores: (number | null)[] = [];
  const biasTiles = new Set<number>();
  const seats = setup.players.map(({ civType }, civ) => {
    const biases = (rules.records[civType]?.startBias ?? []) as readonly StartBias[];
    return { civ, biases, tier: Math.min(4, ...biases.map(({ tier }) => tier)) };
  });
  function matches(site: number, { kind, target }: StartBias) {
    if (kind === 'coast') {
      const tiles = neighbours({ map }, site).filter((i) => map.tiles[i]!.terrain === 'ter.coast');
      return { count: isCoastal({ map }, site) ? 6 : 0, tiles };
    }
    const tiles = [1, 2, 3]
      .flatMap((radius) => ring(map, site, radius))
      .filter((i) => {
        const tile = map.tiles[i]!;
        switch (kind) {
          case 'river':
            return hasRiver({ map }, i);
          case 'hills':
            return tile.relief === 'hills';
          case 'terrain':
            return tile.terrain === target;
          case 'feature':
            return tile.feature === target;
        }
      });
    return { count: kind === 'river' ? (hasRiver({ map }, site) ? 6 : 0) : tiles.length, tiles };
  }
  for (const { civ, biases } of seats.sort((a, b) => a.tier - b.tier || a.civ - b.civ)) {
    if (!biases.length) {
      starts[civ] = free.splice(int(rng, 0, free.length - 1), 1)[0]!;
      biasScores[civ] = null;
      continue;
    }
    const candidates = free.map((site) => {
      const tiles: number[] = [];
      let score = 0;
      for (const bias of biases) {
        const matched = matches(site, bias);
        if (!matched.count) continue;
        score += (1 << (3 - bias.tier)) * matched.count;
        tiles.push(...matched.tiles);
      }
      return { site, score, tiles };
    });
    const selected = candidates.sort((a, b) => b.score - a.score || a.site - b.site)[0]!;
    starts[civ] = selected.site;
    biasScores[civ] = selected.score;
    free.splice(free.indexOf(selected.site), 1);
    for (const tile of selected.tiles) biasTiles.add(tile);
  }
  return { starts, biasTiles, biasScores };
}

export function isStartCandidate(map: MapState, tile: number) {
  if (
    !isPassableLand({ map }, tile) ||
    map.tiles[tile]!.terrain === 'ter.snow' ||
    !inStartRows(map, tile) ||
    (!hasFreshWater({ map }, tile) && !isCoastal({ map }, tile))
  )
    return false;
  const r1 = neighbours({ map }, tile);
  const water = 6 - r1.filter((i) => isLand({ map }, i)).length;
  const blocked = r1.filter((i) => isImpassable({ map }, i)).length;
  const deserts = r1.filter(
    (i) => map.tiles[i]!.terrain === 'ter.desert' && map.tiles[i]!.feature !== 'feat.floodplains',
  ).length;
  const cold = [...r1, ...ring(map, tile, 2)].filter((i) =>
    ['ter.snow', 'ter.tundra'].includes(map.tiles[i]!.terrain),
  ).length;
  return (
    water <= 2 &&
    blocked <= 1 &&
    water + blocked <= 3 &&
    deserts <= 2 &&
    cold <= 4 &&
    !r1.some((i) => map.tiles[i]!.terrain === 'ter.snow') &&
    pathDistances({ map }, [tile], 6).size >= 60
  );
}
export function placeStarts(
  setup: GameSetup,
  rules: Ruleset,
  map: MapState,
  mainlandA: number,
  mainlandB: number,
  attempt: number,
  minDistance: number,
  relaxed = false,
) {
  const rng = rngFor(setup.seed, 'map', 'starts', attempt);
  const split =
    setup.players.length === 4 &&
    setup.mapType === 'maptype.continents' &&
    setup.flags.continentsTwoPlusTwo;
  function candidates(mainland: number) {
    const ranked: { tile: number; score: number; priority: number }[] = [];
    for (const [tile, t] of map.tiles.entries()) {
      if (t.landmass !== mainland || !isPassableLand({ map }, tile) || t.terrain === 'ter.snow')
        continue;
      if (!isStartCandidate(map, tile)) continue;
      const score = siteScore(map, rules, tile);
      const jitter = setup.startQuality === 'standard' ? 40 : 60;
      ranked.push({ tile, score, priority: score + (attempt % 100 ? int(rng, 0, jitter) : 0) });
    }
    const kept: typeof ranked = [];
    for (const entry of ranked.sort((a, b) => b.priority - a.priority || a.tile - b.tile)) {
      if (kept.every(({ tile }) => distance(map, tile, entry.tile) >= 3)) kept.push(entry);
      if (kept.length === 40) break;
    }
    const needed = split ? 2 : setup.players.length;
    if (relaxed && kept.length < needed) {
      const extra = map.tiles
        .flatMap((t, tile) => {
          if (
            t.landmass !== mainland ||
            !isPassableLand({ map }, tile) ||
            t.terrain === 'ter.snow' ||
            isStartCandidate(map, tile)
          )
            return [];
          const score = siteScore(map, rules, tile);
          return [{ tile, score, priority: score }];
        })
        .sort((a, b) => b.score - a.score || a.tile - b.tile);
      for (const entry of extra) {
        if (kept.every(({ tile }) => distance(map, tile, entry.tile) >= 3)) kept.push(entry);
        if (kept.length >= needed) break;
      }
    }
    return kept;
  }
  const lists = split ? [candidates(mainlandA), candidates(mainlandB)] : [candidates(mainlandA)];
  type Candidate = ReturnType<typeof candidates>[number];
  type Combination = { points: number; tiles: number[]; minimum: number };
  const combos: Combination[] = [];
  const chosen: Candidate[] = [];
  const candidatesForDistance = lists.flat();
  const separations = new Map<number, Map<number, number>>();
  for (const { tile } of candidatesForDistance)
    separations.set(
      tile,
      new Map(candidatesForDistance.map((entry) => [entry.tile, distance(map, tile, entry.tile)])),
    );
  function visit(seat: number, from: number, minimum: number, min: number, max: number) {
    if (seat === setup.players.length) {
      const points = 10 * Math.min(minimum, minDistance + 3) + min - 2 * (max - min);
      const tiles = chosen.map(({ tile }) => tile).sort((a, b) => a - b);
      combos.push({ points, tiles, minimum });
      return;
    }
    const list = lists[split && seat >= 2 ? 1 : 0]!;
    for (let j = from; j < list.length; j++) {
      const entry = list[j]!;
      let separation = minimum;
      for (const { tile } of chosen)
        separation = Math.min(separation, separations.get(entry.tile)!.get(tile)!);
      if (separation < minDistance && !relaxed) continue;
      chosen.push(entry);
      visit(
        seat + 1,
        split && seat === 1 ? 0 : j + 1,
        separation,
        Math.min(min, entry.priority),
        Math.max(max, entry.priority),
      );
      chosen.pop();
    }
  }
  visit(0, 0, Infinity, Infinity, -Infinity);
  combos.sort((a, b) => {
    const tie = a.tiles.findIndex((tile, i) => tile !== b.tiles[i]);
    return (
      (relaxed ? b.minimum - a.minimum : 0) ||
      b.points - a.points ||
      (tie === -1 ? 0 : a.tiles[tie]! - b.tiles[tie]!)
    );
  });
  const fairness = fairnessSearch(map, rules);
  const biased = setup.players.some(({ civType }) => {
    const biases = rules.records[civType]?.startBias as readonly StartBias[] | undefined;
    return !!biases?.length;
  });
  const best = relaxed
    ? combos[0]
    : combos.slice(0, 400).find(({ tiles }) => {
        const starts = biased ? assignStarts(map, rules, setup, attempt, tiles).starts : tiles;
        const { land, expansion } = fairness(starts, true);
        return land && expansion;
      });
  if (!best) return combos.length ? { retry: true as const } : null;
  const { starts, biasTiles, biasScores } = assignStarts(map, rules, setup, attempt, best.tiles);
  const csRng = rngFor(setup.seed, 'map', 'citystates', attempt);
  const cityStateSites: number[] = [];
  const mainlandCounts = new Map<number, number>();
  for (const t of map.tiles)
    mainlandCounts.set(t.landmass, (mainlandCounts.get(t.landmass) ?? 0) + 1);
  for (let k = 0; k < setup.cityStateCount; k++) {
    const preferred =
      mainlandB && !split ? (k < Math.ceil(setup.cityStateCount / 2) ? mainlandB : mainlandA) : 0;
    const legal = map.tiles.flatMap((t, i) => {
      if (
        !isPassableLand({ map }, i) ||
        !inStartRows(map, i) ||
        t.terrain === 'ter.snow' ||
        (mainlandCounts.get(t.landmass) ?? 0) < 10 ||
        starts.some((s) => distance(map, i, s) < 7) ||
        cityStateSites.some((site) => distance(map, i, site) < 6)
      )
        return [];
      const r1 = neighbours({ map }, i);
      if (
        r1.filter((j) => !isLand({ map }, j)).length > 3 ||
        r1.filter((j) => isImpassable({ map }, j)).length > 2
      )
        return [];
      return [i];
    });
    const mainland = preferred ? legal.filter((i) => map.tiles[i]!.landmass === preferred) : [];
    const selected = (mainland.length ? mainland : legal)
      .map((tile) => ({
        tile,
        score:
          100 * Math.min(9, ...[...starts, ...cityStateSites].map((s) => distance(map, tile, s))) +
          int(csRng, 0, 99),
      }))
      .sort((a, b) => b.score - a.score || a.tile - b.tile)[0];
    if (!selected) break;
    map.tiles[selected.tile]!.feature = null;
    cityStateSites.push(selected.tile);
  }
  return { starts, biasTiles, biasScores, cityStateSites, retry: false as const };
}
