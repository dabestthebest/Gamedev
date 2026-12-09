import { expect, test } from 'vitest';
import { textureBounds, tileCenter } from '#client/render/geometry.ts';

test('WP-038-AC1 ART-100 ART-110: position cropped textures from their common source anchor', () => {
  expect(tileCenter(7, 7)).toEqual({ x: 42, y: 58.5 });
  const bounds = textureBounds({
    frame: { w: 184, h: 100 },
    spriteSourceSize: { x: 4, y: 114 },
    sourceSize: { w: 192, h: 256 },
    anchor: { x: 95.5 / 192, y: 167 / 256 },
  });
  expect(bounds.width).toBeCloseTo(40);
  expect(bounds.x).toBeCloseTo(-19.8913);
  expect(bounds.y).toBeCloseTo(-11.5217);
});
