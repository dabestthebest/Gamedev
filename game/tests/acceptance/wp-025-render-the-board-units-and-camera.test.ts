import { expect, test } from 'vitest';
import {
  cameraBounds,
  initialCamera,
  panCamera,
  revealPoint,
  zoomCamera,
} from '#client/render/camera.ts';

test('WP-025-AC1 ARCH-820: clamp zoom and pan and preserve the cursor anchor', () => {
  const world = { width: 1800, height: 900 };
  const camera = initialCamera(world);
  const anchor = { x: 700, y: 500 };
  const positionInViewport = (view: ReturnType<typeof cameraBounds>) => [
    (anchor.x - view.x) / view.width,
    (anchor.y - view.y) / view.height,
  ];
  const zoomed = zoomCamera(camera, world, anchor, 2);
  expect(zoomed.zoom).toBe(1);
  const relative = positionInViewport(cameraBounds(camera, world));
  const actual = positionInViewport(cameraBounds(zoomed, world));
  expect(actual[0]).toBeCloseTo(relative[0]!);
  expect(actual[1]).toBeCloseTo(relative[1]!);
  expect(zoomCamera(zoomed, world, anchor, 0.01).zoom).toBe(0.12);
  const view = cameraBounds(panCamera(zoomed, world, { x: -500, y: 9999 }), world);
  expect(view.x).toBe(0);
  expect(view.y + view.height).toBe(world.height);
  expect(revealPoint(zoomed, world, anchor)).toBe(zoomed);
  expect(revealPoint(zoomed, world, { x: 1700, y: 500 }).x).toBe(1260);
});
