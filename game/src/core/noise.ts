import { idiv, mulDivFloor } from './fixed.ts';

export const NOISE_SCALE = 65536;

function lattice(seed: number, x: number, y: number): number {
  let hash = seed ^ Math.imul(x, 0x9e3779b1) ^ Math.imul(y, 0x85ebca77);
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  return (hash ^ (hash >>> 16)) >>> 16;
}

function smooth(t: number): number {
  return mulDivFloor(mulDivFloor(t, t, NOISE_SCALE), 3 * NOISE_SCALE - 2 * t, NOISE_SCALE);
}

function lerp(a: number, b: number, t: number): number {
  return a + mulDivFloor(b - a, t, NOISE_SCALE);
}

export function valueNoise(seed: number, x: number, y: number, period: number): number {
  if (period < 1) throw new RangeError('Noise period must be positive');
  const i = idiv(x, period);
  const j = idiv(y, period);
  const u = smooth(mulDivFloor(x - i * period, NOISE_SCALE, period));
  const v = smooth(mulDivFloor(y - j * period, NOISE_SCALE, period));
  return lerp(
    lerp(lattice(seed, i, j), lattice(seed, i + 1, j), u),
    lerp(lattice(seed, i, j + 1), lattice(seed, i + 1, j + 1), u),
    v,
  );
}

export function octaveNoise(
  seed: number,
  x: number,
  y: number,
  octaves: readonly { period: number; weight: number }[],
): number {
  let sum = 0;
  let weights = 0;
  for (const { period, weight } of octaves) {
    if (!Number.isSafeInteger(weight) || weight < 0) throw new RangeError('Invalid octave weight');
    sum += weight * valueNoise(seed, x, y, period);
    weights += weight;
  }
  return idiv(sum, weights);
}
