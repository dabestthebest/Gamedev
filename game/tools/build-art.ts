import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildMapPages } from './art/map.ts';
import type { Manifest } from './art/map.ts';
import { checkLicences } from './licence-check.ts';

const root = new URL('../', import.meta.url);
const output = new URL('public/assets/atlas/', root);
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
const mapCredit = {
  text: 'Hexagon Kit by Kenney (kenney.nl), CC0',
  licence: 'CC0-1.0',
  licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
};
const fontLicence = { licence: 'OFL-1.1', licenceUrl: 'https://openfontlicense.org/' };
const credits = {
  version: 1,
  sections: [
    { id: 'map', headingKey: 'Map art', lines: [mapCredit] },
    {
      id: 'fonts',
      headingKey: 'Fonts',
      lines: [
        { text: 'Cinzel by Natanael Gama', ...fontLicence },
        { text: 'Inter by Rasmus Andersson', ...fontLicence },
      ],
    },
  ],
};
const creditOutputs = [
  { path: 'src/generated/credits.json', text: json(credits) },
  {
    path: 'CREDITS.md',
    text:
      '# Credits\n\n' +
      credits.sections
        .map(
          ({ headingKey, lines }) =>
            `## ${headingKey}\n\n` +
            lines
              .map(({ text, licence, licenceUrl }) => `- ${text} ([${licence}](${licenceUrl}))\n`)
              .join(''),
        )
        .join('\n'),
  },
];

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
    for (const { path, text } of creditOutputs)
      if ((await readFile(new URL(path, root), 'utf8')) !== text)
        throw new Error(`ERROR art:stale: ${path}`);
  } else {
    await mkdir(output, { recursive: true });
    for (const { name, bytes } of outputs) await writeFile(new URL(name, output), bytes);
    await mkdir(new URL('src/generated/', root), { recursive: true });
    for (const { path, text } of creditOutputs) await writeFile(new URL(path, root), text);
  }
  console.log(`Verified ${outputs.length / 2} map atlas page(s).`);
}
