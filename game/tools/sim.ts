import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { validateMapSetup } from '#rules/setup.ts';
import { agendaShares } from './sim/agenda-watch.ts';
import { runBatch } from './sim/batch.ts';
import type { GameResult } from './sim/batch.ts';
import { cohortWatches } from './sim/cohort.ts';
import { evaluateDifficulty, evaluateNightly, gateDefaults } from './sim/gates.ts';
import { InvalidOption, parseOptions } from './sim/options.ts';
import type { Options } from './sim/options.ts';
import { applyOverrides, constantOverrides } from './sim/overrides.ts';
import { simulationSetup } from './sim/setup.ts';
import { evaluateSmoke } from './sim/smoke.ts';
import type { GateRow } from './sim/smoke.ts';
import { quartiles } from './sim/statistics.ts';
import {
  beliefPickRates,
  militaristicQuestRate,
  policyCohortWatches,
  princeVictoryTypes,
  summarizeGames,
  timingSummary,
} from './sim/summary.ts';
import { loadRuleset } from './validate-data.ts';

type Report = {
  meta: {
    buildId: string;
    rulesetVersion: string;
    rulesetHash: string;
    options: Options;
    overrides: unknown[];
  };
  games: GameResult['game'][];
  gates?: GateRow[];
  timing: { runs: unknown[]; games: GameResult['timing'][]; gates?: GateRow[] };
};
const readReport = async (path: string) => JSON.parse(await readFile(path, 'utf8')) as Report;
const quote = (arg: string) =>
  /^[\w./:=,-]+$/.test(arg) ? arg : "'" + arg.replaceAll("'", "'\\''") + "'";
const reproduction = (args: string[], g: number, seed: string) => {
  const omitted = ['--only', '--seed', '--shard', '--workers', '--json', '--report', '--baseline'];
  const rest = args.filter(
    (arg, i) => !omitted.includes(arg.split('=')[0]!) && !omitted.includes(args[i - 1]!),
  );
  return ['npm run sim -- --only', g, '--seed', quote(seed), ...rest.map(quote)].join(' ');
};

function reportArgs({ options }: Report['meta'], patch: string | undefined) {
  return [
    ...Object.entries({
      size: options.size,
      type: options.type,
      civs: options.civs,
      difficulty: options.difficulty,
      'max-turns': options.maxTurns,
      gate: options.gate,
      focus: options.focus,
      'check-invariants': options.checkInvariants,
      'save-every': options.saveEvery,
      flags: Object.entries(options.flags ?? {})
        .map(([key, value]) => `${key}=${value}`)
        .join(','),
    }).flatMap(([key, value]) => (value ? [`--${key}`, String(value)] : [])),
    ...(patch ? ['--patch', patch] : []),
  ];
}

function markdown(
  data: Report,
  reproArgs: string[],
  rules: ReturnType<typeof loadRuleset>,
  baseline?: Report,
) {
  const games = data.games;
  const summary = summarizeGames(games, rules);
  const before = baseline
    ? quartiles(
        baseline.games.filter(({ outcome }) => outcome === 'victory').map(({ turn }) => turn),
      ).median
    : null;
  const median = summary.victories.all.median;
  const delta = before === null || median === null ? null : median - before;
  const warnTurns = rules.constants.BALANCE!.DELTA_WARN_TURNS!;
  const section = (title: string, value: unknown) => [
    '',
    '## ' + title,
    '',
    '```json',
    JSON.stringify(value, null, 2),
    '```',
  ];
  const errors = games.filter(({ error }) => error);
  return (
    [
      '# Simulation results',
      '',
      `Ruleset: ${data.meta.rulesetVersion} (${data.meta.rulesetHash}); overrides: ${JSON.stringify(data.meta.overrides)}`,
      `Games: ${games.length}, victories: ${summary.victories.all.count}, timeouts: ${games.filter(({ outcome }) => outcome === 'timeout').length}, errors: ${errors.length}`,
      ...section('Gates', [...(data.gates ?? []), ...(data.timing.gates ?? [])]),
      ...section('Victories', summary.victories),
      ...section('Prince victory types (victory-flow.md)', princeVictoryTypes(games)),
      ...section('Cohort watches', cohortWatches(games, rules.constants.REL!.RELIGIONS_BASE!)),
      ...section(
        'Culture policy cohorts (observed completions)',
        policyCohortWatches(games, rules),
      ),
      ...section('Pacing', summary.pacing),
      ...section('Build probes', summary.probes),
      ...section('Empire curves', summary.empire),
      ...section('Solvency', summary.solvency),
      ...section('AI behavior', summary.behavior),
      ...section('Non-neutral agenda share', agendaShares(games.filter(({ error }) => !error))),
      ...section('Cadence', summary.cadence),
      ...section('Timing (ms)', timingSummary(data.timing.games.flatMap(({ plans }) => plans))),
      '',
      '## Errors',
      ...errors.map(
        ({ error }) =>
          `\n- Game ${error!.g}, turn ${error!.turn}, civ ${error!.civ}: ${error!.message}\n  ${reproduction(reproArgs, error!.g, data.meta.options.seed)}`,
      ),
      ...section('Seat fairness (informational)', summary.seats),
      ...section(
        'Quest issuance across games (city-states.md)',
        militaristicQuestRate(games, rules),
      ),
      ...section(
        'Belief picks across games (religion.md)',
        beliefPickRates(
          games,
          rules.constants.REL?.BELIEF_PICK_RATE_MIN_PCT,
          rules.constants.REL?.BELIEF_PICK_RATE_MAX_PCT,
        ),
      ),
      ...[...new Set(games.flatMap(({ collectors }) => collectors?.map(({ doc }) => doc) ?? []))]
        .sort()
        .flatMap((doc) =>
          section(
            doc,
            games.flatMap(({ g, collectors }) =>
              (collectors ?? [])
                .filter((collector) => collector.doc === doc)
                .flatMap(({ rows }) =>
                  rows.map(({ warning, ...row }) => ({
                    game: g,
                    ...row,
                    status:
                      row.value === null
                        ? 'N/A'
                        : warning
                          ? 'WARN'
                          : row.band === 'informational'
                            ? 'INFO'
                            : 'OK',
                  })),
                ),
            ),
          ),
        ),
      ...(baseline
        ? [
            '',
            '## Baseline delta',
            delta === null
              ? 'Victory median: N/A'
              : `${Math.abs(delta) > warnTurns ? 'WARN: ' : ''}Victory median delta: ${delta} turns`,
          ]
        : []),
    ].join('\n') + '\n'
  );
}

async function output(path: string, contents: string) {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, contents);
}

function mergeReports(reports: Report[]): Report {
  const first = reports[0]!;
  if (reports.some(({ meta }) => JSON.stringify(meta) !== JSON.stringify(first.meta)))
    throw new Error('Shard metadata does not match');
  const games = reports.flatMap(({ games }) => games).sort((a, b) => a.g - b.g);
  if (games.some(({ sieges }) => !Array.isArray(sieges)))
    throw new Error('Shard game records lack WP-126 metrics; rerun the shards');
  if (new Set(games.map(({ g }) => g)).size !== games.length)
    throw new Error('Duplicate game index in shards');
  return {
    meta: first.meta,
    games,
    timing: {
      runs: reports.flatMap(({ timing }) => timing.runs),
      games: reports.flatMap(({ timing }) => timing.games).sort((a, b) => a.g - b.g),
    },
  };
}

export async function main(args: string[]) {
  let opts: ReturnType<typeof parseOptions>;
  let overrides: unknown[];
  let rules: ReturnType<typeof loadRuleset>;
  let maxTurns: number;
  try {
    opts = parseOptions(args);
    overrides = [
      ...(opts.patch ? [JSON.parse(await readFile(opts.patch, 'utf8')) as unknown] : []),
      ...(opts.set?.length ? [constantOverrides(opts.set)] : []),
    ];
    rules = loadRuleset((raw) => {
      overrides.forEach((patch, index) => {
        try {
          applyOverrides(raw, patch);
        } catch (error) {
          if (opts.set?.length && index === overrides.length - 1) throw new InvalidOption('--set');
          throw error;
        }
      });
    });
    maxTurns = opts.game.maxTurns ?? rules.constants.TEST!.SIM_MAX_TURNS_DEFAULT!;
    if (!opts.merge.length && (!Number.isSafeInteger(maxTurns) || maxTurns < 1))
      throw new InvalidOption('--max-turns');
  } catch (error) {
    console.error('ERROR sim: ' + (error instanceof Error ? error.message : String(error)));
    return 2;
  }
  const { game, workers, shard, only, json, report, baseline, merge } = opts;
  const options: Options = {
    ...game,
    maxTurns,
  };
  const started = performance.now();
  const base = baseline ? await readReport(baseline) : undefined;
  let data: Report;
  if (merge.length) {
    data = mergeReports(await Promise.all(merge.map(readReport)));
    rules = loadRuleset((raw) =>
      data.meta.overrides.forEach((patch) => applyOverrides(raw, patch)),
    );
  } else {
    const selected = (
      only === undefined ? Array.from({ length: options.games }, (_, g) => g) : [only]
    ).filter((g) => !shard || g % shard[1]! === shard[0]! - 1);
    const matrix = options.gate === 'nightly' || options.gate === 'calibration';
    const fixedLayout = !matrix || (options.size !== undefined && options.civs !== undefined);
    const indices: number[] = [];
    for (const g of selected) {
      let setup: ReturnType<typeof simulationSetup>;
      try {
        setup = simulationSetup(rules, options, g);
      } catch {
        indices.push(g);
        continue;
      }
      const valid = validateMapSetup(setup, rules);
      if (valid.ok) indices.push(g);
      else if (fixedLayout) {
        console.error(
          `ERROR sim: invalid setup for game ${g}: ${valid.reason} (${valid.params.field})`,
        );
        return 2;
      } else console.error(`Skipping sim game ${g}: ${valid.reason} (${valid.params.field})`);
    }
    const buildId = execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: new URL('../', import.meta.url),
      encoding: 'utf8',
    }).trim();
    const artifacts = 'artifacts';
    const results = await runBatch(
      {
        options,
        overrides,
        buildId,
        artifacts,
        indices,
      },
      workers,
    );
    data = {
      meta: { buildId, rulesetVersion: rules.version, rulesetHash: rules.hash, options, overrides },
      games: results.map(({ game }) => game),
      timing: { runs: [], games: results.map(({ timing }) => timing) },
    };
  }
  data.timing.runs.push({
    workers,
    shard,
    merge,
    json,
    report,
    baseline,
    elapsedMs: performance.now() - started,
  });
  let reproPatch: string | undefined;
  if (merge.length && data.meta.overrides.length) {
    const combined = Object.create(null) as Record<string, Record<string, unknown>>;
    for (const patch of data.meta.overrides)
      for (const [file, edits] of Object.entries(patch as typeof combined))
        if (file === 'constants') {
          const constants = (combined.constants ??= {});
          for (const [prefix, names] of Object.entries(edits))
            constants[prefix] = { ...(constants[prefix] as object), ...(names as object) };
        } else combined[file] = edits;
    const patch = JSON.stringify(combined, null, 2) + '\n';
    const hash = createHash('sha256').update(patch).digest('hex');
    reproPatch = `artifacts/sim-repro-patch-${hash}.json`;
    await output(reproPatch, patch);
  }
  const reproArgs = merge.length ? reportArgs(data.meta, reproPatch) : args;
  const gate = data.meta.options.gate;
  if (gate && gate !== 'landing') {
    const constants = { ...gateDefaults, ...rules.constants.TEST };
    const expected = (
      !merge.length && only !== undefined
        ? [only]
        : Array.from({ length: data.meta.options.games }, (_, g) => g)
    ).filter((g) => merge.length || !shard || g % shard[1]! === shard[0]! - 1);
    if (gate === 'smoke') {
      if (!shard || merge.length)
        data.gates = evaluateSmoke(data.games, data.timing.games, expected);
    } else if (gate === 'difficulty')
      data.gates = evaluateDifficulty(
        data.games,
        expected,
        constants.GATE_EMPEROR_MEDIAN_MIN,
        constants.GATE_CHIEFTAIN_MEDIAN_MAX,
      );
    else if (!shard || merge.length) {
      data.gates = evaluateNightly(
        data.games,
        expected,
        {
          minSample: constants.GATE_MIN_SAMPLE,
          twoMajorActive: Boolean(constants.GATE_TWO_MAJOR_ACTIVE),
          landOutActive: Boolean(constants.GATE_LAND_OUT_ACTIVE),
        },
        data.timing.games,
      );
    }
  }
  for (const { error } of data.games)
    if (error) {
      const command = reproduction(reproArgs, error.g, data.meta.options.seed);
      console.error(`ERROR sim: game ${error.g}: ${error.message}\n${command}`);
    }
  const rows = data.gates;
  if (rows) {
    const isTiming = ({ gate, metric }: GateRow) => gate === 'N22' || metric.endsWith('(ms)');
    data.gates = rows.filter((row) => !isTiming(row));
    data.timing.gates = rows.filter(isTiming);
  }
  await output(json, JSON.stringify(data, null, 2) + '\n');
  if (report) await output(report, markdown(data, reproArgs, rules, base));
  if (rows) {
    for (const { gate, metric, status, value, failBand, games } of rows) {
      const message = `${gate} ${status}: ${metric} = ${value ?? 'N/A'} (fail band ${failBand})`;
      if (status === 'FAIL') {
        console.error(`ERROR ${message}`);
        for (const g of games ?? [])
          console.error(reproduction(reproArgs, g, data.meta.options.seed));
      } else console.log(message);
    }
    return Number(
      rows.some((row) => row.status === 'FAIL' && (gate !== 'calibration' || row.gate === 'N01')),
    );
  }
  if (gate === 'landing') {
    console.error('ERROR sim: the landing gate is not available at this milestone (WP-163)');
    return 1;
  }
  if (shard && (gate === 'nightly' || gate === 'calibration' || gate === 'smoke')) return 0;
  return Number(data.games.some(({ outcome }) => outcome === 'error'));
}

if (import.meta.main) {
  try {
    process.exitCode = await main(process.argv.slice(2));
  } catch (error) {
    console.error('ERROR sim: ' + (error instanceof Error ? error.message : String(error)));
    process.exitCode = 1;
  }
}
