export const nativeHexWidth = 184;
const width = 40;
const height = 46;
export const rowPitch = height * 0.75;
export const hexagon = `0,-${height / 2} ${width / 2},-${height / 4} ${width / 2},${height / 4} 0,${height / 2} -${width / 2},${height / 4} -${width / 2},-${height / 4}`;

export function tileCenter(tile: number, columns: number) {
  const row = Math.floor(tile / columns);
  return { x: 22 + ((tile % columns) + (row & 1) / 2) * width, y: 24 + row * rowPitch };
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
