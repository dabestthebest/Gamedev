import { readdir, readFile } from 'node:fs/promises';
import { relative, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { verifySource } from './vendor-assets.ts';

type Source = Parameters<typeof verifySource>[0] & Record<string, unknown>;
const asset = new Set(['CC0-1.0', 'CC-BY-3.0', 'CC-BY-4.0', 'OFL-1.1', 'MIT', 'Apache-2.0']);
const software = new Set([
  'MIT',
  'Apache-2.0',
  'ISC',
  'BSD-2-Clause',
  'BSD-3-Clause',
  '0BSD',
  'OFL-1.1',
  'CC0-1.0',
  'CC-BY-3.0',
]);
const fields = [
  'path',
  'url',
  'title',
  'author',
  'licence',
  'licenceUrl',
  'origin',
  'originAuthor',
  'modified',
  'sha256',
];
const root = new URL('../', import.meta.url);

export function ignoredAudioOriginal(path: string) {
  return /^(?:vendor\/music\/[^/]+\.mp3|vendor\/unciv-sounds\/[^/]+\.mp3|vendor\/kenney\/(?:interface-sounds|ui-audio|impact-sounds|rpg-audio|music-jingles)\/Audio\/.+\.ogg)$/.test(
    path,
  );
}

export function softwareAllowed(expression: unknown) {
  if (typeof expression !== 'string') return false;
  const tokens = expression.match(/\(|\)|[^\s()]+/g) ?? [];
  let cursor = 0;
  function term(): boolean {
    const token = tokens[cursor++];
    if (token === '(') {
      const value = parseOr();
      if (tokens[cursor++] !== ')') throw new Error();
      return value;
    }
    if (!token || token === ')' || token === 'AND' || token === 'OR') throw new Error();
    return software.has(token);
  }
  function parseAnd() {
    let ok = term();
    while (tokens[cursor] === 'AND') {
      cursor++;
      ok = term() && ok;
    }
    return ok;
  }
  function parseOr() {
    let ok = parseAnd();
    while (tokens[cursor] === 'OR') {
      cursor++;
      ok = parseAnd() || ok;
    }
    return ok;
  }
  try {
    return parseOr() && cursor === tokens.length;
  } catch {
    return false;
  }
}

export async function checkLicences(base = root) {
  const sources = JSON.parse(await readFile(new URL('art/sources.json', base), 'utf8')) as Source[];
  const lock = JSON.parse(await readFile(new URL('package-lock.json', base), 'utf8')) as {
    packages: Record<string, { dev?: boolean; license?: string }>;
  };
  const errors: string[] = [];
  const pinned = new Set<string>();
  for (const source of sources) {
    if (
      !fields.every((field) => Object.hasOwn(source, field)) ||
      typeof source.licence !== 'string' ||
      !asset.has(source.licence)
    ) {
      errors.push(`ERROR licence:L2: ${source.path}: missing fields or forbidden licence`);
      continue;
    }
    pinned.add(source.path);
    try {
      verifySource(source, await readFile(new URL(source.path, base)), false);
    } catch (error) {
      if (
        (error as NodeJS.ErrnoException).code === 'ENOENT' &&
        ignoredAudioOriginal(source.path) &&
        /^[a-f0-9]{64}$/.test(source.sha256 ?? '')
      )
        continue;
      errors.push(`ERROR licence:L1: ${source.path}: source missing or SHA-256 differs`);
    }
  }
  for (const entry of await readdir(new URL('vendor/', base), {
    recursive: true,
    withFileTypes: true,
  })) {
    if (!entry.isFile()) continue;
    const path = relative(fileURLToPath(base), join(entry.parentPath, entry.name)).replaceAll(
      '\\',
      '/',
    );
    if (
      !path.startsWith('vendor/music/') &&
      path !== 'vendor/game-icons/authors.json' &&
      !pinned.has(path)
    )
      errors.push(`ERROR licence:L1: ${path}: unpinned file`);
  }
  for (const [path, { dev, license }] of Object.entries(lock.packages)) {
    if (path && !dev && !softwareAllowed(license))
      errors.push(`ERROR licence:L6: ${path}: forbidden runtime licence ${license ?? '(missing)'}`);
  }
  return errors;
}

if (import.meta.main) {
  const errors = await checkLicences();
  if (errors.length) {
    console.error(errors.join('\n'));
    process.exitCode = 1;
  } else console.log('Verified vendor source and runtime dependency licences.');
}
