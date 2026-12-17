import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { buildMapPages } from './art/map.ts';
import type { Manifest } from './art/map.ts';
import { checkLicences } from './licence-check.ts';
import type { AudioManifest, AudioSource } from './transcode-audio.ts';

const root = new URL('../', import.meta.url);
const output = new URL('public/assets/atlas/', root);
const json = (value: unknown) => JSON.stringify(value, null, 2) + '\n';
const mapCredit = {
  text: 'Hexagon Kit by Kenney (kenney.nl), CC0',
  licence: 'CC0-1.0',
  licenceUrl: 'https://creativecommons.org/publicdomain/zero/1.0/',
};
const fontLicence = { licence: 'OFL-1.1', licenceUrl: 'https://openfontlicense.org/' };
async function creditOutputs(manifest: AudioManifest) {
  const sources = JSON.parse(
    await readFile(new URL('art/sources.json', root), 'utf8'),
  ) as AudioSource[];
  const byPath = new Map(sources.map((source) => [source.path, source]));
  function sourceFor(path: string) {
    const source = byPath.get(path);
    if (!source) throw new Error(`ERROR art:credit: ${path} is not pinned`);
    return source;
  }
  const music = manifest.music.map(({ title }) => {
    const { author, licence, licenceUrl } = sourceFor(`vendor/music/${title}.mp3`);
    return {
      text: `"${title}" ${author} (incompetech.com) — Licensed under Creative Commons: By Attribution 4.0 License`,
      licence,
      licenceUrl,
    };
  });
  const importedSounds = [...new Set(manifest.sounds.map(({ src }) => src))]
    .filter((src) => src.startsWith('unciv-sounds/'))
    .map((src) => sourceFor(`vendor/${src}`));
  const sounds = importedSounds
    .filter(({ licence }) => licence !== 'CC0-1.0')
    .map(({ title, origin, originAuthor, licence, licenceUrl, modified }) => ({
      text: `"${title}" by ${originAuthor} (${origin}), ${licence.replaceAll('-', ' ')}, ${modified?.replace(';', ',')}`,
      licence,
      licenceUrl,
    }));
  const cc0 = { licence: mapCredit.licence, licenceUrl: mapCredit.licenceUrl };
  const courtesy = importedSounds
    .filter(({ licence }) => licence === 'CC0-1.0')
    .map(({ originAuthor }) => originAuthor)
    .join(', ');
  const credits = {
    version: 1,
    sections: [
      { id: 'map', headingKey: 'Map art', lines: [mapCredit] },
      { id: 'music', headingKey: 'Music', lines: music },
      {
        id: 'sounds',
        headingKey: 'Sounds',
        lines: [
          ...sounds,
          { text: 'Kenney (kenney.nl), CC0', ...cc0 },
          { text: `CC0 sound contributors: ${courtesy}`, ...cc0 },
        ],
      },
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
  return [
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
}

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
  const manifest = JSON.parse(
    await readFile(new URL('art/manifest.json', root), 'utf8'),
  ) as AudioManifest;
  const credits = await creditOutputs(manifest);
  if (process.argv.includes('--check')) {
    const existing = await readdir(output);
    for (const { name, bytes } of outputs)
      if (!(await readFile(new URL(name, output))).equals(bytes))
        throw new Error(`ERROR art:stale: ${name}`);
    const names = new Set(outputs.map(({ name }) => name));
    for (const file of existing)
      if (!names.has(file)) throw new Error(`ERROR art:untracked: ${file}`);
    for (const { path, text } of credits)
      if ((await readFile(new URL(path, root), 'utf8')) !== text)
        throw new Error(`ERROR art:stale: ${path}`);
  } else {
    await mkdir(output, { recursive: true });
    for (const { name, bytes } of outputs) await writeFile(new URL(name, output), bytes);
    await mkdir(new URL('src/generated/', root), { recursive: true });
    for (const { path, text } of credits) await writeFile(new URL(path, root), text);
  }
  console.log(`Verified ${outputs.length / 2} map atlas page(s).`);
}
