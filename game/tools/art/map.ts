import { MaxRectsPacker } from 'maxrects-packer';
import sharp from 'sharp';

const pageSize = 2048;
const extrude = 1;
const png = { compressionLevel: 9, adaptiveFiltering: false, palette: false } as const;
interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}
export interface Manifest {
  crop: Box;
  anchor: { x: number; y: number };
  frames: { id: string; src: string; remap: string[]; terrainVariants: boolean }[];
}

export async function buildMapPages(manifest: Manifest, root: string) {
  const { crop, anchor } = manifest;
  const packer = new MaxRectsPacker(pageSize, pageSize, 2, { smart: false, allowRotation: false });
  const images = new Map<string, { buffer: Buffer; trim: Box }>();
  for (const { id, src } of [...manifest.frames].sort((a, b) =>
    a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
  )) {
    if (images.has(id)) throw new Error(`ERROR art:frame: duplicate ${id}`);
    const { data } = await sharp(root + src)
      .extract({ left: crop.x, top: crop.y, width: crop.w, height: crop.h })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    let left = crop.w,
      top = crop.h,
      right = -1,
      bottom = -1;
    for (let y = 0; y < crop.h; y++) {
      for (let x = 0; x < crop.w; x++) {
        if (!data[(y * crop.w + x) * 4 + 3]) continue;
        left = Math.min(left, x);
        top = Math.min(top, y);
        right = Math.max(right, x);
        bottom = Math.max(bottom, y);
      }
    }
    if (right < left) throw new Error(`ERROR art:frame: empty ${id}`);
    const w = right - left + 1,
      h = bottom - top + 1;
    const cropped = await sharp(data, { raw: { width: crop.w, height: crop.h, channels: 4 } })
      .extract({ left, top, width: w, height: h })
      .raw()
      .toBuffer();
    const buffer = await sharp(cropped, { raw: { width: w, height: h, channels: 4 } })
      .extend({ top: extrude, left: extrude, right: extrude, bottom: extrude, extendWith: 'copy' })
      .png(png)
      .toBuffer();
    images.set(id, { buffer, trim: { x: left, y: top, w, h } });
    packer.add(w + 2 * extrude, h + 2 * extrude, id);
  }
  if (packer.bins.length > 4) throw new Error('ERROR art:pages: atlas exceeds page budget');
  return Promise.all(
    packer.bins.map(async (page, index) => {
      const image = `map-${index}.png`;
      const rectangles = page.rects.map((rect) => ({
        id: String(rect.data),
        x: rect.x,
        y: rect.y,
      }));
      rectangles.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
      const frames = Object.fromEntries(
        rectangles.map(({ id, x, y }) => {
          const { trim } = images.get(id)!;
          const { w, h } = trim;
          return [
            id,
            {
              frame: { x: x + extrude, y: y + extrude, w, h },
              rotated: false,
              trimmed: true,
              spriteSourceSize: trim,
              sourceSize: { w: crop.w, h: crop.h },
              anchor: { x: anchor.x / crop.w, y: anchor.y / crop.h },
            },
          ];
        }),
      );
      const data = await sharp({
        create: { width: pageSize, height: pageSize, channels: 4, background: '#00000000' },
      })
        .composite(
          rectangles.map(({ id, x, y }) => ({ input: images.get(id)!.buffer, left: x, top: y })),
        )
        .png(png)
        .toBuffer();
      return {
        image,
        data,
        json: { frames, meta: { image, scale: '1', size: { w: pageSize, h: pageSize } } },
      };
    }),
  );
}
