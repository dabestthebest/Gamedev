import { cpSync, existsSync, readFileSync, readdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { hashState } from '#core/hash.ts';

const source = fileURLToPath(new URL('../data/rules/', import.meta.url));
const target = fileURLToPath(new URL('../tests/fixtures/ruleset/', import.meta.url));
const wp = process.argv[2];
if (!wp || !/^WP-\d{3}[a-z]?$/.test(wp)) {
  throw new Error('Usage: npm run fixtures:ruleset -- WP-NNN');
}
const files = Object.fromEntries(
  readdirSync(source, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => {
      const path = join(entry.parentPath, entry.name);
      return [relative(source, path).replaceAll('\\', '/'), readFileSync(path, 'utf8')];
    }),
);
if (existsSync(target)) {
  for (const entry of readdirSync(target, { recursive: true, withFileTypes: true })) {
    const path = join(entry.parentPath, entry.name);
    const name = relative(target, path).replaceAll('\\', '/');
    if (entry.isFile() && name !== 'FROZEN.json' && !Object.hasOwn(files, name)) unlinkSync(path);
  }
}
cpSync(source, target, { recursive: true });
const metadata = { sourceHash: hashState(files), copiedAt: new Date().toISOString(), wp };
writeFileSync(join(target, 'FROZEN.json'), JSON.stringify(metadata, null, 2) + '\n');
console.log(`Frozen ruleset: ${Object.keys(files).length} files (${metadata.sourceHash}).`);
