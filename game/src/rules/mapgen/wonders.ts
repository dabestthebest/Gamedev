import { int, rngFor, shuffle } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { isLand, isPassableLand, neighbours } from '#rules/map/selectors.ts';
import type { NaturalWonderId } from '#rules/state/ids.ts';
import type { MapState, Tile } from '#rules/state/types.ts';
import { distance } from './placement.ts';

export function placeWonders(
  map: MapState,
  rules: Ruleset,
  sites: number[],
  seed: string,
  attempt: number,
) {
  if (map.starts.length !== 2) return wonderLayout(map, rules, sites, seed, attempt);
  let best:
    | { result: ReturnType<typeof wonderLayout>; tiles: MapState['tiles']; unfair: number }
    | undefined;
  for (let trial = 0; trial < 4; trial++) {
    const candidate = { ...map, tiles: map.tiles.map((tile) => ({ ...tile })) };
    const result = wonderLayout(candidate, rules, sites, seed, attempt, trial);
    const unfair = Object.values(result.naturalWonders).filter(
      ([first]) => !fairSite(map, rules, first!),
    ).length;
    const count = Object.keys(result.naturalWonders).length;
    if (
      !best ||
      count > Object.keys(best.result.naturalWonders).length ||
      (count === Object.keys(best.result.naturalWonders).length &&
        (result.spacing < best.result.spacing ||
          (result.spacing === best.result.spacing && unfair < best.unfair)))
    )
      best = { result, tiles: candidate.tiles, unfair };
    if (count === map.starts.length + 1 && result.spacing === 0 && unfair === 0) break;
  }
  map.tiles = best!.tiles;
  return best!.result;
}

function fairSite(map: MapState, rules: Ruleset, tile: number) {
  if (map.starts.length < 2) return true;
  const nearest = map.starts.map((s) => distance(map, s, tile)).sort((a, b) => a - b);
  return nearest[1]! - nearest[0]! <= rules.constants.MAP!.NW_FAIR_GAP!;
}

function wonderLayout(
  map: MapState,
  rules: Ruleset,
  sites: number[],
  seed: string,
  attempt: number,
  trial = 0,
) {
  const rng = trial
    ? rngFor(seed, 'map', 'wonders', attempt, 'fairness', trial)
    : rngFor(seed, 'map', 'wonders', attempt);
  const order = shuffle(rng, [...(rules.order.nw ?? [])] as NaturalWonderId[]);
  const result: Record<NaturalWonderId, number[]> = {};
  const placed: number[] = [];
  const grass = (t: Tile) => t.terrain === 'ter.grassland' || t.terrain === 'ter.plains';
  const near = (i: number) => neighbours({ map }, i);
  const nextTo = (i: number, t: (tile: Tile) => boolean) => near(i).some((j) => t(map.tiles[j]!));
  const dry = (i: number) => isPassableLand({ map }, i);
  const limit = map.starts.length + 1;
  let spacing = 0;
  function eligible(id: NaturalWonderId, i: number) {
    const t = map.tiles[i]!;
    switch (id) {
      case 'nw.mount_kilimanjaro':
        return (
          grass(t) &&
          t.relief === 'flat' &&
          !nextTo(i, (u) => u.relief === 'mountain' || !!u.naturalWonder) &&
          near(i).filter(dry).length >= 4
        );
      case 'nw.torres_del_paine':
        return grass(t) && t.relief !== 'mountain';
      case 'nw.great_barrier_reef':
        return (
          t.terrain === 'ter.coast' &&
          t.feature !== 'feat.ice' &&
          near(i).some((j) => isLand({ map }, j))
        );
      case 'nw.matterhorn':
        return (
          isLand({ map }, i) &&
          t.terrain !== 'ter.snow' &&
          (t.relief === 'hills' || (t.relief === 'flat' && nextTo(i, (u) => u.relief === 'hills')))
        );
      case 'nw.crater_lake':
        return (
          dry(i) &&
          t.relief === 'flat' &&
          t.terrain !== 'ter.desert' &&
          t.terrain !== 'ter.snow' &&
          near(i).length === 6 &&
          near(i).every((j) => isLand({ map }, j))
        );
      case 'nw.cerro_de_potosi':
        return t.relief === 'hills' || (t.relief === 'flat' && t.terrain === 'ter.plains');
      case 'nw.uluru':
        return (
          t.relief === 'flat' &&
          t.terrain === 'ter.desert' &&
          near(i).filter(
            (j) =>
              dry(j) &&
              (map.tiles[j]!.terrain !== 'ter.desert' ||
                map.tiles[j]!.feature === 'feat.floodplains'),
          ).length >= 3
        );
    }
  }
  function preservesPasses(tiles: number[]) {
    const adjacent = new Set(tiles.flatMap(near).filter((j) => !tiles.includes(j) && dry(j)));
    for (const landmass of new Set(tiles.map((i) => map.tiles[i]!.landmass))) {
      const remaining = new Set([...adjacent].filter((j) => map.tiles[j]!.landmass === landmass));
      const first = remaining.values().next().value;
      if (first === undefined) continue;
      remaining.delete(first);
      const visited = new Set([...tiles, first]);
      const queue = [first];
      for (const at of queue) {
        if (!remaining.size) break;
        for (const next of near(at)) {
          if (visited.has(next) || map.tiles[next]!.landmass !== landmass || !dry(next)) continue;
          visited.add(next);
          remaining.delete(next);
          queue.push(next);
        }
      }
      if (remaining.size) return false;
    }
    return true;
  }
  for (const [min, fairOnly] of [
    [8, true],
    [8, false],
    [6, false],
  ] as const)
    for (const id of order) {
      if (result[id] || Object.keys(result).length === limit) continue;
      const row = rules.records[id]!;
      const pair = row.tiles === 2;
      const legal = (i: number) =>
        eligible(id, i) &&
        (!isLand({ map }, i) || !map.tiles[i]!.rivers) &&
        !map.tiles[i]!.naturalWonder &&
        map.starts.every((s) => distance(map, i, s) >= 6) &&
        sites.every((s) => distance(map, i, s) >= 3) &&
        placed.every((s) => distance(map, i, s) >= min);
      const candidates = map.tiles
        .flatMap((_, i) =>
          legal(i)
            ? pair
              ? near(i)
                  .filter((j) => j > i && legal(j))
                  .sort((a, b) => a - b)
                  .map((j) => [i, j])
              : [[i]]
            : [],
        )
        .filter((tiles) => !fairOnly || fairSite(map, rules, tiles[0]!))
        .filter((tiles) => {
          const adjacent = new Set(tiles.flatMap(near).filter((j) => !tiles.includes(j) && dry(j)));
          return (
            adjacent.size >= (id === 'nw.torres_del_paine' ? 5 : 3) &&
            ((row.passable === true && id !== 'nw.crater_lake') || preservesPasses(tiles))
          );
        });
      if (!candidates.length) continue;
      const preferred = fairOnly
        ? candidates
        : candidates.filter(([first]) => fairSite(map, rules, first!));
      const choice = (preferred.length ? preferred : candidates)
        .map((tiles) => ({
          tiles,
          score:
            100 * Math.min(10, ...tiles.flatMap((i) => placed.map((s) => distance(map, i, s)))) +
            int(rng, 0, 99),
        }))
        .sort((a, b) => b.score - a.score || a.tiles[0]! - b.tiles[0]!)[0]!.tiles;
      if (min === 6) spacing++;
      result[id] = choice;
      placed.push(...choice);
      for (const i of choice) {
        const t = map.tiles[i]!;
        t.naturalWonder = id;
        t.feature = null;
        t.resource = null;
        if (id === 'nw.crater_lake') {
          t.terrain = 'ter.lake';
          t.landmass = 0;
          t.waterBody = 1 + Math.max(...map.tiles.map((tile) => tile.waterBody));
        }
        if (id === 'nw.mount_kilimanjaro' || id === 'nw.matterhorn' || id === 'nw.cerro_de_potosi')
          t.relief = 'mountain';
        if (id === 'nw.torres_del_paine') t.relief = 'flat';
      }
    }
  return { naturalWonders: result, spacing };
}
