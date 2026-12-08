import { isqrt, roundHalfUp } from '#core/fixed.ts';
import { tileOffset } from '#core/hex.ts';
import { int, nextU32, rngFor } from '#core/rng.ts';
import type { RngState } from '#core/types.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { isLand, isWater, neighbours } from '#rules/map/selectors.ts';
import type { GameSetup, MapState, Tile } from '#rules/state/types.ts';
import { layoutKey, mapSize, mapType } from './inputs.ts';
import { addRivers } from './rivers.ts';

const trunc = Math.trunc;
const indices = (map: MapState) => map.tiles.map((_, tile) => tile);
const n = (tiles: number, share: number) => roundHalfUp(tiles * share, 1000);

export function checkLandMask(map: MapState, split: number | null, twoPlusTwo: boolean) {
  const parts = components(map, (tile) => isLand({ map }, tile));
  const count = (items: number[][]) => items.reduce((total, part) => total + part.length, 0);
  const a = split === null ? parts : parts.filter((part) => part[0]! % map.width < split);
  const b = split === null ? [] : parts.filter((part) => part[0]! % map.width > split);
  const share = (items: number[][]) =>
    items.length ? trunc((1000 * items[0]!.length) / count(items)) : 0;
  const aShare = share(a);
  const bShare = share(b);
  const islands = [...a.slice(1), ...b.slice(1)];
  return {
    mainlandShare: split === null ? aShare : Math.min(aShare, bShare),
    accepted:
      (split === null ? aShare >= 840 : aShare >= 850 && bShare >= (twoPlusTwo ? 850 : 700)) &&
      count(islands) * 1000 <= 120 * count(parts) &&
      islands.every((part) => part.length <= 24),
  };
}

export function components(map: MapState, allowed: (tile: number) => boolean) {
  const seen = new Set<number>();
  const result: number[][] = [];
  for (const i of indices(map)) {
    if (!allowed(i) || seen.has(i)) continue;
    const queue = [i];
    seen.add(i);
    for (const tile of queue)
      for (const next of neighbours({ map }, tile))
        if (!seen.has(next) && allowed(next)) {
          seen.add(next);
          queue.push(next);
        }
    result.push(queue.sort((a, b) => a - b));
  }
  return result.sort((a, b) => b.length - a.length || a[0]! - b[0]!);
}

export function classifyWater(map: MapState) {
  const state = { map };
  components(map, (i) => isWater(state, i)).forEach((part, id) => {
    const lake = part.length <= 9;
    for (const i of part) {
      const tile = map.tiles[i]!;
      tile.waterBody = id + 1;
      tile.terrain = lake
        ? 'ter.lake'
        : neighbours(state, i).some((j) => isLand(state, j))
          ? 'ter.coast'
          : 'ter.ocean';
    }
  });
}

function fmix(h: number) {
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

export function fbm(seed: RngState, x: number, y: number, octaves: number, wavelength: number) {
  const smooth = (f: number) => trunc((f * f * (3072 - 2 * f)) / 1048576);
  let total = 0;
  for (let i = 0; i < octaves; i++) {
    const cell = Math.max(1, wavelength >> i);
    const gx = Math.floor(x / cell),
      gy = Math.floor(y / cell);
    const sx = smooth(trunc((1024 * (x - gx * cell)) / cell));
    const sy = smooth(trunc((1024 * (y - gy * cell)) / cell));
    const sample = (a: number, b: number) =>
      fmix(
        fmix(fmix(seed[0] ^ Math.imul(a, 0x9e3779b1)) ^ seed[1] ^ Math.imul(b, 0x85ebca77)) ^
          seed[2] ^
          Math.imul(i + 1, 0xc2b2ae3d),
      ) ^ seed[3];
    const lat = (a: number, b: number) => fmix(sample(a, b)) >>> 16;
    const top = lat(gx, gy) * (1024 - sx) + lat(gx + 1, gy) * sx;
    const bottom = lat(gx, gy + 1) * (1024 - sx) + lat(gx + 1, gy + 1) * sx;
    total += trunc((top * (1024 - sy) + bottom * sy) / 1048576) * (1 << (octaves - 1 - i));
  }
  return total;
}

function connectPasses(map: MapState, group: number[]) {
  const allowed = new Set(group);
  const passable = (i: number) => allowed.has(i) && map.tiles[i]!.relief !== 'mountain';
  for (;;) {
    const parts = components(map, passable);
    if (parts.length < 2) return;
    const source = parts.slice(1).sort((a, b) => a[0]! - b[0]!)[0]!;
    const queue = [...source];
    const parent = new Map<number, number>(source.map((i) => [i, -1]));
    let found = -1;
    for (const i of queue) {
      for (const j of neighbours({ map }, i)) {
        if (parent.has(j) || !allowed.has(j)) continue;
        parent.set(j, i);
        if (passable(j)) {
          found = j;
          break;
        }
        queue.push(j);
      }
      if (found >= 0) break;
    }
    for (let i = found; i >= 0; i = parent.get(i)!) {
      if (map.tiles[i]!.relief === 'mountain') map.tiles[i]!.relief = 'hills';
    }
  }
}

export function generateLand(setup: GameSetup, rules: Ruleset, attempt: number) {
  const size = mapSize(rules, setup.mapSize)!;
  const type = mapType(rules, setup.mapType)!;
  const { width, height } = size;
  const map: MapState = { width, height, tiles: [], starts: [], rivers: [] };
  for (let i = 0; i < width * height; i++) {
    map.tiles.push({
      terrain: 'ter.ocean',
      relief: 'flat',
      feature: null,
      resource: null,
      rivers: 0,
      naturalWonder: null,
      improvement: null,
      pillaged: false,
      road: false,
      owner: null,
      city: null,
      landmass: 0,
      waterBody: 0,
    });
  }
  const all = indices(map);
  const field = (key: string, octaves: number, wl: number, domain: number[]) => {
    const rng = rngFor(setup.seed, 'map', 'noise:' + key, attempt);
    const seed: RngState = [nextU32(rng), nextU32(rng), nextU32(rng), nextU32(rng)];
    const raw = domain.map((tile) => {
      const { col, row } = tileOffset(tile, width);
      return fbm(seed, 8 * col + 4 * (row & 1), 7 * row, octaves, 8 * wl);
    });
    const min = Math.min(...raw),
      distance = Math.max(...raw) - min;
    const normalized: number[] = [];
    domain.forEach((tile, i) => {
      normalized[tile] = distance ? trunc((1000 * (raw[i]! - min)) / distance) : 0;
    });
    return (i: number) => normalized[i]!;
  };
  const rank = (tiles: number[], score: (tile: number) => number) =>
    [...tiles].sort((a, b) => score(b) - score(a) || a - b);
  const layout = type.layouts[layoutKey(setup.players.length, !!setup.flags.continentsTwoPlusTwo)];
  const split = layout ? n(width, layout.split) : 0;
  const polar = trunc(height / 13);
  const col = (i: number) => i % width;
  const row = (i: number) => trunc(i / width);
  const sideA = (i: number) => col(i) < split;
  const eligible = all.filter(
    (i) =>
      row(i) >= polar &&
      row(i) < height - polar &&
      col(i) >= 2 &&
      col(i) < width - 2 &&
      (!layout || Math.abs(col(i) - split) > 2),
  );
  const noise = field('land', 6, trunc((45 * width) / 100), all);
  const elevation = (i: number) => {
    const fx = trunc((1000 * (2 * col(i) + (row(i) & 1) + 1)) / (2 * width));
    const fy = trunc((1000 * (2 * row(i) + 1)) / (2 * height));
    const cx = !layout
      ? 500
      : sideA(i)
        ? trunc((500 * split) / width)
        : trunc((500 * (width + split + 1)) / width);
    const rx = !layout
      ? 420
      : sideA(i)
        ? trunc((500 * (split - 4)) / width)
        : trunc((500 * (width - split - 5)) / width);
    const dx = trunc((1000 * (fx - cx)) / rx),
      dy = trunc((1000 * (fy - 500)) / 400);
    return (layout ? 1 : 3) * noise(i) + Math.max(0, 1000 - isqrt(dx * dx + dy * dy));
  };
  const target = n(all.length, type.landShare);
  const targetA = layout ? n(target, layout.shareA) : target;
  const cut = layout
    ? [
        ...rank(eligible.filter(sideA), elevation).slice(0, targetA),
        ...rank(
          eligible.filter((i) => !sideA(i)),
          elevation,
        ).slice(0, target - targetA),
      ]
    : rank(eligible, elevation).slice(0, target);
  for (const i of cut) map.tiles[i]!.terrain = 'ter.grassland';
  for (const part of components(map, (i) => isLand({ map }, i)))
    if (part.length <= 2) for (const i of part) map.tiles[i]!.terrain = 'ter.ocean';
  const land = all.filter((i) => isLand({ map }, i));
  const landMask = checkLandMask(map, layout ? split : null, layout?.civsB === 2);
  const L = land.length;
  const ridge = field('relief', 4, 8, land);
  rank(land, (i) => 1000 - Math.abs(2 * ridge(i) - 1000)).forEach((i, j) => {
    map.tiles[i]!.relief = j < n(L, 80) ? 'mountain' : j < n(L, 80) + n(L, 180) ? 'hills' : 'flat';
  });
  for (const part of components(map, (i) => isLand({ map }, i))) connectPasses(map, part);
  const temp = field('temp', 3, 6, land),
    moist = field('moist', 4, 10, land),
    plains = field('plains', 4, 6, land);
  const lat = (i: number) => trunc((1000 * Math.abs(2 * row(i) - (height - 1))) / (height - 1));
  const latP = (i: number) => lat(i) + trunc((160 * temp(i)) / 1000) - 80;
  const cold = rank(land, latP).slice(0, n(L, 40) + n(L, 120));
  cold.forEach((i, j) => {
    map.tiles[i]!.terrain = j < n(L, 40) ? 'ter.snow' : 'ter.tundra';
  });
  const grass = (i: number) => map.tiles[i]!.terrain === 'ter.grassland';
  for (const i of rank(
    land.filter((i) => grass(i) && latP(i) >= 150 && latP(i) <= 450),
    (i) => -moist(i),
  ).slice(0, n(L, 100)))
    map.tiles[i]!.terrain = 'ter.desert';
  for (const i of rank(land.filter(grass), plains).slice(0, n(L, 330)))
    map.tiles[i]!.terrain = 'ter.plains';
  const lakes = rngFor(setup.seed, 'map', 'lakes', attempt);
  const landMap = { map };
  const flat = (i: number) => isLand(landMap, i) && map.tiles[i]!.relief === 'flat';
  const dryNeighbours = (i: number, own: ReadonlySet<number>) =>
    neighbours(landMap, i).every((j) => own.has(j) || isLand(landMap, j));
  const lakeTiles = new Set(
    components(map, (i) => isWater(landMap, i))
      .filter((part) => part.length <= 9)
      .flat(),
  );
  for (let count = 0; count < trunc(L / 150); count++) {
    const own = new Set<number>();
    const candidates = land.filter(
      (i) =>
        flat(i) &&
        dryNeighbours(i, own) &&
        neighbours(landMap, i).every((j) => neighbours(landMap, j).every((k) => !lakeTiles.has(k))),
    );
    if (!candidates.length) break;
    const first = candidates[int(lakes, 0, candidates.length - 1)]!;
    const size = int(lakes, 1, 3);
    own.add(first);
    while (own.size < size) {
      const candidate = [...own]
        .flatMap((i) => neighbours(landMap, i))
        .filter((i) => !own.has(i) && flat(i) && dryNeighbours(i, own))
        .sort((a, b) => a - b)[0];
      if (candidate === undefined) break;
      own.add(candidate);
    }
    const start = neighbours(landMap, first).find(
      (i) => !own.has(i) && isLand(landMap, i) && map.tiles[i]!.relief !== 'mountain',
    );
    const original = components(
      map,
      (i) => isLand(landMap, i) && map.tiles[i]!.relief !== 'mountain',
    );
    const district = original.find((part) => part.includes(first))!;
    const allowed = new Set(district.filter((i) => !own.has(i)));
    if (start === undefined || components(map, (i) => allowed.has(i)).length !== 1) continue;
    for (const i of own) {
      map.tiles[i]!.terrain = 'ter.lake';
      lakeTiles.add(i);
    }
  }
  const bodies = components(map, (i) => isLand(landMap, i));
  bodies.forEach((part, id) =>
    part.forEach((i) => {
      map.tiles[i]!.landmass = id + 1;
    }),
  );
  const mainA = bodies.find((part) => !layout || sideA(part[0]!))?.[0];
  const mainB = layout ? bodies.find((part) => !sideA(part[0]!))?.[0] : undefined;
  classifyWater(map);
  const landElevations = land.map(elevation);
  const low = Math.min(...landElevations),
    spread = Math.max(...landElevations) - low;
  addRivers(map, setup.seed, attempt, (i) => {
    const { relief } = map.tiles[i]!;
    return (
      (spread ? trunc((1000 * (elevation(i) - low)) / spread) : 0) +
      (relief === 'hills' ? 400 : relief === 'mountain' ? 800 : 0)
    );
  });
  const remainingLand = land.filter((i) => isLand(landMap, i));
  const ice = all.filter(
    (i) => map.tiles[i]!.terrain === 'ter.ocean' && (row(i) < polar || row(i) >= height - polar),
  );
  const iceNoise = field('ice', 2, 3, ice);
  for (const i of ice)
    if (row(i) === 0 || row(i) === height - 1 || iceNoise(i) >= 500)
      map.tiles[i]!.feature = 'feat.ice';
  const bands = new Map<number, number>();
  const shortfalls: Record<string, number> = {};
  const planted = new Map<number, number>();
  const band = (i: number) => trunc(row(i) / 5);
  for (const i of remainingLand) bands.set(band(i), (bands.get(band(i)) ?? 0) + 1);
  function plant(
    feature: NonNullable<Tile['feature']>,
    valid: (i: number) => boolean,
    score: (i: number) => number,
    share: number,
    capped: boolean,
  ) {
    let remaining = n(remainingLand.length, share);
    for (const i of rank(remainingLand, score)) {
      if (!remaining) break;
      const t = map.tiles[i]!,
        b = band(i);
      if (t.feature || t.relief === 'mountain' || !valid(i)) continue;
      const used = planted.get(b) ?? 0;
      if (capped && used >= trunc((450 * bands.get(b)!) / 1000)) continue;
      if (capped) planted.set(b, used + 1);
      t.feature = feature;
      remaining--;
    }
    if (remaining) shortfalls[feature] = remaining;
  }
  const grassPlains = (i: number) => grass(i) || map.tiles[i]!.terrain === 'ter.plains';
  plant(
    'feat.rainforest',
    (i) => grassPlains(i) && lat(i) < 350,
    field('rain', 1, 3, land),
    100,
    true,
  );
  plant('feat.marsh', (i) => grass(i) && map.tiles[i]!.relief === 'flat', moist, 30, false);
  plant(
    'feat.woods',
    (i) => grassPlains(i) || map.tiles[i]!.terrain === 'ter.tundra',
    field('woods', 1, 3, land),
    180,
    true,
  );
  const rng = rngFor(setup.seed, 'map', 'features', attempt);
  for (let placed = 0; placed < n(remainingLand.length, 10); placed++) {
    const candidates = remainingLand.filter((i) => {
      const tile = map.tiles[i]!;
      return (
        tile.terrain === 'ter.desert' &&
        tile.relief === 'flat' &&
        !tile.feature &&
        !tile.rivers &&
        neighbours({ map }, i).every(
          (j) => isLand({ map }, j) && map.tiles[j]!.feature !== 'feat.oasis',
        )
      );
    });
    if (!candidates.length) {
      shortfalls['feat.oasis'] = n(remainingLand.length, 10) - placed;
      break;
    }
    map.tiles[candidates[int(rng, 0, candidates.length - 1)]!]!.feature = 'feat.oasis';
  }
  return {
    map,
    landMask,
    shortfalls,
    mainlandA: mainA === undefined ? 0 : map.tiles[mainA]!.landmass,
    mainlandB: mainB === undefined ? 0 : map.tiles[mainB]!.landmass,
  };
}
