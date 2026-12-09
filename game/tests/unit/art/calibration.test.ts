import sharp from 'sharp';
import { expect, test } from 'vitest';

test('WP-038-AC1 ART-700: measure the opaque centers and top rays of the original renders', async () => {
  const sources = new URL('../../../vendor/kenney/hexagon-kit-1.0/Isometric/', import.meta.url);
  for (const [name, expectedTop] of [
    ['grass', 290],
    ['sand', 290],
    ['dirt', 306],
    ['stone', 290],
    ['water', 306],
  ] as const) {
    const path = new URL(name + '_N.png', sources);
    const { data, info } = await sharp(decodeURIComponent(path.pathname))
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    let left = info.width,
      right = -1,
      top = -1,
      wide = -1;
    for (let y = 0; y < info.height; y++) {
      let min = info.width,
        max = -1;
      for (let x = 0; x < info.width; x++) {
        if (data[(y * info.width + x) * info.channels + 3]! < 128) continue;
        min = Math.min(min, x);
        max = x;
      }
      if (max < 0) continue;
      if (top < 0) top = y;
      if (wide < 0 && max - min + 1 >= 182) wide = y;
      left = Math.min(left, min);
      right = Math.max(right, max);
    }
    expect((left + right) / 2).toBe(255.5);
    expect(top).toBe(expectedTop);
    expect(Math.abs(wide - top - 26.6)).toBeLessThanOrEqual(2);
  }
});
