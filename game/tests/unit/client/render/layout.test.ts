import fc from 'fast-check';
import { expect, test } from 'vitest';
import { tileAtCameraCentre, tileCenter } from '#client/render/geometry.ts';

test('WP-161-AC2 ARCH-960 TEST-280: tile centres round-trip through camera coordinates', () => {
  const axis = fc.integer({ min: 0, max: 79 });
  fc.assert(
    fc.property(axis, axis, axis, axis, (col, row, extraCols, extraRows) => {
      const columns = col + extraCols + 1;
      const rows = row + extraRows + 1;
      const tile = row * columns + col;
      const point = tileCenter(tile, columns);
      expect(tileAtCameraCentre({ ...point, width: 0, height: 0 }, columns, rows)).toBe(tile);
    }),
    { seed: 20261130 },
  );
});
