import fc from 'fast-check';
import { expect, test } from 'vitest';
import { hexDistance, hexLine, hexNeighbour, opposite, toAxial, toOffset } from '#core/hex.ts';
import type { Dir } from '#core/types.ts';

const coordinate = fc.integer({ min: -50, max: 50 });
const axial = fc.record({ q: coordinate, r: coordinate });

test('ARCH-260: offsets invert and reversed lines traverse the same adjacent tiles', () => {
  fc.assert(
    fc.property(axial, axial, fc.integer({ min: 0, max: 5 }), (a, b, n) => {
      const dir = n as Dir;
      expect(toAxial(toOffset(a))).toEqual(a);
      expect(hexDistance(a, hexNeighbour(a, dir))).toBe(1);
      let rotated = a;
      for (let i = 0; i < 6; i++) rotated = { q: 0 - rotated.r, r: rotated.q + rotated.r };
      expect(rotated).toEqual(a);
      expect(hexNeighbour(hexNeighbour(a, dir), opposite(dir))).toEqual(a);
      const line = hexLine(a, b);
      expect(line).toEqual(hexLine(b, a).reverse());
      expect(line).toHaveLength(hexDistance(a, b) + 1);
      expect(line[0]).toEqual(a);
      expect(line.at(-1)).toEqual(b);
      for (let i = 1; i < line.length; i++) expect(hexDistance(line[i - 1]!, line[i]!)).toBe(1);
    }),
    { seed: 20261130, numRuns: 1000 },
  );
});
