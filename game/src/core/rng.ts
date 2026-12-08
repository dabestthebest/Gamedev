import { cyrb128 } from './hash.ts';
import type { Pct, RngState } from './types.ts';

export const RNG_WARMUP = 15;
const UINT32_RANGE = 0x1_0000_0000;

export function nextU32(rng: RngState): number {
  const [a, b, c, d] = rng;
  const draw = (a + b + d) >>> 0;
  rng[0] = (b ^ (b >>> 9)) >>> 0;
  rng[1] = (c + (c << 3)) >>> 0;
  rng[2] = (((c << 21) | (c >>> 11)) + draw) >>> 0;
  rng[3] = (d + 1) >>> 0;
  return draw;
}

export function seedRng(seed: string, streamName: string): RngState {
  const rng = cyrb128(seed + '|' + streamName);
  for (let i = 0; i < RNG_WARMUP; i++) nextU32(rng);
  return rng;
}

export function rngFor(seed: string, ...keys: (string | number)[]): RngState {
  return cyrb128([seed, ...keys].join('|'));
}

export function int(rng: RngState, lo: number, hi: number): number {
  const span = hi - lo + 1;
  if (!Number.isSafeInteger(lo) || !Number.isSafeInteger(hi) || span < 1 || span > UINT32_RANGE) {
    throw new RangeError('Invalid inclusive random interval');
  }
  const limit = UINT32_RANGE - (UINT32_RANGE % span);
  let draw = nextU32(rng);
  while (draw >= limit) draw = nextU32(rng);
  return lo + (draw % span);
}

export function chance(rng: RngState, pct: Pct): boolean {
  if (!Number.isInteger(pct) || pct < 0 || pct > 100) throw new RangeError('Invalid probability');
  return int(rng, 0, 99) < pct;
}

export function pick<T>(rng: RngState, items: readonly T[]): T {
  return items[int(rng, 0, items.length - 1)]!;
}

export function shuffle<T>(rng: RngState, items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = int(rng, 0, i);
    [items[i], items[j]] = [items[j]!, items[i]!];
  }
  return items;
}

export function weighted(rng: RngState, weights: readonly number[]): number {
  let sum = 0;
  for (const weight of weights) {
    if (!Number.isSafeInteger(weight) || weight < 0) throw new RangeError('Invalid weight');
    sum += weight;
  }
  let n = int(rng, 0, sum - 1);
  for (const [index, weight] of weights.entries()) {
    n -= weight;
    if (n < 0) return index;
  }
  throw new RangeError('Unreachable weighted selection');
}
