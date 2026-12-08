import fc from 'fast-check';
import { expect, test } from 'vitest';
import { mulDivFloor, pctOf, roundHalfUp } from '#core/fixed.ts';
import { canonicalJson, hashState } from '#core/hash.ts';
import { int, rngFor, shuffle } from '#core/rng.ts';

const options = { seed: 20261130, numRuns: 200 };
const signed = fc.integer({ min: -100_000, max: 100_000 });
const positive = fc.integer({ min: 1, max: 100_000 });

test('WP-008-AC5 TEST-280: fixed-point operations agree with exact BigInt arithmetic', () => {
  const floor = (a: bigint, b: bigint) => a / b - BigInt(a % b < 0n);
  fc.assert(
    fc.property(signed, signed, positive, (a, b, divisor) => {
      const x = BigInt(a);
      const y = BigInt(b);
      const d = BigInt(divisor);
      expect(mulDivFloor(a, b, divisor)).toBe(Number(floor(x * y, d)));
      expect(pctOf(a, b)).toBe(Number(floor(x * y, 100n)));
      expect(roundHalfUp(a, divisor)).toBe(Number(floor(2n * x + d, 2n * d)));
    }),
    options,
  );
});

test('WP-008-AC5 TEST-280: keyed RNG draws replay within range and shuffles preserve multiplicity', () => {
  fc.assert(
    fc.property(fc.string(), fc.array(signed), signed, positive, (seed, values, lo, span) => {
      const hi = lo + span - 1;
      const sample = () => {
        const rng = rngFor(seed, 'property');
        return {
          draws: Array.from({ length: 10 }, () => int(rng, lo, hi)),
          order: shuffle(rng, [...values]),
        };
      };
      const result = sample();
      expect(result.draws.every((value) => value >= lo && value <= hi)).toBe(true);
      expect([...result.order].sort((a, b) => a - b)).toEqual([...values].sort((a, b) => a - b));
      expect(sample()).toEqual(result);
    }),
    options,
  );
});

test('WP-008-AC5 TEST-280: canonical integer JSON round-trips independently of key order', () => {
  fc.assert(
    fc.property(fc.dictionary(fc.string(), fc.array(signed)), (value) => {
      const reordered = Object.fromEntries(Object.entries(value).reverse());
      expect(JSON.parse(canonicalJson(value))).toEqual(value);
      expect(hashState(value)).toBe(hashState(reordered));
    }),
    options,
  );
});
