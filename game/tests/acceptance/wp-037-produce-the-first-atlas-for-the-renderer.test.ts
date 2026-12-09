import { readFile } from 'node:fs/promises';
import { expect, test } from 'vitest';
import { artOutputs } from '#tools/build-art.ts';

test('WP-037-AC1 ART-560 ART-670: shipped atlas frames and credits resolve from generated output', async () => {
  const root = new URL('../../', import.meta.url);
  const manifest = JSON.parse(await readFile(new URL('art/manifest.json', root), 'utf8')) as {
    frames: { id: string }[];
  };
  const ids: string[] = [];
  for (const { name, bytes } of await artOutputs()) {
    expect(await readFile(new URL(`public/assets/atlas/${name}`, root))).toEqual(bytes);
    if (name.endsWith('.json')) ids.push(...Object.keys(JSON.parse(bytes.toString()).frames));
  }
  expect(ids.sort()).toEqual(manifest.frames.map(({ id }) => id).sort());
  expect(await readFile(new URL('src/generated/credits.json', root), 'utf8')).toContain(
    'Hexagon Kit by Kenney (kenney.nl), CC0',
  );
});
