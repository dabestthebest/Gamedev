import { hexDistance, hexRing, tileIndex, tileOffset, toAxial, toOffset } from '#core/hex.ts';
import { int, rngFor, shuffle } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  baseTileValue,
  hasFreshWater,
  isCoastal,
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
  const outside = Math.trunc((map.height * 150) / 1000);
  const interior = (i: number) => {
    const row = tileOffset(i, map.width).row;
    return row >= outside && row < map.height - outside;
  };
  function candidates(mainland: number) {
    const ranked: { tile: number; score: number; priority: number }[] = [];
    for (const [tile, t] of map.tiles.entries()) {
      if (t.landmass !== mainland || !isPassableLand({ map }, tile) || t.terrain === 'ter.snow')
        continue;
      if (!relaxed) {
        if (!interior(tile) || (!hasFreshWater({ map }, tile) && !isCoastal({ map }, tile)))
          continue;
        const r1 = neighbours({ map }, tile);
        const water = 6 - r1.filter((i) => isLand({ map }, i)).length;
        const blocked = r1.filter((i) => isLand({ map }, i) && !isPassableLand({ map }, i)).length;
        const deserts = r1.filter(
          (i) =>
            map.tiles[i]!.terrain === 'ter.desert' && map.tiles[i]!.feature !== 'feat.floodplains',
        ).length;
        const cold = [...r1, ...ring(map, tile, 2)].filter((i) =>
          ['ter.snow', 'ter.tundra'].includes(map.tiles[i]!.terrain),
        );
        if (
          water > 2 ||
          blocked > 1 ||
          water + blocked > 3 ||
          deserts > 2 ||
          cold.length > 4 ||
          r1.some((i) => map.tiles[i]!.terrain === 'ter.snow') ||
          pathDistances({ map }, [tile], 6).size < 60
        )
          continue;
      }
      const score = siteScore(map, rules, tile);
      ranked.push({ tile, score, priority: score + (attempt % 100 ? int(rng, 0, 40) : 0) });
    }
    const kept: typeof ranked = [];
    for (const entry of ranked.sort((a, b) => b.priority - a.priority || a.tile - b.tile)) {
      if (kept.every(({ tile }) => distance(map, tile, entry.tile) >= 3)) kept.push(entry);
      if (kept.length === 40) break;
    }
    return kept;
  }
  const lists = split ? [candidates(mainlandA), candidates(mainlandB)] : [candidates(mainlandA)];
  type Candidate = ReturnType<typeof candidates>[number];
  let best: { points: number; tiles: number[]; minimum: number } | undefined;
  const chosen: Candidate[] = [];
  function visit(seat: number, from: number, minimum: number) {
    if (seat === setup.players.length) {
      const scores = chosen.map(({ score }) => score);
      const min = Math.min(...scores);
      const points =
        10 * Math.min(minimum, minDistance + 3) + min - 2 * (Math.max(...scores) - min);
      const tiles = chosen.map(({ tile }) => tile).sort((a, b) => a - b);
      const tie = best?.tiles.findIndex((tile, i) => tile !== tiles[i]) ?? -1;
      if (
        !best ||
        (relaxed && minimum > best.minimum) ||
        ((!relaxed || minimum === best.minimum) &&
          (points > best.points ||
            (points === best.points && tie >= 0 && tiles[tie]! < best.tiles[tie]!)))
      )
        best = { points, tiles, minimum };
      return;
    }
    const list = lists[split && seat >= 2 ? 1 : 0]!;
    for (let j = from; j < list.length; j++) {
      const entry = list[j]!;
      const separation = Math.min(
        minimum,
        ...chosen.map(({ tile }) => distance(map, tile, entry.tile)),
      );
      if (separation < minDistance && !relaxed) continue;
      chosen.push(entry);
      visit(seat + 1, split && seat === 1 ? 0 : j + 1, separation);
      chosen.pop();
    }
  }
  visit(0, 0, Infinity);
  if (!best) return null;
  const starts = shuffle(rngFor(setup.seed, 'map', 'assign', attempt), best.tiles);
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
        !interior(i) ||
        t.terrain === 'ter.snow' ||
        (mainlandCounts.get(t.landmass) ?? 0) < 10 ||
        starts.some((s) => distance(map, i, s) < 7) ||
        cityStateSites.some((site) => distance(map, i, site) < 6)
      )
        return [];
      const r1 = neighbours({ map }, i);
      if (
        r1.filter((j) => !isLand({ map }, j)).length > 3 ||
        r1.filter((j) => isLand({ map }, j) && !isPassableLand({ map }, j)).length > 2
      )
        return [];
      return [
        {
          tile: i,
          preferred: t.landmass === preferred,
          score:
            100 * Math.min(9, ...[...starts, ...cityStateSites].map((s) => distance(map, i, s))) +
            int(csRng, 0, 99),
        },
      ];
    });
    const selected = legal.sort(
      (a, b) => Number(b.preferred) - Number(a.preferred) || b.score - a.score || a.tile - b.tile,
    )[0];
    if (!selected) break;
    cityStateSites.push(selected.tile);
  }
  return { starts, cityStateSites };
}
