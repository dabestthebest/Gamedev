import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { cyrb128 } from '#core/hash.ts';
import { canonicalRulesFile } from '#data/ruleset.ts';
import { canonicalJson, createContext, createGame, hashState } from '#rules/api.ts';
import { playRounds } from './lib/drive.ts';
import { simulationSetup } from './sim/setup.ts';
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

export const goldenCases = [
  { seed: '1', size: 'small', civs: 2 },
  { seed: '2', size: 'small', civs: 3 },
  { seed: '3', size: 'medium', civs: 4 },
] as const;
type GoldenCase = (typeof goldenCases)[number];
export const goldenName = ({ seed, size }: GoldenCase) => `${seed}-${size}.json`;
const goldenFile = (name: string) => new URL(`../tests/golden/${name}`, import.meta.url);
const summaryInterval = 10;
const goldenRounds = 100;
type Counts = {
  cities: number;
  population: number;
  techs: number;
  policies: number;
  units: number;
};
type Summary = { round: number; civs: Counts[] };

export async function generateGolden(options: GoldenCase) {
  const { testRuleset } = await import('#tests/support/ruleset.ts');
  const rules = testRuleset();
  const setup = { ...simulationSetup(rules, options, 0), seed: options.seed };
  const ctx = createContext(rules, { checkInvariants: true, allowDebug: false });
  const { state } = createGame(setup, ctx);
  const hashes: string[] = [];
  const summaries: Summary[] = [];
  await playRounds(state, ctx, {
    rounds: goldenRounds,
    onRound(current) {
      hashes.push(hashState(current));
      const round = hashes.length;
      if (round % summaryInterval !== 0) return;
      const cities = Object.values(current.cities);
      const units = Object.values(current.units);
      summaries.push({
        round,
        civs: setup.players.map((_, id) => {
          const owned = cities.filter(({ owner }) => owner === id);
          return {
            cities: owned.length,
            population: owned.reduce((total, city) => total + city.population, 0),
            techs: current.tech.civs[id]?.known.length ?? 0,
            policies: current.culture.civs[id]?.policies.length ?? 0,
            units: units.filter(({ owner }) => owner === id).length,
          };
        }),
      });
    },
  });
  if (hashes.length !== goldenRounds)
    throw new Error(
      `ERROR golden ${goldenName(options)}: completed ${hashes.length}/${goldenRounds} rounds`,
    );
  return {
    setup,
    rulesetHash: rules.hash,
    schemaVersion: state.meta.schemaVersion,
    hashes,
    summaries,
  };
}

type Golden = Awaited<ReturnType<typeof generateGolden>>;

export function goldenDifference(name: string, expected: Golden, actual: Golden) {
  const index = Array.from(
    { length: Math.max(expected.hashes.length, actual.hashes.length) },
    (_, i) => i,
  ).find((i) => expected.hashes[i] !== actual.hashes[i]);
  if (index === undefined)
    return canonicalJson(expected) === canonicalJson(actual)
      ? ''
      : `ERROR golden ${name}: hashes match but metadata or summaries differ`;
  const preceding = Math.floor(index / summaryInterval) * summaryInterval;
  const lines = [`ERROR golden ${name}: first divergence at round ${index + 1}`];
  for (const round of [preceding, preceding + summaryInterval]) {
    const before = expected.summaries.find((entry) => entry.round === round);
    const after = actual.summaries.find((entry) => entry.round === round);
    if (!before && !after) {
      lines.push(`  round ${round}: no summary`);
      continue;
    }
    for (let civ = 0; civ < Math.max(before?.civs.length ?? 0, after?.civs.length ?? 0); civ++)
      lines.push(
        `  round ${round} civ ${civ}: expected ${JSON.stringify(before?.civs[civ]) ?? 'missing'}; actual ${JSON.stringify(after?.civs[civ]) ?? 'missing'}`,
      );
  }
  return lines.slice(0, 20).join('\n');
}

export function readGolden(name: string): Golden {
  return JSON.parse(readFileSync(goldenFile(name), 'utf8')) as Golden;
}

export function goldenDiff(name: string, expected: Golden, actual: Golden) {
  const { hashes: oldHashes, summaries: oldSummaries, ...oldMetadata } = expected;
  const { hashes: newHashes, summaries: newSummaries, ...newMetadata } = actual;
  const lines = [];
  if (canonicalJson(oldMetadata) !== canonicalJson(newMetadata))
    lines.push('  setup, ruleset hash or schema version changed');
  const before = new Map(oldSummaries.map(({ round, civs }) => [round, civs]));
  const after = new Map(newSummaries.map(({ round, civs }) => [round, civs]));
  const lastRound = Math.max(oldHashes.length, newHashes.length, ...before.keys(), ...after.keys());
  for (let round = 1; round <= lastRound; round++) {
    const oldHash = oldHashes[round - 1];
    const newHash = newHashes[round - 1];
    if (oldHash !== newHash)
      lines.push(`  round ${round} hash: ${oldHash ?? 'missing'} -> ${newHash ?? 'missing'}`);
    const oldCivs = before.get(round) ?? [];
    const newCivs = after.get(round) ?? [];
    for (let civ = 0; civ < Math.max(oldCivs.length, newCivs.length); civ++) {
      const oldCounts = oldCivs[civ] ? canonicalJson(oldCivs[civ]) : 'missing';
      const newCounts = newCivs[civ] ? canonicalJson(newCivs[civ]) : 'missing';
      if (oldCounts !== newCounts)
        lines.push(`  round ${round} civ ${civ} summary: ${oldCounts} -> ${newCounts}`);
    }
  }
  return lines.length ? [name + ':', ...lines].join('\n') : `${name}: unchanged`;
}

async function main(args: string[]) {
  const update = args[0] === '--update';
  const selection = update ? args.slice(1) : args;
  if (selection.length === 2 && selection[0] === '--only' && selection[1] === 'ruleset') {
    let raw: Record<string, unknown> = {};
    loadRuleset((files) => (raw = files));
    const snapshot = rulesetSnapshot(raw);
    writeFileSync(rulesetSnapshotFile, JSON.stringify(snapshot, null, 2) + '\n');
    console.log(`Ruleset snapshot updated: ${Object.keys(snapshot.files).length} files.`);
    return;
  }
  const diff = args.length === 1 && args[0] === '--diff';
  if (!(args.length === 1 && (update || diff)))
    throw new Error('Usage: npm run golden:update [-- --only ruleset] | npm run golden:diff');
  const candidates = await Promise.all(
    goldenCases.map(
      async (options) => [goldenName(options), await generateGolden(options)] as const,
    ),
  );
  for (const [name, candidate] of candidates) {
    const file = goldenFile(name);
    if (diff) {
      console.log(
        existsSync(file)
          ? goldenDiff(name, readGolden(name), candidate)
          : `${name}: new baseline (${candidate.hashes.length} rounds)`,
      );
    } else {
      writeFileSync(file, JSON.stringify(candidate, null, 2) + '\n');
      console.log(`${name}: wrote ${candidate.hashes.length} rounds`);
    }
  }
}

if (import.meta.main) {
  try {
    await main(process.argv.slice(2));
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
