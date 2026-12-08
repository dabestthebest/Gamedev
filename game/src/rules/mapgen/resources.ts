import { roundHalfUp } from '#core/fixed.ts';
import { int, rngFor, shuffle } from '#core/rng.ts';
import { isPassableLand, neighbours } from '#rules/map/selectors.ts';
import type { ResourceId } from '#rules/state/ids.ts';
import type { MapState, Tile } from '#rules/state/types.ts';
import { distance } from './placement.ts';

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
export function placeResources(
  map: MapState,
  cityStates: number[],
  seed: string,
  attempt: number,
  legendary: boolean,
) {
  const rng = rngFor(seed, 'map', 'resources', attempt);
  const sites = [...map.starts, ...cityStates];
  const excluded = new Set(sites);
  const all = map.tiles.map((_, i) => i);
  const landCount = all.filter(
    (i) => isPassableLand({ map }, i) && !map.tiles[i]!.naturalWonder,
  ).length;
  const coastCount = map.tiles.filter((t) => t.terrain === 'ter.coast').length;
  const shortfalls: Record<string, number> = {};
  const counts = new Map<Name, number>();
  const copy = (name: Name) => counts.get(name) ?? 0;
  const candidates = (name: Name, allowed: (i: number) => boolean) =>
    all.filter((i) => {
      const tile = map.tiles[i]!;
      return (
        !excluded.has(i) &&
        map.starts.every((start) => distance(map, start, i) > 1) &&
        !tile.resource &&
        legalResource(tile, name) &&
        allowed(i)
      );
    });
  const bounded = (site: number, lo: number, hi: number) => (i: number) => {
    const d = distance(map, site, i);
    return d >= lo && d <= hi;
  };
  const farFromStarts = (i: number) => map.starts.every((s) => distance(map, s, i) > 3);
  function place(name: Name, allowed: (i: number) => boolean, sparse = false) {
    let choices = candidates(name, allowed);
    if (sparse) {
      const neighbourhood = (i: number) =>
        neighbours({ map }, i).filter((j) => map.tiles[j]!.resource).length;
      const low = Math.min(...choices.map(neighbourhood));
      choices = choices.filter((i) => neighbourhood(i) === low);
    }
    if (!choices.length) {
      shortfalls[resourceId(name)] = (shortfalls[resourceId(name)] ?? 0) + 1;
      return false;
    }
    map.tiles[choices[int(rng, 0, choices.length - 1)]!]!.resource = resourceId(name);
    counts.set(name, copy(name) + 1);
    return true;
  }
  const regionals: (Name | undefined)[] = [];
  for (const site of map.starts) {
    const choices = lux.filter(
      (name) => !regionals.includes(name) && candidates(name, bounded(site, 2, 3)).length >= 2,
    );
    regionals.push(choices.length ? choices[int(rng, 0, choices.length - 1)] : undefined);
  }
  const worlds = shuffle(
    rng,
    lux.filter((name) => !regionals.includes(name)),
  ).slice(0, 4);
  function worldCopy(site: number, index: number, lo: number, hi: number) {
    const near = bounded(site, lo, hi);
    const name = worlds
      .map((_, i) => worlds[(i + index) % worlds.length]!)
      .find((id) => candidates(id, near).length);
    if (name) place(name, near);
  }
  for (const [index, site] of map.starts.entries()) {
    const local = regionals[index];
    if (local) for (let i = 0; i < (legendary ? 3 : 2); i++) place(local, bounded(site, 2, 3));
    worldCopy(site, index, 2, 3);
    for (const name of strategic) {
      const near = bounded(
        site,
        name === 'iron' || name === 'horses' ? 2 : 3,
        name === 'iron' || name === 'horses' ? 3 : 6,
      );
      place(
        name,
        (i) =>
          near(i) &&
          (name === 'iron' ||
            name === 'horses' ||
            map.tiles[i]!.landmass === map.tiles[site]!.landmass),
      );
    }
  }
  cityStates.forEach((site, i) => worldCopy(site, i, 1, 2));
  regionals.forEach((name, i) => {
    if (name)
      for (let k = 0; k < 2; k++)
        place(name, (tile) => bounded(map.starts[i]!, 4, 8)(tile) && farFromStarts(tile));
  });
  const spaced = (i: number, n: number, match: (t: Tile) => boolean) =>
    all.every((j) => !match(map.tiles[j]!) || distance(map, i, j) >= n);
  const luxRemaining =
    roundHalfUp(landCount * 58, 1000) - lux.reduce((sum, name) => sum + copy(name), 0);
  for (let i = 0; i < luxRemaining; i++) {
    const name = worlds[i % worlds.length]!;
    place(
      name,
      (tile) => farFromStarts(tile) && spaced(tile, 2, (t) => t.resource === resourceId(name)),
    );
  }
  for (let i = 0; i < roundHalfUp(coastCount, 50); i++)
    place(
      i % 2 ? 'whales' : 'pearls',
      (tile) =>
        farFromStarts(tile) &&
        spaced(tile, 3, (t) => t.resource === 'res.whales' || t.resource === 'res.pearls'),
    );
  const strategicRemaining =
    roundHalfUp(landCount * 55, 1000) - strategic.reduce((sum, name) => sum + copy(name), 0);
  for (let i = 0; i < strategicRemaining; i++) {
    const name = strategic[i % strategic.length]!;
    place(
      name,
      (tile) => farFromStarts(tile) && spaced(tile, 2, (t) => t.resource === resourceId(name)),
    );
  }
  const landBonus = roundHalfUp(landCount * 177, 1000);
  const remainder =
    landBonus -
    bonuses.reduce((total, [, weight]) => total + Math.floor((landBonus * weight) / 100), 0);
  bonuses.forEach(([name, weight], i) => {
    for (let k = 0; k < Math.floor((landBonus * weight) / 100) + Number(i < remainder); k++)
      place(name, () => true, true);
  });
  const seaBonus = roundHalfUp(coastCount, 10),
    fish = roundHalfUp(seaBonus * 60, 100);
  for (let k = 0; k < seaBonus; k++) place(k < fish ? 'fish' : 'crabs', () => true, true);
  return shortfalls;
}
