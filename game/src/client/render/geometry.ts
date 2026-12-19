import type { Extent, Point } from './camera.ts';

export const nativeHexWidth = 184;
export const hexWidth = 40;
const width = hexWidth;
const height = 46;
export const rowPitch = height * 0.75;
export const hexagon = `0,-${height / 2} ${width / 2},-${height / 4} ${width / 2},${height / 4} 0,${height / 2} -${width / 2},${height / 4} -${width / 2},-${height / 4}`;

export function hexIntersectsViewport(center: Point, viewport: Point & Extent) {
  const dx = Math.max(viewport.x - center.x, center.x - (viewport.x + viewport.width), 0);
  const dy = Math.max(viewport.y - center.y, center.y - (viewport.y + viewport.height), 0);
  return dx < width / 2 && dy < height / 2 - (height / (2 * width)) * dx;
}

export function tileCenter(tile: number, columns: number) {
  const row = Math.floor(tile / columns);
  return { x: 22 + ((tile % columns) + (row & 1) / 2) * width, y: 24 + row * rowPitch };
}

export function tileAtCameraCentre(view: Point & Extent, columns: number, rows: number) {
  const row = Math.max(
    0,
    Math.min(rows - 1, Math.round((view.y + view.height / 2 - 24) / rowPitch)),
  );
  const col = Math.max(
    0,
    Math.min(columns - 1, Math.round((view.x + view.width / 2 - 22) / width - (row & 1) / 2)),
  );
  return row * columns + col;
}

export function textureBounds(frame: {
  frame: { w: number; h: number };
  spriteSourceSize: { x: number; y: number };
  sourceSize: { w: number; h: number };
  anchor: { x: number; y: number };
}) {
  const scale = width / nativeHexWidth;
  return {
    x: scale * (frame.spriteSourceSize.x - frame.anchor.x * frame.sourceSize.w),
    y: scale * (frame.spriteSourceSize.y - frame.anchor.y * frame.sourceSize.h),
    width: frame.frame.w * scale,
    height: frame.frame.h * scale,
  };
}
