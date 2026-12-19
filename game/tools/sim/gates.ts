import type { GameResult } from './batch.ts';
import { median, pct } from './measure.ts';
import type { GateRow } from './smoke.ts';
import { percentile, survival } from './statistics.ts';
import { summarizeGames } from './summary.ts';

type Game = GameResult['game'];
type Band = readonly [number, number];
type NightlyTiming = Pick<GameResult['timing'], 'g' | 'plans'> &
  Partial<Record<'cityState' | 'minor' | 'round' | 'phase', number[]>>;
export const gateDefaults = {
  GATE_MIN_SAMPLE: 20,
  GATE_TWO_MAJOR_ACTIVE: 0,
  GATE_LAND_OUT_ACTIVE: 0,
  GATE_EMPEROR_MEDIAN_MIN: 140,
  GATE_CHIEFTAIN_MEDIAN_MAX: 230,
};
const atLeast = (value: number): Band => [value, Infinity];
const atMost = (value: number): Band => [-Infinity, value];
const inBand = (value: number, [lo, hi]: Band) => lo <= value && value <= hi;
const format = ([lo, hi]: Band) =>
  `${Number.isFinite(lo) ? lo : '-∞'}-${Number.isFinite(hi) ? hi : '∞'}`;
const victories = ['science', 'culture', 'domination'] as const;
const erasWithProbes = ['ancient', 'classical', 'medieval', 'renaissance', 'industrial', 'modern'];
const lastTurn = (game: Game) => game.turn - Number(game.outcome === 'timeout');

export function gateRow(
  gate: string,
  metric: string,
  value: number | null,
  target: Band,
  fail = target,
  warnOnly = false,
  population?: number,
): GateRow {
  return {
    gate,
    metric,
    value,
    ...(population !== undefined ? { population } : {}),
    targetBand: format(target),
    failBand: warnOnly && fail === target ? 'WARN only' : format(fail),
    status:
      value === null
        ? 'WARN'
        : inBand(value, target)
          ? 'PASS'
          : warnOnly || inBand(value, fail)
            ? 'WARN'
            : 'FAIL',
  };
}

export function cleanVictories(games: readonly Game[], expected: readonly number[]) {
  const failures = expected.filter((g) => {
    const game = games.find((entry) => entry.g === g);
    return !game || game.error || game.outcome !== 'victory' || game.turn > 350;
  });
  return {
    ...gateRow(
      'N01',
      'Games without a clean victory by T350',
      failures.length,
      [0, 0],
      [0, 0],
      false,
      expected.length,
    ),
    games: failures,
  };
}
const probeBands = [
  ['P1', [3, 6], [2, 7]],
  ['P2', [6, 9], [5, 10]],
  ['P3a', [6, 8], [5, 9]],
  ['P3b', [9, 12], [8, 13]],
  ['P4', [15, 22], [13, 24]],
] as const;

function pace(
  games: Game[],
  summary: ReturnType<typeof summarizeGames>,
  min: number,
  twoMajor: boolean,
  active: boolean,
) {
  const wins = games.filter(({ outcome }) => outcome === 'victory');
  const rows: GateRow[] = [];
  const add = (
    gate: string,
    metric: string,
    value: number | null,
    n: number,
    target: Band,
    fail = target,
  ) =>
    rows.push(
      gateRow(
        gate + (twoMajor ? '/2M' : ''),
        metric,
        n < min ? null : value,
        target,
        fail,
        twoMajor && !active,
        n,
      ),
    );
  add('N02', 'Median victory turn', summary.victories.all.median, wins.length, [160, 185]);
  for (const type of victories) {
    const stats = summary.victories.type[type];
    add('N03', type, stats?.median ?? null, stats?.count ?? 0, [160, 185]);
    add(
      'N07',
      `${type} win share (%)`,
      pct(stats?.count ?? 0, games.length),
      games.length,
      [20, 45],
      [10, 60],
    );
  }
  const share = (predicate: (game: Game) => boolean) =>
    pct(wins.filter(predicate).length, games.length);
  for (const [gate, metric, predicate, target, fail] of [
    [
      'N04',
      'Won T150–200 (%)',
      (g: Game) => g.turn >= 150 && g.turn <= 200,
      atLeast(80),
      atLeast(70),
    ],
    ['N05', 'Won before T150 (%)', (g: Game) => g.turn < 150, atMost(5), atMost(10)],
    ['N06', 'Won after T200 (%)', (g: Game) => g.turn > 200, atMost(10), atMost(20)],
  ] as const)
    add(gate, metric, share(predicate), games.length, target, fail);
  add(
    'N08',
    'Winning focus equals victory (%)',
    pct(wins.filter(({ type, victoryFocus }) => type === victoryFocus).length, wins.length),
    wins.length,
    atLeast(80),
    atLeast(65),
  );
  const eras = summary.pacing.eras.map((cohorts) => cohorts.science);
  add(
    'N09',
    'Science tree completion',
    eras[5]?.median ?? null,
    eras[5]?.curve[0]?.atRisk ?? 0,
    [150, 175],
  );
  const science = wins.filter(
    ({ type, victoryFocus }) => type === 'science' && victoryFocus === type,
  );
  add(
    'N10',
    'Science-focused science victory',
    median(science.map(({ turn }) => turn)),
    science.length,
    [165, 185],
  );
  const policy = summary.pacing.policy20.culture;
  add(
    'N11',
    'Culture-focused 20th policy',
    policy?.median ?? null,
    policy?.curve[0]?.atRisk ?? 0,
    [150, 170],
    [145, 175],
  );
  for (const [i, era] of eras.entries()) {
    const previous = i === 0 ? 0 : eras[i - 1]?.median;
    const length = era?.median != null && previous != null ? era.median - previous : null;
    const count = era?.curve[0]?.atRisk ?? 0;
    add(
      'N12',
      `Era ${i + 1} length`,
      length,
      i === 0 ? count : Math.min(count, eras[i - 1]?.curve[0]?.atRisk ?? 0),
      i === 0 ? [40, 45] : [22, 30],
      i === 0 ? [38, 47] : [20, 32],
    );
  }
  const seats = games.flatMap(({ majors }) => majors);
  for (const [id, target, fail] of probeBands) {
    const keys =
      id === 'P4' || id === 'P2'
        ? erasWithProbes.slice(Number(id === 'P2')).map((era) => `${id}/era.${era}`)
        : [id];
    for (const key of keys) {
      const count = seats.filter(({ probes }) =>
        probes.some(({ id, era }) => (era ? `${id}/${era}` : id) === key),
      ).length;
      add('N13', key, summary.probes[key]?.median ?? null, count, target, fail);
    }
  }
  return rows;
}

export function evaluateNightly(
  records: Game[],
  expected: readonly number[],
  options: { minSample: number; twoMajorActive: boolean; landOutActive: boolean },
  timings: readonly NightlyTiming[] = [],
) {
  const games = records.filter(({ outcome, majors }) => outcome !== 'error' && majors.length >= 3);
  const short = records.filter(({ outcome, majors }) => outcome !== 'error' && majors.length === 2);
  const summary = summarizeGames(games);
  const all = summarizeGames(records);
  const majors = games.flatMap(({ majors }) => majors);
  const allMajors = records
    .filter(({ outcome }) => outcome !== 'error')
    .flatMap(({ majors }) => majors);
  const rows = [
    cleanVictories(records, expected),
    ...pace(games, summary, options.minSample, false, true),
    ...pace(short, summarizeGames(short), options.minSample, true, options.twoMajorActive),
  ];
  const add = (
    gate: string,
    metric: string,
    value: number | null,
    n: number,
    target: Band,
    fail = target,
    warnOnly = false,
  ) =>
    rows.push(
      gateRow(gate, metric, n < options.minSample ? null : value, target, fail, warnOnly, n),
    );
  const { solvency, cadence, behavior } = summary;
  add(
    'N14',
    'Shortfall turns (%)',
    pct(solvency.shortfallTurns, solvency.majorTurns),
    majors.length,
    atMost(0.5),
    atMost(1),
  );
  add(
    'N14',
    'Debt disbands per major per game',
    majors.length ? solvency.debtDisbands / majors.length : null,
    majors.length,
    [0, 0],
    atMost(0.1),
  );
  for (const [gate, shares] of [
    ['N15', all.victories.civilizationShare],
    ['N16', all.victories.seatShare],
  ] as const) {
    for (const [id, { ratio, upper, lower }] of Object.entries(shares)) {
      const count = allMajors.filter(
        (seat) => (gate === 'N15' ? seat.civilization : String(seat.civ)) === id,
      ).length;
      const target = gate === 'N15' ? ([0.72, 1.32] as const) : atMost(1.25);
      const lo = gate === 'N15' && lower < 0.01 ? 0.5 : -Infinity;
      const hi = upper < 0.01 ? 1.5 : Infinity;
      add(gate, id, ratio, count, target, [lo, hi]);
    }
  }
  add(
    'N17',
    'Empty major turns (%)',
    pct(cadence.emptyTurns, cadence.sampledTurns),
    majors.length,
    atMost(15),
    atMost(25),
  );
  add(
    'N17',
    'Games without an empty streak >2 (%)',
    pct(
      games.filter(({ majors }) => majors.every(({ metrics }) => metrics.emptyStreak <= 2)).length,
      games.length,
    ),
    games.length,
    atLeast(90),
    atLeast(75),
  );
  const aliveAt60 = games.flatMap(({ watch }) =>
    watch.filter(({ turn }) => turn === 60).map(({ cities }) => cities),
  );
  add(
    'N18',
    'Majors alive at T60 with 3+ cities (%)',
    pct(aliveAt60.filter((cities) => cities >= 3).length, aliveAt60.length),
    aliveAt60.length,
    atLeast(90),
    atLeast(80),
  );
  add(
    'N19',
    'Games with capture before T100 (%)',
    pct(behavior.capturesBefore100, games.length),
    games.length,
    atLeast(50),
    atLeast(30),
  );
  for (const [key, label, target, fail] of [
    ['length', 'Median siege length', 8, 10],
    ['unitsLost', 'Median units lost per capture', 2, 3],
  ] as const) {
    const { median, count } = behavior.sieges[key];
    add('N20', label, median, count, atMost(target), atMost(fail));
  }
  const settlers = games.reduce((n, { gateMetrics }) => n + (gateMetrics?.settlersBuilt ?? 0), 0);
  add(
    'N21',
    'Idle settler events per Settler built (%)',
    pct(behavior.idleSettlers, settlers),
    majors.length,
    atMost(1),
    atMost(3),
  );
  const large = new Map(
    records
      .filter(({ setup }) => setup?.mapSize === 'mapsize.large')
      .map(({ g, majors }) => [g, majors.length]),
  );
  for (const [key, metric, pct, limit] of [
    ['plans', 'Major planning', 95, 150],
    ['plans', 'Major planning', 100, 400],
    ['cityState', 'City-state planning', 95, 15],
    ['minor', 'Barbarian and Free City planning', 95, 40],
    ['round', 'Round processing', 95, 60],
    ['phase', 'Whole AI phase', 95, 1000],
  ] as const) {
    const selected = timings.filter(
      ({ g }) => large.has(g) && (key !== 'phase' || large.get(g) === 4),
    );
    const values = selected.flatMap((timing) => timing[key] ?? []);
    add(
      'N22',
      `${metric} p${pct} (ms)`,
      percentile(values, pct),
      selected.filter((timing) => timing[key]?.length).length,
      atMost(limit),
    );
  }
  const snapshot = (turn: number) => majors.flatMap(({ samples }) => samples[turn] ?? []);
  const diagnostic = (metric: string, values: number[], target: Band) =>
    add('N23', metric, median(values), values.length, target, target, true);
  diagnostic(
    'T100 techs',
    snapshot(100).map(({ techs }) => techs),
    [19, 25],
  );
  diagnostic(
    'T100 cities',
    snapshot(100).map(({ cities }) => cities),
    [5, 8],
  );
  for (const [turn, band] of [
    [100, [7, 9]],
    [150, [11, 13]],
  ] as const)
    diagnostic(
      `T${turn} capital population`,
      games.flatMap(({ watch }) =>
        watch.filter((row) => row.turn === turn).flatMap(({ capital }) => capital ?? []),
      ),
      band,
    );
  diagnostic(
    'Non-culture policies at culture 20th',
    games.flatMap(({ gateMetrics }) => gateMetrics?.policiesAtCulture20 ?? []),
    [10, 15],
  );
  diagnostic(
    'Pantheon turn',
    games.flatMap(({ gateMetrics }) => gateMetrics?.pantheonTurns ?? []),
    atMost(25),
  );
  const landOut = survival(
    games.flatMap((game) =>
      game.majors.map(({ metrics, eliminatedTurn }) => ({
        event: metrics.landOut !== null,
        turn: metrics.landOut?.turn ?? eliminatedTurn ?? lastTurn(game),
      })),
    ),
  );
  add(
    'N24',
    'Land-out turn',
    landOut.median,
    majors.length,
    [70, 90],
    [60, 100],
    !options.landOutActive,
  );
  const continents = games.filter(({ gateMetrics }) => gateMetrics?.emptyMainlandB);
  const navigation = survival(
    continents.map((game) => ({
      event: game.firstNavigation !== null,
      turn: game.firstNavigation ?? lastTurn(game),
    })),
  );
  add('N25', 'First Navigation', navigation.median, continents.length, [90, 115], [90, 115], true);
  const t140 = continents.filter(({ mainlandBCity, turn }) => mainlandBCity !== null && turn > 140);
  add(
    'N25',
    'Mainland B city at T140 (%)',
    pct(t140.filter(({ mainlandBCity }) => mainlandBCity).length, t140.length),
    t140.length,
    atLeast(50),
    atLeast(50),
    true,
  );
  for (const turn of [100, 150]) {
    const samples = snapshot(turn).map(({ military }) => military);
    add(
      'N26',
      `T${turn} military median`,
      median(samples),
      samples.length,
      atMost(16),
      atMost(16),
      true,
    );
    add(
      'N26',
      `T${turn} military p90`,
      percentile(samples, 90),
      samples.length,
      atMost(25),
      atMost(25),
      true,
    );
  }
  return rows.sort((a, b) => a.gate.localeCompare(b.gate, 'en'));
}
export function evaluateDifficulty(
  games: Game[],
  expected: readonly number[],
  emperorMin: number,
  chieftainMax: number,
) {
  const rows = [cleanVictories(games, expected)];
  const measure = (difficulty: string, band: Band) => {
    const sample = games.filter(
      ({ setup, outcome }) => setup?.difficulty === difficulty && outcome === 'victory',
    );
    return gateRow(
      'TEST-550',
      difficulty + ' median victory turn',
      median(sample.map(({ turn }) => turn)),
      band,
      band,
      false,
      sample.length,
    );
  };
  return [
    ...rows,
    measure('diff.emperor', atLeast(emperorMin)),
    measure('diff.chieftain', atMost(chieftainMax)),
  ];
}
