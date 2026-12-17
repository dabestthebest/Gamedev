import { readFileSync, readdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ID = /^[a-z]+\.[a-z0-9_]+$/;
const inline = (text: string) => [...text.matchAll(/`([^`]+)`/g)].map((match) => match[1]!);
const cells = (line: string) =>
  line
    .split(/(?<!\\)\|/)
    .slice(1, -1)
    .map((cell) => cell.trim());

function definitions(text: string, prefixes: ReadonlySet<string>) {
  const ids = new Set<string>();
  let section = false;
  let columns: number[] = [];
  for (const line of text.split('\n')) {
    if (line.startsWith('## ')) section = /^## 3\./.test(line);
    if (!section || !line.startsWith('|')) {
      columns = [];
      continue;
    }
    const row = cells(line);
    if (row.some((cell) => cell === 'ID' || cell.endsWith(' ID'))) {
      columns = row.flatMap((cell, index) =>
        index === 0 || cell === 'ID' || cell.endsWith(' ID') ? [index] : [],
      );
      continue;
    }
    for (const col of columns)
      for (const id of inline(row[col] ?? ''))
        if (ID.test(id) && prefixes.has(id.split('.')[0]!)) ids.add(id);
  }
  return ids;
}

export function checkDocumentation(docs: Readonly<Record<string, string>>) {
  const registry = docs['content-registry.md'];
  if (!registry) throw new Error('Missing content-registry.md');
  const prefixOwners = new Map<string, string>();
  const prefixFiles = new Map<string, string>();
  for (const line of registry.split('\n')) {
    const [prefixes, , file, owner] = cells(line);
    if (!prefixes || !file?.endsWith('.json`')) continue;
    for (const prefix of inline(prefixes))
      if (/^[a-z]+$/.test(prefix)) {
        prefixOwners.set(prefix, owner ?? '');
        prefixFiles.set(prefix, file.slice(1, -1));
      }
  }
  const registered = definitions(registry, new Set(prefixOwners.keys()));
  const local = new Set([
    'pol',
    'person',
    'promo',
    'religion',
    'moment',
    'reward',
    'quest',
    'attitude',
    'promise',
    'casus',
  ]);
  const ids = new Set(registered);
  for (const [prefix, owner] of prefixOwners) {
    if (!local.has(prefix)) continue;
    const text = docs[owner];
    if (!text) throw new Error('Missing content owner: ' + owner);
    for (const id of definitions(text, new Set([prefix]))) ids.add(id);
  }
  const problems: string[] = [];
  for (const file of Object.keys(docs).sort()) {
    let exempt = false;
    for (const [i, line] of docs[file]!.split('\n').entries()) {
      if (file === 'content-registry.md' && line.startsWith('## '))
        exempt = /^## (9|10)\./.test(line);
      if (exempt) continue;
      for (const id of inline(line)) {
        const [prefix, name] = id.split('.');
        if (
          ID.test(id) &&
          prefixOwners.has(prefix!) &&
          name !== 'md' &&
          name !== 'json' &&
          !ids.has(id)
        )
          problems.push(`ERROR content ${file}:${i + 1}: ${id}: no documented ID row`);
      }
    }
  }
  return { ids, registered, prefixFiles, problems };
}

const beliefEffectTags: Readonly<Partial<Record<string, string>>> = {
  'amenity.flat': 'amenities',
  'combat.strength': 'combat',
  'cost.pct': 'faithPurchase',
  'gpp.perDistrict': 'greatPeople',
  grant: 'unitGrant',
  'growth.pct': 'growth',
  'housing.flat': 'housing',
  'production.pct': 'production',
  'purchase.allow': 'faithPurchase',
  'religionPressure.pct': 'religionSpread',
  'unitCap.flat': 'religionSpread',
  'yield.flat': 'yields',
  'yield.perDistrictNeighbour': 'yields',
  'yield.perFollowingCity': 'yields',
  'yield.perForeignFollowers': 'yields',
};

export function beliefTags(effects: unknown) {
  if (!Array.isArray(effects) || !effects.length) return null;
  const tags = new Set<string>();
  for (const effect of effects) {
    const kind = typeof effect === 'object' && effect !== null ? effect.kind : undefined;
    if (typeof kind !== 'string' || !Object.hasOwn(beliefEffectTags, kind)) return null;
    tags.add(beliefEffectTags[kind]!);
  }
  return [...tags].sort();
}

export function checkContentRecords(
  files: Readonly<Record<string, unknown[]>>,
  catalog: ReturnType<typeof checkDocumentation>,
  required: ReadonlySet<string> = catalog.registered,
): string[] {
  const problems: string[] = [];
  const seen = new Set<string>();
  for (const name of Object.keys(files).sort()) {
    for (const row of files[name]!) {
      const id = typeof row === 'object' && row !== null && 'id' in row ? row.id : undefined;
      const prefix = `ERROR content data/rules/${name}: `;
      if (typeof id !== 'string' || !ID.test(id)) {
        problems.push(prefix + String(id) + ': invalid id');
        continue;
      }
      if (seen.has(id)) problems.push(prefix + id + ': duplicate id');
      if (!catalog.ids.has(id)) problems.push(prefix + id + ': no documented ID row');
      const expectedFile = catalog.prefixFiles.get(id.split('.')[0]!);
      if (expectedFile && name !== expectedFile)
        problems.push(prefix + id + ': expected in ' + expectedFile);
      if (name === 'beliefs.json') {
        const { effects, aiTags } = row as { effects?: unknown; aiTags?: unknown };
        const expected = beliefTags(effects);
        if (!expected) problems.push(prefix + id + ': effects need an AI tag mapping');
        else if (
          !Array.isArray(aiTags) ||
          aiTags.length !== expected.length ||
          !expected.every((tag, index) => aiTags[index] === tag)
        )
          problems.push(prefix + id + ': expected aiTags [' + expected.join(', ') + ']');
      }
      seen.add(id);
    }
  }
  for (const id of required)
    if (!seen.has(id)) problems.push('ERROR content data/rules: ' + id + ': missing record');
  return problems;
}

export function contentRows(name: string, value: unknown): unknown[] | undefined {
  if (Array.isArray(value)) return value;
  if (!value || typeof value !== 'object') return;
  const groups = value as Record<string, Record<string, unknown>>;
  if (name === 'civs.json')
    return [...Object.values(groups.civs ?? {}), ...Object.values(groups.leaders ?? {})];
  if (name === 'city-states.json')
    return [...Object.values(groups.cityStates ?? {}), ...Object.values(groups.quests ?? {})];
  if (name === 'diplomacy.json')
    return ['attitudeModifiers', 'promises', 'casusBelli'].flatMap((group) =>
      Object.keys(groups[group] ?? {}).map((id) => ({ id })),
    );
}

export function readContentInputs(raw?: Readonly<Record<string, unknown>>) {
  const design = new URL('../../plan/repo/docs/design/', import.meta.url);
  const rules = new URL('../data/rules/', import.meta.url);
  const docs = Object.fromEntries(
    readdirSync(design)
      .filter((name) => name.endsWith('.md'))
      .map((name) => [name, readFileSync(new URL(name, design), 'utf8')]),
  );
  const source =
    raw ??
    Object.fromEntries(
      readdirSync(rules)
        .filter((name) => name !== 'manifest.json' && name.endsWith('.json'))
        .map((name) => [name, JSON.parse(readFileSync(new URL(name, rules), 'utf8')) as unknown]),
    );
  const files = Object.fromEntries(
    Object.entries(source).flatMap<readonly [string, unknown[]]>(([name, value]) => {
      if (name === 'manifest.json' || name.includes('/')) return [];
      const rows = contentRows(name, value);
      return rows ? [[name, rows]] : [];
    }),
  );
  return { catalog: checkDocumentation(docs), docs, files };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { catalog, files } = readContentInputs();
  const required = process.argv.includes('--partial') ? new Set<string>() : catalog.registered;
  const problems = [...catalog.problems, ...checkContentRecords(files, catalog, required)];
  if (problems.length) {
    console.error(problems.join('\n'));
    process.exitCode = 1;
  } else {
    console.log(`Content IDs match (${required.size} required records).`);
  }
}
