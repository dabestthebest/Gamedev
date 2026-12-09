import { roundHalfUp } from '#core/fixed.ts';
import { opposite, tileOffset } from '#core/hex.ts';
import { rngFor, shuffle } from '#core/rng.ts';
import type { Dir } from '#core/types.ts';
import { isLand, neighbour, neighbours } from '#rules/map/selectors.ts';
import type { MapState } from '#rules/state/types.ts';

interface Corner {
  height: number;
  distance: number;
  edges: Edge[];
}
interface Edge {
  tile: number;
  dir: Dir;
  other: number;
  ends: [Corner, Corner];
}
const offsets = [
  [1, -1],
  [0, -2],
  [-1, -1],
  [-1, 1],
  [0, 2],
  [1, 1],
] as const;

export function nextRiverStep<E, C extends Pick<Corner, 'height' | 'distance'>>(
  candidates: readonly { edge: E; far: C }[],
  edgeOrder: (a: E, b: E) => number,
) {
  return [...candidates].sort(
    (a, b) =>
      a.far.height - b.far.height || a.far.distance - b.far.distance || edgeOrder(a.edge, b.edge),
  )[0];
}

export function addRivers(
  map: MapState,
  seed: string,
  attempt: number,
  elevation: (tile: number) => number,
) {
  const state = { map };
  const water = map.tiles.flatMap((_, i) => (isLand(state, i) ? [] : [i]));
  const distance = new Array<number>(map.tiles.length).fill(Infinity);
  for (const i of water) distance[i] = 0;
  for (const i of water)
    for (const j of neighbours(state, i)) {
      if (distance[j] !== Infinity) continue;
      distance[j] = distance[i]! + 1;
      water.push(j);
    }
  const corners = new Map<string, Corner>();
  const incident = new Set<Corner>();
  const land = map.tiles.flatMap((_, i) => (isLand(state, i) ? [i] : []));
  function corner(i: number, d: number) {
    const { col, row } = tileOffset(i, map.width);
    const [dx, dy] = offsets[d]!;
    const key = 2 * col + (row & 1) + dx + ',' + (3 * row + dy);
    let node = corners.get(key);
    if (node) return node;
    const a = neighbour(state, i, d as Dir),
      b = neighbour(state, i, ((d + 1) % 6) as Dir);
    const dry = a !== null && b !== null && isLand(state, a) && isLand(state, b);
    node = {
      height: dry ? elevation(i) + elevation(a) + elevation(b) : -1,
      distance: dry ? Math.min(distance[i]!, distance[a]!, distance[b]!) : 0,
      edges: [],
    };
    corners.set(key, node);
    return node;
  }
  for (const i of land)
    for (let d = 0; d < 6; d++) {
      const j = neighbour(state, i, d as Dir);
      if (j === null || i >= j || !isLand(state, j)) continue;
      const ends: Edge['ends'] = [corner(i, (d + 5) % 6), corner(i, d)];
      const edge: Edge = { tile: i, dir: d as Dir, other: j, ends };
      for (const node of ends) node.edges.push(edge);
    }
  const riverTiles = new Set<number>();
  const tooClose = new Set<number>();
  const taken = new Set<Edge>();
  const sources = shuffle(
    rngFor(seed, 'map', 'rivers', attempt),
    land.filter((i) => distance[i]! >= 3 && map.tiles[i]!.relief !== 'flat'),
  );
  const target = roundHalfUp(land.length * 250, 1000);
  for (const source of sources) {
    if (riverTiles.size >= target) break;
    if (tooClose.has(source)) continue;
    let current = offsets.map((_, d) => corner(source, d)).sort((a, b) => b.height - a.height)[0]!;
    const walk = new Set<Edge>();
    let joined = false;
    while (walk.size < 24) {
      const next = nextRiverStep(
        current.edges
          .filter((edge) => !taken.has(edge) && !walk.has(edge))
          .map((edge) => ({
            edge,
            far: edge.ends[0] === current ? edge.ends[1] : edge.ends[0],
          })),
        (a, b) => a.tile - b.tile || a.dir - b.dir,
      );
      if (!next) break;
      walk.add(next.edge);
      current = next.far;
      if (current.height < 0 || incident.has(current)) {
        joined = true;
        break;
      }
    }
    if (!joined || walk.size < 4) continue;
    const edges: [number, Dir][] = [];
    for (const edge of walk) {
      const { tile, dir, other, ends } = edge;
      taken.add(edge);
      edges.push([tile, dir]);
      map.tiles[tile]!.rivers |= 1 << dir;
      map.tiles[other]!.rivers |= 1 << opposite(dir);
      for (const node of ends) incident.add(node);
      for (const i of [tile, other]) {
        riverTiles.add(i);
        tooClose.add(i);
        for (const j of neighbours(state, i)) {
          tooClose.add(j);
          for (const k of neighbours(state, j)) tooClose.add(k);
        }
      }
    }
    map.rivers.push({ id: map.rivers.length + 1, edges });
  }
  for (const i of riverTiles) {
    const tile = map.tiles[i]!;
    if (tile.terrain === 'ter.desert' && tile.relief === 'flat' && !tile.feature)
      tile.feature = 'feat.floodplains';
  }
}
