import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildMapPages } from './art/map.ts';
import type { Manifest } from './art/map.ts';
import { checkLicences } from './licence-check.ts';

const root = new URL('../', import.meta.url);
const output = new URL('public/assets/atlas/', root);
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';

export async function artOutputs() {
  const errors = await checkLicences(root);
  if (errors.length) throw new Error(errors.join('\n'));
  const manifest = JSON.parse(
    await readFile(new URL('art/manifest.json', root), 'utf8'),
  ) as Manifest;
  const pages = await buildMapPages(manifest, fileURLToPath(root));
  return pages.flatMap(({ image, data, json: page }) => [
    { name: image, bytes: data },
    { name: image.replace('.png', '.json'), bytes: Buffer.from(json(page)) },
  ]);
}

if (import.meta.main) {
  const outputs = await artOutputs();
  if (process.argv.includes('--check')) {
    const existing = await readdir(output);
    for (const { name, bytes } of outputs)
      if (!(await readFile(new URL(name, output))).equals(bytes))
        throw new Error(`ERROR art:stale: ${name}`);
    const names = new Set(outputs.map(({ name }) => name));
    for (const file of existing)
      if (!names.has(file)) throw new Error(`ERROR art:untracked: ${file}`);
  } else {
    await mkdir(output, { recursive: true });
    for (const { name, bytes } of outputs) await writeFile(new URL(name, output), bytes);
  }
  console.log(`Verified ${outputs.length / 2} map atlas page(s).`);
}
