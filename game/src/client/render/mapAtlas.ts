interface Frame {
  frame: { x: number; y: number; w: number; h: number };
  spriteSourceSize: { x: number; y: number };
  sourceSize: { w: number; h: number };
  anchor: { x: number; y: number };
}
export type MapAtlas = Record<string, Frame & { image: string }>;
interface Page {
  frames: Record<string, Frame>;
  meta: { image: string };
}

export async function loadMapAtlas(base: string): Promise<MapAtlas> {
  const path = `${base}assets/atlas/`;
  const response = await fetch(`${path}map-0.json`);
  if (!response.ok) throw new Error('Map atlas unavailable');
  const page: Page = await response.json();
  const image = path + page.meta.image;
  const bitmap = new Image();
  bitmap.src = image;
  await bitmap.decode();
  return Object.fromEntries(
    Object.entries(page.frames).map(([id, frame]) => [id, { ...frame, image }]),
  );
}
