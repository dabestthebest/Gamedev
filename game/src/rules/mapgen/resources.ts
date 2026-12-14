import { roundHalfUp } from '#core/fixed.ts';
import { int, rngFor } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import {
  baseTileValue,
  isLand,
  isPassableLand,
  neighbours,
  pathDistances,
} from '#rules/map/selectors.ts';
import type { ResourceId } from '#rules/state/ids.ts';
import type { MapState, Tile } from '#rules/state/types.ts';
import { distance, ring } from './placement.ts';

const land = ['grassland', 'plains', 'desert', 'tundra', 'snow'];
const coast = ['coast'],
  shallow = ['coast', 'lake'];
const gp = land.slice(0, 2),
  warm = land.slice(0, 4),
  dp = ['desert', 'plains'];
type Geography = [flat?: string[], hills?: string[], features?: string[]];
const geography = {
  wheat: [['plains'], [], ['floodplains']],
  rice: [['grassland'], [], ['marsh']],
  cattle: [['grassland']],
  sheep: [[], warm],
  deer: [['tundra'], ['tundra'], ['woods']],
  bananas: [[], [], ['rainforest']],
  stone: [['grassland'], ['grassland']],
  copper: [[], land],
  fish: [shallow],
  crabs: [shallow],
  wine: [gp],
  silk: [[], [], ['woods']],
  spices: [[], [], ['woods', 'rainforest']],
  incense: [dp],
  cotton: [gp, [], ['floodplains']],
  dyes: [[], [], ['rainforest', 'woods']],
  furs: [['tundra'], [], ['woods']],
  ivory: [dp, ['plains'], ['rainforest', 'woods']],
  salt: [[...dp, 'tundra']],
  silver: [
    ['desert', 'tundra'],
    ['desert', 'tundra'],
  ],
  diamonds: [[], warm, ['rainforest']],
  marble: [['grassland'], gp],
  pearls: [shallow],
  whales: [coast],
  horses: [gp],
  iron: [[], warm],
  niter: [warm, [], ['floodplains']],
  coal: [[], gp],
  oil: [['desert', 'tundra', 'snow', 'coast'], [], ['marsh']],
} satisfies Record<string, Geography>;
type Name = keyof typeof geography;
export const foodResources: Name[] = ['wheat', 'rice', 'cattle', 'sheep', 'bananas', 'fish'];
export const resourceId = (name: Name): ResourceId => `res.${name}`;
export function legalResource(tile: Tile, name: Name) {
  const [flat, hills, features]: Geography = geography[name];
  return (
    !tile.naturalWonder &&
    tile.relief !== 'mountain' &&
    (tile.feature
      ? !!features?.includes(tile.feature.slice(5))
      : !!(tile.relief === 'flat' ? flat : hills)?.includes(tile.terrain.slice(4)))
  );
}
const lux: Name[] = [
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
];
const strategic: Name[] = ['iron', 'horses', 'niter', 'coal', 'oil'];
export function strategicFill(total: number, placed: number) {
  const remaining = Math.max(0, total - placed);
  return strategic.map((name, i) => ({
    name,
    count: Math.floor(remaining / strategic.length) + Number(i < remaining % strategic.length),
  }));
}
const bonuses: [Name, number][] = [
  ['wheat', 15],
  ['rice', 10],
  ['cattle', 15],
  ['sheep', 15],
  ['deer', 15],
  ['bananas', 10],
  ['stone', 10],
  ['copper', 10],
];

export function resourceTotals(land: number, coast: number) {
  return {
    landLuxury: roundHalfUp(land * 58, 1000),
    strategic: roundHalfUp(land * 55, 1000),
    landBonus: roundHalfUp(land * 177, 1000),
    seaLuxury: roundHalfUp(coast, 50),
    seaBonus: roundHalfUp(coast, 10),
  };
}

export function placeResources(
  map: MapState,
  rules: Ruleset,
  cityStates: number[],
  seed: string,
  attempt: number,
  legendary: boolean,
  biasTiles: ReadonlySet<number> = new Set(),
) {
  const rng = rngFor(seed, 'map', 'resources', attempt);
  const sites = [...map.starts, ...cityStates];
  const excluded = new Set(sites);
  const all = map.tiles.map((_, i) => i);
  const adjacent = all.map((i) => neighbours({ map }, i));
  const nearTwo = all.map((i) => ring(map, i, 2));
  const nearbyResources = adjacent.map((row) => row.filter((i) => map.tiles[i]!.resource).length);
  const startDistances = map.starts.map((start) => all.map((i) => distance(map, start, i)));
  const nearestStart = all.map((i) => Math.min(...startDistances.map((row) => row[i]!)));
  const landCount = all.filter(
    (i) =>
      isLand({ map }, i) && map.tiles[i]!.relief !== 'mountain' && !map.tiles[i]!.naturalWonder,
  ).length;
  const coastCount = map.tiles.filter((t) => t.terrain === 'ter.coast').length;
  const totals = resourceTotals(landCount, coastCount);
  const shortfalls: Record<string, number> = {};
  const miss = (name: Name, count = 1) => {
    shortfalls[resourceId(name)] = (shortfalls[resourceId(name)] ?? 0) + count;
  };
  const counts = new Map<Name, number>();
  const copy = (name: Name) => counts.get(name) ?? 0;
  const available = (i: number) =>
    !excluded.has(i) && !map.tiles[i]!.resource && nearestStart[i]! > 1;
  const candidates = (name: Name, allowed: (i: number) => boolean) =>
    all.filter((i) => available(i) && legalResource(map.tiles[i]!, name) && allowed(i));
  const bounded = (site: number, lo: number, hi: number) => (i: number) => {
    const d = distance(map, site, i);
    return d >= lo && d <= hi;
  };
  const farFromStarts = (i: number) => nearestStart[i]! > 3;
  function place(name: Name, allowed: (i: number) => boolean, sparse = false) {
    let choices = candidates(name, allowed);
    if (sparse) {
      const low = Math.min(...choices.map((i) => nearbyResources[i]!));
      choices = choices.filter((i) => nearbyResources[i] === low);
    }
    if (!choices.length) return false;
    const tile = choices[int(rng, 0, choices.length - 1)]!;
    map.tiles[tile]!.resource = resourceId(name);
    for (const i of adjacent[tile]!) nearbyResources[i]!++;
    counts.set(name, copy(name) + 1);
    return true;
  }
  function placeOrMiss(name: Name, allowed: (i: number) => boolean) {
    if (!place(name, allowed)) miss(name);
  }
  const shares = new Map<number, number>();
  const byStart = map.starts.map((start) => pathDistances({ map }, [start], map.tiles.length));
  for (const i of all) {
    let best = Infinity;
    for (const [seat, paths] of byStart.entries()) {
      const steps = paths.get(i) ?? Infinity;
      if (steps < best) {
        best = steps;
        shares.set(i, seat);
      }
    }
  }
  const regionals: Name[] = [];
  for (const site of map.starts) {
    const nearby = bounded(site, 2, 3);
    const options = lux
      .filter((name) => !regionals.includes(name))
      .map((name) => ({ name, count: candidates(name, nearby).length }));
    const choices = options.filter(({ count }) => count >= 2);
    regionals.push(
      choices.length
        ? choices[int(rng, 0, choices.length - 1)]!.name
        : options.sort((a, b) => b.count - a.count)[0]!.name,
    );
  }
  const unclaimed = lux.filter((name) => !regionals.includes(name));
  const worlds = Array.from(
    { length: 4 },
    () => unclaimed.splice(int(rng, 0, unclaimed.length - 1), 1)[0]!,
  );
  function worldCopy(site: number, index: number, lo: number, hi: number) {
    const near = bounded(site, lo, hi);
    const name = worlds
      .map((_, i) => worlds[(i + index) % worlds.length]!)
      .find((id) => candidates(id, near).length);
    if (name) place(name, near);
    else miss(worlds[index % worlds.length]!);
  }
  for (const [index, site] of map.starts.entries()) {
    const local = regionals[index];
    for (let i = 0; i < (legendary ? 3 : 2); i++) placeOrMiss(local!, bounded(site, 2, 3));
    worldCopy(site, index, 2, 3);
  }
  for (const [seat, site] of map.starts.entries()) {
    for (const name of ['horses', 'iron', 'niter', 'coal', 'oil'] as const) {
      const local = name === 'horses' || name === 'iron';
      const near = bounded(site, local ? 2 : 3, local ? 3 : 6);
      const legalRange = (i: number) =>
        near(i) &&
        (local || (isLand({ map }, i) && map.tiles[i]!.landmass === map.tiles[site]!.landmass));
      if (!local && place(name, (i) => legalRange(i) && shares.get(i) === seat)) continue;
      if (place(name, legalRange)) continue;
      const tile = all
        .filter((i) => {
          const t = map.tiles[i]!;
          return (
            legalRange(i) &&
            available(i) &&
            !biasTiles.has(i) &&
            isPassableLand({ map }, i) &&
            t.relief === 'flat' &&
            t.terrain !== 'ter.snow' &&
            !t.naturalWonder &&
            !t.rivers
          );
        })
        .sort(
          (a, b) =>
            baseTileValue(rules, map.tiles[a]!) - baseTileValue(rules, map.tiles[b]!) || a - b,
        )[0];
      if (tile === undefined) {
        miss(name);
        continue;
      }
      const t = map.tiles[tile]!;
      const hills = name === 'iron' || name === 'coal';
      t.terrain =
        name === 'oil' || (hills && t.terrain === 'ter.grassland') ? 'ter.grassland' : 'ter.plains';
      t.relief = hills ? 'hills' : 'flat';
      t.feature = name === 'oil' ? 'feat.marsh' : null;
      placeOrMiss(name, legalRange);
    }
  }
  cityStates.forEach((site, i) => worldCopy(site, i, 1, 2));
  regionals.forEach((name, i) => {
    if (name)
      for (let k = 0; k < 2; k++)
        placeOrMiss(
          name,
          (tile) =>
            shares.get(tile) === i && bounded(map.starts[i]!, 4, 8)(tile) && farFromStarts(tile),
        );
  });
  const spaced = (i: number, n: number, match: (t: Tile) => boolean) =>
    adjacent[i]!.every((j) => !match(map.tiles[j]!)) &&
    (n === 2 || nearTwo[i]!.every((j) => !match(map.tiles[j]!)));
  const luxRemaining = totals.landLuxury - lux.reduce((sum, name) => sum + copy(name), 0);
  for (let i = 0; i < luxRemaining; i++) {
    const name = worlds[i % worlds.length]!;
    placeOrMiss(
      name,
      (tile) => farFromStarts(tile) && spaced(tile, 2, (t) => t.resource === resourceId(name)),
    );
  }
  for (let i = 0; i < totals.seaLuxury; i++)
    placeOrMiss(
      i % 2 ? 'whales' : 'pearls',
      (tile) =>
        farFromStarts(tile) &&
        spaced(tile, 3, (t) => t.resource === 'res.whales' || t.resource === 'res.pearls'),
    );
  const strategicPlaced = strategic.reduce((sum, name) => sum + copy(name), 0);
  for (const { name, count } of strategicFill(totals.strategic, strategicPlaced)) {
    for (let n = 0; n < count; n++)
      placeOrMiss(
        name,
        (tile) => farFromStarts(tile) && spaced(tile, 2, (t) => t.resource === resourceId(name)),
      );
  }
  function fillBonuses(names: Name[], targets: number[]) {
    for (const [index, count] of targets.entries()) {
      let offset = 0;
      for (let n = 0; n < count; n++) {
        while (
          offset < names.length &&
          !place(names[(index + offset) % names.length]!, () => true, true)
        )
          offset++;
        if (offset === names.length) {
          miss(
            names[(index + offset - 1) % names.length]!,
            targets.slice(index).reduce((sum, target) => sum + target, -n),
          );
          return;
        }
      }
    }
  }
  const { landBonus, seaBonus } = totals;
  const remainder =
    landBonus -
    bonuses.reduce((total, [, weight]) => total + Math.floor((landBonus * weight) / 100), 0);
  fillBonuses(
    bonuses.map(([name]) => name),
    bonuses.map(([, weight], i) => Math.floor((landBonus * weight) / 100) + Number(i < remainder)),
  );
  const fish = roundHalfUp(seaBonus * 60, 100);
  fillBonuses(['fish', 'crabs'], [fish, seaBonus - fish]);
  return shortfalls;
}
