import { parseArgs } from 'node:util';
import { int, rngFor } from '#core/rng.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { GameSetup } from '#rules/api.ts';
import { generateMap, mapDistance, mapSize, mapType, startSiteScore } from '#rules/setup.ts';
import { simulationSetup } from './sim/setup.ts';
import { loadRuleset } from './validate-data.ts';

type Size = 'small' | 'medium' | 'large';
type Config = { size: Size; type: 'continents' | 'pangaea'; civs: 2 | 3 | 4; split: boolean };
export const configurations: Config[] = (['small', 'medium', 'large'] as const).flatMap((size) => {
  const counts = ([2, 3, 4] as const).filter(
    (n) => !(size === 'small' && n === 4) && !(size === 'large' && n === 2),
  );
  return (['continents', 'pangaea'] as const).flatMap((type) =>
    counts.flatMap((civs) => {
      const config = { size, type, civs, split: false };
      return type === 'continents' && civs === 4 ? [config, { ...config, split: true }] : [config];
    }),
  );
});

const mean = (values: readonly number[]) =>
  values.reduce((sum, value) => sum + value, 0) / values.length;
const p99 = (values: number[]) =>
  values.sort((a, b) => a - b)[Math.ceil((99 * values.length) / 100) - 1]!;
const shares = [
  ['ter.grassland', 410, 20],
  ['ter.plains', 330, 20],
  ['ter.desert', 100, 15],
  ['ter.tundra', 120, 15],
  ['ter.snow', 40, 10],
  ['hills', 180, 15],
  ['mountain', 80, 10],
] as const;

export function sampleMap(rules: Ruleset, config: Config, index: number) {
  const seed = `mapcheck-${index}`;
  const setup = simulationSetup(rules, { seed, ...config }, 0);
  setup.seed = seed;
  setup.flags.continentsTwoPlusTwo = config.split;
  setup.cityStateCount = mapSize(rules, setup.mapSize)!.cityStatesDefault[config.civs]!;
  const pool = [
    ...(rules.order.civ ??
      new Set(Object.values(rules.aiProfiles?.leaders ?? {}).map(({ civ }) => civ))),
  ];
  const rng = rngFor(seed, 'setup', 'civs');
  setup.players = setup.players.map(() => ({
    civType: pool.splice(
      int(rng, 0, pool.length - 1),
      1,
    )[0]! as GameSetup['players'][number]['civType'],
    human: false,
  }));
  const started = performance.now();
  const { map, log, naturalWonders } = generateMap(
    setup,
    setup.players.map(({ civType }, civ) => ({ civ, civType })),
    rules,
  );
  const ms = performance.now() - started;
  const land = map.tiles.filter(({ landmass }) => landmass > 0);
  const terrain = [
    ...shares.map(([key]) =>
      Math.trunc(
        (1000 * land.filter((tile) => tile.terrain === key || tile.relief === key).length) /
          land.length,
      ),
    ),
    Math.trunc((1000 * land.length) / map.tiles.length),
  ];
  const unfair = Object.values(naturalWonders).filter((tiles) => {
    const first = Math.min(...tiles);
    const closest = map.starts.map((start) => mapDistance(map, start, first)).sort((a, b) => a - b);
    return closest[1]! - closest[0]! > rules.constants.MAP!.NW_FAIR_GAP!;
  }).length;
  return {
    seed,
    log,
    terrain,
    unfair,
    ms,
    scores: map.starts.map((tile) => startSiteScore(map, rules, tile)),
    biases: setup.players.flatMap(({ civType }, civ) => {
      const score = log.biasScores?.[civ];
      return score == null ? [] : [{ civType, score }];
    }),
  };
}

export function summarizeMaps(
  rules: Ruleset,
  config: Config,
  samples: ReturnType<typeof sampleMap>[],
) {
  const n = samples.length;
  const limits = rules.constants.MAP!;
  const attempts = samples.map(({ log }) => log.placementAttempts);
  const meanAttempts = mean(attempts);
  const p99Attempts = p99(attempts);
  const p99Ms = config.size === 'large' ? p99(samples.map(({ ms }) => ms)) : null;
  const passed = samples.filter(({ log }) => !log.fallback).length;
  const relaxed = samples.filter(({ log }) => log.nwSpacingRelaxed > 0).length;
  const slot0 = mean(samples.map(({ scores }) => scores[0]!));
  const rest = mean(samples.flatMap(({ scores }) => scores.slice(1)));
  const terrain = [
    ...shares,
    ['land', mapType(rules, `maptype.${config.type}`)!.landShare, 10] as const,
  ].map(([name, target, tolerance], i) => ({
    name,
    target,
    tolerance,
    value: mean(samples.map((sample) => sample.terrain[i]!)),
  }));
  const unfair = samples.reduce((sum, sample) => sum + sample.unfair, 0);
  const failures: { check: string; seeds: string[] }[] = [];
  function check(
    pass: boolean,
    name: string,
    implicated: (sample: (typeof samples)[number]) => boolean,
  ) {
    if (!pass)
      failures.push({
        check: name,
        seeds: samples
          .filter(implicated)
          .slice(0, 10)
          .map(({ seed }) => seed),
      });
  }
  check(100 * passed >= limits.MAPCHECK_PASS_PCT! * n, 'fallback', ({ log }) => log.fallback);
  check(
    meanAttempts < limits.MAPCHECK_MEAN_ATTEMPTS!,
    'mean attempts',
    ({ log }) => log.placementAttempts >= limits.MAPCHECK_MEAN_ATTEMPTS!,
  );
  check(
    p99Attempts <= limits.MAPCHECK_P99_ATTEMPTS!,
    'p99 attempts',
    ({ log }) => log.placementAttempts > limits.MAPCHECK_P99_ATTEMPTS!,
  );
  check(
    p99Ms === null || p99Ms <= limits.MAPGEN_P99_MS!,
    'p99 time',
    ({ ms }) => ms > limits.MAPGEN_P99_MS!,
  );
  check(
    100 * Math.abs(slot0 - rest) <= limits.MAPCHECK_SLOT0_PCT! * rest,
    'slot 0',
    ({ scores }) => Math.sign(slot0 - rest) * (scores[0]! - mean(scores.slice(1))) > 0,
  );
  for (const [{ value, target, tolerance, name }, i] of terrain.map((row, i) => [row, i] as const))
    check(
      Math.abs(value - target) <= tolerance,
      name,
      (sample) => Math.sign(value - target) * (sample.terrain[i]! - target) > tolerance,
    );
  check(
    100 * unfair <= limits.MAPCHECK_UNFAIR_NW_PER_100! * n,
    'unfair wonders',
    (sample) => sample.unfair > 0,
  );
  check(
    100 * relaxed <= (100 - limits.MAPCHECK_PASS_PCT!) * n,
    'relaxed wonder spacing',
    ({ log }) => log.nwSpacingRelaxed > 0,
  );
  const resources = [...new Set(samples.flatMap(({ log }) => Object.keys(log.shortfalls)))].sort();
  const biased = new Map<string, { maps: number; positive: number }>();
  for (const { biases } of samples)
    for (const { civType, score } of biases) {
      const totals = biased.get(civType) ?? { maps: 0, positive: 0 };
      totals.maps++;
      totals.positive += Number(score > 0);
      biased.set(civType, totals);
    }
  return {
    samples: n,
    passed,
    passPct: (100 * passed) / n,
    meanAttempts,
    p99Attempts,
    p99Ms,
    slot0,
    rest,
    terrain: Object.fromEntries(terrain.map(({ name, value }) => [name, value])),
    unfairPer100: (100 * unfair) / n,
    relaxed,
    meanLandMaps: mean(samples.map(({ log }) => log.landMaps)),
    startBias: Object.fromEntries(
      [...biased.keys()].sort().map((civ) => {
        const { maps, positive } = biased.get(civ)!;
        return [civ, { maps, positive, pct: (100 * positive) / maps }];
      }),
    ),
    shortfalls: Object.fromEntries(
      resources.map((resource) => [
        resource,
        mean(samples.map(({ log }) => log.shortfalls[resource] ?? 0)),
      ]),
    ),
    failures,
  };
}

export function main(args: string[]) {
  const { values } = parseArgs({ args, options: { seeds: { type: 'string', default: '100' } } });
  const n = Number(values.seeds);
  if (!/^\d+$/.test(values.seeds) || !Number.isSafeInteger(n) || n < 1)
    throw new Error('--seeds must be a positive integer');
  const rules = loadRuleset();
  let failed = false;
  for (const config of configurations) {
    const name = `${config.size}/${config.type}/${config.split ? '2+2' : config.type === 'continents' ? config.civs + '+0' : config.civs}`;
    const { failures, ...row } = summarizeMaps(
      rules,
      config,
      Array.from({ length: n }, (_, i) => sampleMap(rules, config, i)),
    );
    console.log(name + ' ' + JSON.stringify(row));
    for (const { check, seeds } of failures)
      console.error(`ERROR mapcheck ${name}: ${check} seeds ${seeds.join(' ')}`);
    failed ||= failures.length > 0;
  }
  return Number(failed);
}

if (import.meta.main) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (error) {
    console.error('ERROR mapcheck: ' + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 2;
  }
}
