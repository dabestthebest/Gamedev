import { roundHalfUp } from './fixed.ts';
import type { Axial, Dir, Offset, TileIndex } from './types.ts';

export const DIRECTIONS = [
  { q: 1, r: 0 },
  { q: 1, r: -1 },
  { q: 0, r: -1 },
  { q: -1, r: 0 },
  { q: -1, r: 1 },
  { q: 0, r: 1 },
] as const;

export function toAxial({ col, row }: Offset): Axial {
  return { q: col - (row - (row & 1)) / 2, r: row };
}

export function toOffset({ q, r }: Axial): Offset {
  return { col: q + (r - (r & 1)) / 2, row: r };
}

export function opposite(dir: Dir): Dir {
  return ((dir + 3) % 6) as Dir;
}

export function hexNeighbour({ q, r }: Axial, dir: Dir): Axial {
  return { q: q + DIRECTIONS[dir].q, r: r + DIRECTIONS[dir].r };
}

export function hexDistance(a: Axial, b: Axial): number {
  const dq = a.q - b.q;
  const dr = a.r - b.r;
  return (Math.abs(dq) + Math.abs(dq + dr) + Math.abs(dr)) / 2;
}

export function tileIndex({ col, row }: Offset, width: number, height: number): TileIndex | null {
  return col >= 0 && col < width && row >= 0 && row < height ? row * width + col : null;
}

export function tileOffset(index: TileIndex, width: number): Offset {
  return { col: index % width, row: Math.floor(index / width) };
}

export function tileNeighbour(
  index: TileIndex,
  dir: Dir,
  width: number,
  height: number,
): TileIndex | null {
  return tileIndex(toOffset(hexNeighbour(toAxial(tileOffset(index, width)), dir)), width, height);
}

function validateRadius(radius: number) {
  if (!Number.isSafeInteger(radius) || radius < 0) throw new RangeError('Invalid hex radius');
}

export function hexRing(center: Axial, radius: number): Axial[] {
  validateRadius(radius);
  if (radius === 0) return [{ ...center }];
  const ring: Axial[] = [];
  let cursor = { q: center.q - radius, r: center.r + radius };
  for (const dir of [0, 1, 2, 3, 4, 5] as const) {
    for (let step = 0; step < radius; step++) {
      ring.push(cursor);
      cursor = hexNeighbour(cursor, dir);
    }
  }
  return ring;
}

export function hexSpiral(center: Axial, radius: number): Axial[] {
  validateRadius(radius);
  const spiral = [{ ...center }];
  for (let n = 1; n <= radius; n++) spiral.push(...hexRing(center, n));
  return spiral;
}

export function hexRange(center: Axial, radius: number): Axial[] {
  return hexSpiral(center, radius);
}

export function hexLine(a: Axial, b: Axial): Axial[] {
  const n = hexDistance(a, b);
  if (n === 0) return [{ ...a }];
  return Array.from({ length: n + 1 }, (_, i) => {
    const qn = a.q * (n - i) + b.q * i;
    const rn = a.r * (n - i) + b.r * i;
    const sn = -qn - rn;
    let q = roundHalfUp(qn, n);
    let r = roundHalfUp(rn, n);
    const s = roundHalfUp(sn, n);
    const qError = Math.abs(q * n - qn);
    const rError = Math.abs(r * n - rn);
    const sError = Math.abs(s * n - sn);
    if (qError >= rError && qError >= sError) q = -r - s;
    else if (rError >= sError) r = -q - s;
    return { q: q || 0, r: r || 0 };
  });
}
