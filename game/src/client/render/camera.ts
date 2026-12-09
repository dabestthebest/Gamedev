export interface Point {
  x: number;
  y: number;
}

export interface Extent {
  width: number;
  height: number;
}

export interface Camera extends Point {
  zoom: number;
}

export const defaultZoom = 0.6;
const minZoom = 0.12;
const maxZoom = 1;

export function initialCamera({ width, height }: Extent): Camera {
  return { x: width / 2, y: height / 2, zoom: defaultZoom };
}

export function cameraBounds(camera: Camera, map: Extent) {
  const width = (map.width * defaultZoom) / camera.zoom;
  const height = (map.height * defaultZoom) / camera.zoom;
  return { x: camera.x - width / 2, y: camera.y - height / 2, width, height };
}

function clampAxis(pos: number, viewport: number, world: number) {
  const half = Math.min(world / 2, viewport / 2);
  return Math.max(half, Math.min(pos, world - half));
}

export function panCamera(camera: Camera, map: Extent, point: Point): Camera {
  const { width, height } = cameraBounds(camera, map);
  return {
    x: clampAxis(point.x, width, map.width),
    y: clampAxis(point.y, height, map.height),
    zoom: camera.zoom,
  };
}

export function zoomCamera(camera: Camera, map: Extent, anchor: Point, factor: number) {
  const zoom = Math.max(minZoom, Math.min(camera.zoom * factor, maxZoom));
  const ratio = camera.zoom / zoom;
  return panCamera({ ...camera, zoom }, map, {
    x: anchor.x + (camera.x - anchor.x) * ratio,
    y: anchor.y + (camera.y - anchor.y) * ratio,
  });
}

export function revealPoint(camera: Camera, map: Extent, point: Point) {
  return containsPoint(cameraBounds(camera, map), point) ? camera : panCamera(camera, map, point);
}

export function containsPoint({ x, y, width, height }: Point & Extent, point: Point) {
  return point.x >= x && point.y >= y && point.x <= x + width && point.y <= y + height;
}
