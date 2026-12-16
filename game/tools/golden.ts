import { writeFileSync } from 'node:fs';
import { cyrb128 } from '#core/hash.ts';
import { canonicalRulesFile } from '#data/ruleset.ts';
import { loadRuleset, readJson } from './validate-data.ts';

export const rulesetSnapshotFile = new URL(
  '../tests/golden/ruleset-snapshot.json',
  import.meta.url,
);

export function rulesetSnapshot(raw = readJson(new URL('../data/rules/', import.meta.url))) {
  const files: Record<string, string> = {};
  const constants: Record<string, Record<string, number>> = {};
  for (const path of Object.keys(raw).sort()) {
    files[path] = cyrb128(canonicalRulesFile(path, raw[path]))
      .map((word) => word.toString(16).padStart(8, '0'))
      .join('');
    if (!path.startsWith('constants/')) continue;
    const cells = raw[path] as Record<string, { value: number }>;
    constants[path.slice(10, -5).toUpperCase()] = Object.fromEntries(
      Object.keys(cells)
        .sort()
        .map((name) => [name, cells[name]!.value]),
    );
  }
  return {
    manifestVersion: (raw['manifest.json'] as { version: string }).version,
    files,
    constants,
  };
}

if (import.meta.main) {
  if (process.argv.length !== 4 || process.argv[2] !== '--only' || process.argv[3] !== 'ruleset') {
    console.error('Usage: npm run golden:update -- --only ruleset');
    process.exitCode = 1;
  } else {
    let raw: Record<string, unknown> = {};
    loadRuleset((files) => (raw = files));
    const snapshot = rulesetSnapshot(raw);
    writeFileSync(rulesetSnapshotFile, JSON.stringify(snapshot, null, 2) + '\n');
    console.log(`Ruleset snapshot updated: ${Object.keys(snapshot.files).length} files.`);
  }
}
