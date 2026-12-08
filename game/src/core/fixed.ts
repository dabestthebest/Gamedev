import type { Pct, T10 } from './types.ts';

function safeInteger(value: number): number {
  if (!Number.isSafeInteger(value)) throw new RangeError('Expected a safe integer');
  return value;
}

export function idiv(a: number, b: number): number {
  safeInteger(a);
  if (safeInteger(b) === 0) throw new RangeError('Cannot divide by zero');
  const remainder = a % b;
  return (a - remainder) / b - (remainder !== 0 && a < 0 !== b < 0 ? 1 : 0) || 0;
}

export function mulDivFloor(a: number, b: number, c: number): number {
  return idiv(safeInteger(a) * safeInteger(b), c);
}

export function pctOf(x: number, pct: Pct): number {
  return mulDivFloor(x, pct, 100);
}

export function roundHalfUp(a: number, b: number): number {
  const floor = idiv(a, b);
  if (b < 0) throw new RangeError('Expected a positive denominator');
  const remainder = a % b;
  const positiveRemainder = remainder < 0 ? remainder + b : remainder;
  return floor + (positiveRemainder >= Math.ceil(b / 2) ? 1 : 0);
}

export function round5T10(x: T10): T10 {
  return safeInteger(50 * roundHalfUp(x, 50));
}

export function clamp(value: number, low: number, high: number): number {
  return Math.min(high, Math.max(low, value));
}

export function isqrt(value: number): number {
  if (safeInteger(value) < 0) throw new RangeError('Expected a nonnegative radicand');
  if (value < 2) return value;
  let prev = value;
  let next = idiv(value, 2) + (value % 2);
  while (next < prev) {
    prev = next;
    next = idiv(prev + idiv(value, prev), 2);
  }
  return prev;
}

export function ipow(base: number, exp: number): number {
  safeInteger(base);
  if (safeInteger(exp) < 0) throw new RangeError('Expected a nonnegative exponent');
  let result = 1;
  for (let n = 0; n < exp; n++) result = safeInteger(result * base);
  return result;
}
