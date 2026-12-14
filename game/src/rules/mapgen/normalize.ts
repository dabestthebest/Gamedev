import type { Ruleset } from '#data/ruleset.ts';
import {
  baseTileValue,
  isPassable,
  isPassableLand,
  isWater,
  neighbours,
} from '#rules/map/selectors.ts';
import type { GameSetup, MapState } from '#rules/state/types.ts';
import { distance, ring, siteScore } from './placement.ts';
import { foodResources, legalResource, resourceId } from './resources.ts';

export function baseYield(
  map: MapState,
  rules: Ruleset,
  tile: number,
  kind: 'food' | 'production',
) {
  if (!isPassable({ map }, tile)) return 0;
  const { terrain, relief, feature, resource } = map.tiles[tile]!;
  return [terrain, relief === 'hills' ? 'ter.hills' : null, feature, resource].reduce<number>(
    (sum, id) =>
      sum +
      (id
        ? ((rules.records[id]?.yields as Record<string, number> | undefined)?.[kind] ?? 0) / 10
        : 0),
    0,
  );
}
export const isFood = (map: MapState, rules: Ruleset, tile: number) =>
  baseYield(map, rules, tile, 'food') >= 3 ||
  foodResources.some((name) => resourceId(name) === map.tiles[tile]!.resource);
export const isGood = (map: MapState, rules: Ruleset, tile: number) =>
  baseYield(map, rules, tile, 'food') + baseYield(map, rules, tile, 'production') >= 3;

export function rebalanceHills(map: MapState, rules: Ruleset, protectedTiles: ReadonlySet<number>) {
  const land = map.tiles.filter(({ landmass }) => landmass > 0);
  let excess =
    land.filter(({ relief }) => relief === 'hills').length - Math.round((land.length * 180) / 1000);
  if (excess <= 0) return;
  const candidates = map.tiles.flatMap((tile, i) => {
    if (
      tile.relief !== 'hills' ||
      !tile.landmass ||
      tile.resource ||
      tile.feature ||
      tile.naturalWonder ||
      tile.rivers ||
      protectedTiles.has(i)
    )
      return [];
    const nearest = Math.min(...map.starts.map((start) => distance(map, start, i)));
    if (nearest <= 3) return [];
    if (baseTileValue(rules, tile) >= 3 !== baseTileValue(rules, { ...tile, relief: 'flat' }) >= 3)
      return [];
    return [{ i, nearest }];
  });
  for (const { i } of candidates.sort((a, b) => b.nearest - a.nearest || a.i - b.i)) {
    map.tiles[i]!.relief = 'flat';
    if (--excess === 0) break;
  }
}

export function normalize(
  map: MapState,
  rules: Ruleset,
  quality: GameSetup['startQuality'],
  cityStates: number[],
  biasTiles: ReadonlySet<number> = new Set(),
) {
  const sites = new Set([...map.starts, ...cityStates]);
  const poorest = (a: number, b: number) =>
    baseTileValue(rules, map.tiles[a]!) - baseTileValue(rules, map.tiles[b]!) || a - b;
  function improveFood(site: number, radii: number[]) {
    for (const d of radii) {
      const choices = ring(map, site, d)
        .sort(poorest)
        .flatMap((i) => {
          const tile = map.tiles[i]!;
          if (sites.has(i) || tile.resource) return [];
          const food = baseYield(map, rules, i, 'food');
          return foodResources
            .filter((name) => legalResource(tile, name))
            .map((name) => {
              const resource = resourceId(name);
              const yields = rules.records[resource]?.yields as Record<string, number> | undefined;
              return { tile, resource, food: food + (yields?.food ?? 0) / 10 };
            });
        });
      const choice = choices.find(({ food }) => food >= 3) ?? choices[0];
      if (choice) {
        choice.tile.resource = choice.resource;
        return true;
      }
    }
    return false;
  }
  function convert(site: number, d: number, plains = false) {
    const choices = ring(map, site, d).filter((i) => {
      const t = map.tiles[i]!;
      return (
        !sites.has(i) &&
        !biasTiles.has(i) &&
        isPassableLand({ map }, i) &&
        t.relief === 'flat' &&
        !t.resource &&
        !t.rivers &&
        !t.naturalWonder &&
        t.terrain !== 'ter.snow'
      );
    });
    const i = choices.sort(poorest)[0];
    if (i === undefined) return false;
    const tile = map.tiles[i]!;
    tile.relief = 'hills';
    tile.feature = null;
    if (plains || tile.terrain === 'ter.desert' || tile.terrain === 'ter.tundra')
      tile.terrain = 'ter.plains';
    return true;
  }
  for (const start of map.starts) {
    for (let d = 1; d <= 5; d++)
      for (const i of ring(map, start, d)) {
        const t = map.tiles[i]!;
        if (
          t.relief === 'mountain' &&
          !t.naturalWonder &&
          neighbours({ map }, i).some((j) => isWater({ map }, j))
        )
          t.relief = 'hills';
      }
    const tile = map.tiles[start]!;
    if (tile.feature !== 'feat.floodplains') tile.feature = null;
  }
  for (const site of map.starts) {
    const inner = ring(map, site, 1),
      outer = ring(map, site, 2);
    if (!inner.some((i) => baseYield(map, rules, i, 'production') >= 2)) convert(site, 1, true);
    while (
      [...inner, ...outer].filter((i) => isFood(map, rules, i)).length < 2 &&
      improveFood(site, [2, 1])
    ) {}
  }
  if (quality !== 'standard') {
    for (const site of map.starts)
      for (let d = 1; d <= 3; d++) {
        const tiles = ring(map, site, d);
        while (tiles.filter((i) => isGood(map, rules, i)).length < d + 1 && convert(site, d)) {}
      }
    const actions = map.starts.map(() => 0);
    for (;;) {
      const ranks = map.starts
        .map((tile, civ) => ({ tile, civ, score: siteScore(map, rules, tile) }))
        .sort((a, b) => a.score - b.score || a.civ - b.civ);
      if (!ranks.length || 1000 * ranks[0]!.score >= 900 * ranks.at(-1)!.score) break;
      const site = ranks.find(({ civ }) => actions[civ]! < 20);
      if (!site) break;
      const inner = [...ring(map, site.tile, 1), ...ring(map, site.tile, 2)];
      const food = inner.reduce((sum, i) => sum + baseYield(map, rules, i, 'food'), 0);
      const production = inner.reduce((sum, i) => sum + baseYield(map, rules, i, 'production'), 0);
      const addFood = () => improveFood(site.tile, [2, 3, 1]);
      const addProduction = () =>
        convert(site.tile, 2) || convert(site.tile, 3) || convert(site.tile, 1);
      const improved =
        food <= production ? addFood() || addProduction() : addProduction() || addFood();
      actions[site.civ] = improved ? actions[site.civ]! + 1 : 20;
    }
  }
  if (quality === 'legendary')
    for (const site of map.starts) for (let i = 0; i < 2; i++) improveFood(site, [2, 3]);
  for (const site of cityStates) {
    const nearby = [...ring(map, site, 1), ...ring(map, site, 2)];
    while (nearby.filter((i) => isFood(map, rules, i)).length < 2 && improveFood(site, [1, 2])) {}
  }
}
