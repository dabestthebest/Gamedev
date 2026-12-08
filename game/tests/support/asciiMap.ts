import { opposite, tileNeighbour } from '#core/hex.ts';
import type { Dir } from '#core/types.ts';
import type { MapState, Tile } from '#rules/state/types.ts';

export class MakeStateError extends Error {}

const land = {
  g: 'ter.grassland',
  p: 'ter.plains',
  d: 'ter.desert',
  t: 'ter.tundra',
  s: 'ter.snow',
} as const;
const water = { '~': 'ter.coast', o: 'ter.ocean', l: 'ter.lake' } as const;
const features = {
  w: 'feat.woods',
  j: 'feat.rainforest',
  k: 'feat.marsh',
  y: 'feat.oasis',
  f: 'feat.floodplains',
  i: 'feat.ice',
} as const;
type TileOverride = Partial<
  Pick<
    Tile,
    | 'terrain'
    | 'relief'
    | 'feature'
    | 'resource'
    | 'improvement'
    | 'pillaged'
    | 'road'
    | 'naturalWonder'
  >
>;
export interface MapOptions {
  tiles?: Record<string, TileOverride>;
  rivers?: readonly (readonly [string, string])[];
  owner?: Record<string, number>;
}

const isWater = ({ terrain }: Tile) => Object.values(water).some((id) => id === terrain);

export function asciiMap(rows: readonly string[], options: MapOptions) {
  const labels: Record<string, number> = {};
  const map: MapState = { width: 0, height: rows.length, tiles: [], starts: [], rivers: [] };
  if (rows.length < 1 || rows.length > 80) throw new MakeStateError('height must be 1 to 80');
  for (const [r, line] of rows.entries()) {
    const odd = r % 2 === 1;
    if (odd && (!line.startsWith(' ') || line.startsWith('  ')))
      throw new MakeStateError(`row ${r} must start with one space`);
    if (!odd && line.startsWith(' '))
      throw new MakeStateError(`row ${r} must not start with a space`);
    const row = odd ? line.slice(1) : line;
    if (row.length % 2) throw new MakeStateError(`row ${r} has odd length ${row.length}`);
    const width = row.length / 2;
    if (r === 0) map.width = width;
    if (width !== map.width)
      throw new MakeStateError(`row ${r} has ${width} tiles, expected ${map.width}`);
    if (width < 1 || width > 80) throw new MakeStateError('width must be 1 to 80');
    for (let col = 0; col < width; col++) {
      const code = row[2 * col]!;
      const extra = row[2 * col + 1]!;
      const base = code.toLowerCase();
      const terrain =
        code === 'm'
          ? land.g
          : code === 'M'
            ? land.t
            : (land[base as keyof typeof land] ?? water[code as keyof typeof water]);
      if (!terrain) throw new MakeStateError(`unknown code '${code}' at ${col},${r}`);
      const feature = features[extra as keyof typeof features] ?? null;
      if (/^[A-Z0-9]$/.test(extra)) {
        if (Object.hasOwn(labels, extra)) throw new MakeStateError(`duplicate label '${extra}'`);
        labels[extra] = map.tiles.length;
      } else if (extra !== '.' && !feature)
        throw new MakeStateError(`unknown code '${extra}' at ${col},${r}`);
      const relief = base === 'm' ? 'mountain' : code === base ? 'flat' : 'hills';
      map.tiles.push({
        terrain,
        relief,
        feature,
        resource: null,
        improvement: null,
        pillaged: false,
        road: false,
        rivers: 0,
        owner: null,
        city: null,
        naturalWonder: null,
        landmass: 0,
        waterBody: 0,
      });
    }
  }
  function index(label: string, field: string) {
    if (!Object.hasOwn(labels, label))
      throw new MakeStateError(`unknown label '${label}' in options.${field}`);
    return labels[label]!;
  }
  for (const [label, tile] of Object.entries(options.tiles ?? {}))
    Object.assign(map.tiles[index(label, 'tiles')]!, tile);
  const neighbours = (tile: number) =>
    Array.from({ length: 6 }, (_, dir) => tileNeighbour(tile, dir as Dir, map.width, map.height));
  for (const [a, b] of options.rivers ?? []) {
    const i = index(a, 'rivers'),
      j = index(b, 'rivers');
    const dir = neighbours(i).indexOf(j) as Dir;
    if (dir < 0) throw new MakeStateError(`river endpoints '${a}' and '${b}' are not adjacent`);
    map.tiles[i]!.rivers |= 1 << dir;
    map.tiles[j]!.rivers |= 1 << opposite(dir);
    map.rivers.push({ id: map.rivers.length + 1, edges: [[i, dir]] });
  }
  for (const tile of map.tiles) tile.owner = options.owner?.['*'] ?? null;
  for (const [label, owner] of Object.entries(options.owner ?? {}))
    if (label !== '*') map.tiles[index(label, 'owner')]!.owner = owner;
  let landmass = 0,
    waterBody = 0;
  for (const [i, tile] of map.tiles.entries()) {
    if (tile.landmass || tile.waterBody) continue;
    const body = isWater(tile);
    const key = body ? 'waterBody' : 'landmass';
    const id = body ? ++waterBody : ++landmass;
    const queue = [i];
    tile[key] = id;
    for (const current of queue)
      for (const n of neighbours(current)) {
        if (n === null) continue;
        const next = map.tiles[n]!;
        if (!next[key] && isWater(next) === body) {
          next[key] = id;
          queue.push(n);
        }
      }
  }
  return { map, labels, index };
}
