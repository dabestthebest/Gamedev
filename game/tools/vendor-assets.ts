import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const sourcesUrl = new URL('art/sources.json', root);
const treeUrl =
  'https://api.github.com/repos/game-icons/icons/git/trees/82d948812bfe3f269ef8f731dcdb07b08160edc4?recursive=1';
type Source = { path: string; url: string; sha256: string | null };

async function download(url: string) {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`ERROR vendor: ${url}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

async function existing(path: URL) {
  try {
    return await readFile(path);
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}

export function iconAuthors(tree: { path: string }[], license: string) {
  const names: Record<string, string[]> = {};
  const folders: Record<string, { display: string; licence: string }> = {};
  const credits = new Map(
    license
      .split('\n')
      .filter((line) => line.startsWith('- '))
      .map((line) => {
        const display = line
          .slice(2)
          .split(/,| - CC0/)[0]!
          .trim();
        return [
          display.toLowerCase().replace(/[^a-z0-9]/g, ''),
          { display, licence: line.trimEnd().endsWith(' - CC0') ? 'CC0-1.0' : 'CC-BY-3.0' },
        ] as const;
      }),
  );
  for (const { path } of tree) {
    const match = /^([^/]+)\/([^/]+)\.svg$/.exec(path);
    if (!match) continue;
    const folder = match[1]!;
    const glyph = match[2]!;
    (names[glyph] ??= []).push(folder);
    const credit = credits.get(folder === 'lucasms' ? 'lucas' : folder.replaceAll('-', ''));
    if (credit) folders[folder] = credit;
  }
  const sorted = <T>(data: Record<string, T>) =>
    Object.fromEntries(
      Object.keys(data)
        .sort()
        .map((key) => [key, data[key]]),
    );
  for (const owners of Object.values(names)) owners.sort();
  return { names: sorted(names), folders: sorted(folders) };
}

export function verifySource(source: Source, bytes: Buffer, pin: boolean) {
  const sha = createHash('sha256').update(bytes).digest('hex');
  if (source.sha256 === null && pin) return sha;
  if (source.sha256 !== sha) throw new Error(`ERROR vendor: ${source.path}: sha256 mismatch`);
  return sha;
}

async function vendor() {
  const pin = process.argv.includes('--pin');
  const sources = JSON.parse(await readFile(sourcesUrl, 'utf8')) as Source[];
  const inputs = await Promise.all(
    sources.map(async (source) => {
      const destination = new URL(source.path, root);
      const local = await existing(destination);
      const bytes = local ?? (await download(source.url));
      source.sha256 = verifySource(source, bytes, pin);
      return { destination, local, bytes };
    }),
  );
  for (const { destination, local, bytes } of inputs) {
    if (local === null) {
      await mkdir(dirname(fileURLToPath(destination)), { recursive: true });
      await writeFile(destination, bytes);
    }
  }
  const authors = new URL('vendor/game-icons/authors.json', root);
  if ((await existing(authors)) === null) {
    const listing = JSON.parse((await download(treeUrl)).toString()) as {
      tree: { path: string }[];
      truncated: boolean;
    };
    if (listing.truncated) throw new Error('ERROR vendor: game-icons tree is truncated');
    const license = await readFile(new URL('vendor/game-icons/license.txt', root), 'utf8');
    await writeFile(authors, JSON.stringify(iconAuthors(listing.tree, license), null, 2) + '\n');
  }
  if (pin) await writeFile(sourcesUrl, JSON.stringify(sources, null, 2) + '\n');
  console.log(`Verified ${sources.length} vendored source files.`);
}

if (import.meta.main) await vendor();
