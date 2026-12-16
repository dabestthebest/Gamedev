import type { GameResult } from './batch.ts';
import type { Ruleset } from '#data/ruleset.ts';
import { pct, row } from './measure.ts';
import { policyCohortPrefix } from './metrics/pol.ts';
import { clearCampMetric } from './metrics/cs.ts';
import { percentile, quartiles, survival, winShare } from './statistics.ts';

type Game = GameResult['game'];
function group<T>(items: T[], key: (item: T) => string) {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const label = key(item);
    const rows = groups.get(label);
    if (rows) rows.push(item);
    else groups.set(label, [item]);
  }
  return groups;
}
const summarize = (values: number[]) => ({ count: values.length, ...quartiles(values) });
const lastPlayedTurn = ({ turn, outcome }: Game) => turn - Number(outcome === 'timeout');
const grouped = <T>(items: T[], key: (item: T) => string, value: (item: T) => number) =>
  Object.fromEntries(
    [...group(items, key)]
      .sort(([a], [b]) => (a < b ? -1 : Number(a > b)))
      .map(([label, rows]) => [label, summarize(rows.map(value))]),
  );
const layout = ({ setup }: Game) =>
  setup
    ? [
        setup.mapSize,
        setup.mapType,
        setup.players.length,
        setup.flags.continentsTwoPlusTwo ? '2+2' : 'default',
      ].join('/')
    : '';

export function policyCohortWatches(
  games: readonly Pick<Game, 'outcome' | 'collectors'>[],
  rules: Ruleset,
) {
  const policyRows = games.flatMap(({ outcome, collectors }) =>
    outcome === 'error' ? [] : (collectors?.find(({ id }) => id === 'pol')?.rows ?? []),
  );
  const cohortSummary = (cohort: Parameters<typeof policyCohortPrefix>[0]) =>
    summarize(
      policyRows.flatMap(({ metric, value }) =>
        value !== null && metric.startsWith(policyCohortPrefix(cohort)) ? [value] : [],
      ),
    );
  const tall = cohortSummary('tall');
  const wide = cohortSummary('wide');
  const free = cohortSummary('with free policies');
  const paid = cohortSummary('without free policies');
  const gap = (a: number | null, b: number | null) =>
    a === null || b === null ? null : Math.abs(a - b);
  return {
    tall,
    wide,
    withFreePolicies: free,
    withoutFreePolicies: paid,
    gaps: [
      row(
        'Tall versus wide median gap (turns)',
        gap(tall.median, wide.median),
        undefined,
        rules.constants.WATCH?.POLICY_TALL_WIDE_MAX_GAP_TURNS,
      ),
      row(
        'Free versus paid-only median gap (turns)',
        gap(free.median, paid.median),
        undefined,
        rules.constants.WATCH?.POLICY_FREE_MAX_GAP_TURNS,
      ),
    ],
  };
}

export function beliefPickRates(
  records: readonly Pick<Game, 'outcome' | 'collectors'>[],
  min?: number,
  max?: number,
) {
  const picks = new Map<string, { chosen: number; games: number }>();
  for (const { outcome, collectors } of records) {
    if (outcome === 'error') continue;
    for (const collector of collectors ?? []) {
      if (collector.id !== 'reg' && collector.id !== 'rel') continue;
      for (const { metric, value } of collector.rows) {
        if (!metric.startsWith('bel.') || !metric.endsWith(': chosen') || value === null) continue;
        const sample = picks.get(metric) ?? { chosen: 0, games: 0 };
        sample.chosen += value;
        sample.games++;
        picks.set(metric, sample);
      }
    }
  }
  return [...picks]
    .sort(([a], [b]) => (a < b ? -1 : Number(a > b)))
    .map(([metric, { chosen, games }]) => ({
      ...row(metric.replace(': chosen', ': games chosen (%)'), pct(chosen, games), min, max),
      games,
    }));
}

export function militaristicQuestRate(
  games: readonly Pick<Game, 'outcome' | 'collectors'>[],
  rules: Ruleset,
) {
  const results = games.flatMap(({ outcome, collectors }) => {
    if (outcome === 'error') return [];
    const value = collectors
      ?.find(({ id }) => id === 'cs')
      ?.rows.find(({ metric }) => metric === clearCampMetric)?.value;
    return value == null ? [] : [value];
  });
  return {
    ...row(
      'Clear Camp issued among games with a militaristic city-state (%)',
      pct(
        results.reduce((sum, value) => sum + value, 0),
        results.length,
      ),
      rules.constants.WATCH?.MILITARISTIC_CLEAR_CAMP_MIN_PCT,
    ),
    games: results.length,
  };
}

export function princeVictoryTypes(
  records: readonly (Pick<Game, 'outcome' | 'type' | 'turn'> & {
    setup: Pick<NonNullable<Game['setup']>, 'difficulty'> | null;
  })[],
) {
  const wins = records.filter(
    ({ setup, outcome }) => setup?.difficulty === 'diff.prince' && outcome === 'victory',
  );
  return (['science', 'culture', 'domination'] as const).map((type) => {
    const turns = wins.filter((game) => game.type === type).map(({ turn }) => turn);
    return { type, share: pct(turns.length, wins.length), ...summarize(turns) };
  });
}

export function summarizeGames(records: Game[], rules?: Ruleset) {
  const games = records.filter(({ outcome }) => outcome !== 'error');
  const wins = games.filter(({ outcome }) => outcome === 'victory');
  const majors = games.flatMap((game) => game.majors.map((seat) => ({ game, seat })));
  const winsBy = (key: (game: Game) => string) => grouped(wins, key, ({ turn }) => turn);
  const winnerCiv = ({ majors, winner }: Game) =>
    majors.find(({ civ }) => civ === winner)?.civilization ?? 'none';
  const band = rules?.constants.WATCH;
  const shares = (key: (seat: Game['majors'][number]) => string) =>
    Object.fromEntries(
      [...group(majors, ({ seat }) => key(seat))].map(([id, rows]) => [
        id,
        winShare(
          rows.filter(({ game, seat }) => game.winner === seat.civ).length,
          rows.map(({ game }) => game.majors.length),
        ),
      ]),
    );
  const milestones = (
    value: (
      seat: Game['majors'][number],
      game: Game,
    ) => { turn: number; focus: string | null } | null,
    sample = majors,
  ) => {
    const rows = sample.map(({ game, seat }) => {
      const event = value(seat, game);
      return {
        focus: event ? event.focus : (seat.focus.at(-1)?.focus ?? null),
        turn: event?.turn ?? seat.eliminatedTurn ?? lastPlayedTurn(game),
        event: event !== null,
      };
    });
    return Object.fromEntries(
      [...group(rows, ({ focus }) => focus ?? 'none')].map(([focus, sample]) => [
        focus,
        survival(sample),
      ]),
    );
  };
  const ownedCities = (count: 5 | 7) =>
    milestones(
      ({ civ, focus }, game) => {
        const turn = game.cityMilestones?.[civ]?.[count];
        return turn === undefined
          ? null
          : { turn, focus: focus.findLast(({ focusTurn }) => focusTurn <= turn)?.focus ?? null };
      },
      majors.filter(({ game }) => game.cityMilestones !== undefined),
    );
  const sieges = games.flatMap(({ sieges }) => sieges);
  const captures = sieges.flatMap(({ length, lost }) =>
    length === null ? [] : [{ length, lost }],
  );
  const probes = majors.flatMap(({ seat }) => seat.probes);
  const samples = majors.flatMap(({ seat }) =>
    Object.entries(seat.samples).map(([turn, row]) => [turn, row] as const),
  );
  return {
    victories: {
      all: summarize(wins.map(({ turn }) => turn)),
      type: winsBy(({ type }) => type ?? 'none'),
      civilization: winsBy(winnerCiv),
      civilizationByVictoryType: Object.entries(
        winsBy((game) => `${winnerCiv(game)}/${game.type ?? 'none'}`),
      ).map(([group, stats]) => ({
        ...row(
          group,
          stats.median,
          band?.CIV_VICTORY_MEDIAN_MIN_TURN,
          band?.CIV_VICTORY_MEDIAN_MAX_TURN,
        ),
        ...stats,
      })),
      seat: winsBy(({ winner }) => String(winner)),
      focus: winsBy(({ victoryFocus }) => victoryFocus ?? 'none'),
      layout: winsBy(layout),
      civilizationShare: shares(({ civilization }) => civilization),
      seatShare: shares(({ civ }) => String(civ)),
    },
    pacing: {
      eras: Array.from({ length: 6 }, (_, era) =>
        milestones(({ metrics }) => metrics.eras[era] ?? null),
      ),
      policy20: milestones(({ metrics }) => metrics.policy20),
      landOut: milestones(({ metrics }) => metrics.landOut),
      fiveCities: ownedCities(5),
      sevenCities: ownedCities(7),
      navigation: survival(
        games.map((game) => ({
          event: game.firstNavigation !== null,
          turn: game.firstNavigation ?? lastPlayedTurn(game),
        })),
      ),
    },
    probes: grouped(
      probes,
      ({ id, era }) => (era ? `${id}/${era}` : id),
      ({ nominalTurns }) => nominalTurns,
    ),
    empire: Object.fromEntries(
      [...group(samples, ([turn, row]) => `${turn}/${row.focus ?? 'none'}`)].map(([key, rows]) => [
        key,
        Object.fromEntries(
          (
            [
              'cities',
              'population',
              'techs',
              'policies',
              'science',
              'culture',
              'gold',
              'bestProduction',
              'military',
            ] as const
          ).map((column) => [column, summarize(rows.map(([, row]) => row[column]))]),
        ),
      ]),
    ),
    solvency: {
      shortfallTurns: majors.reduce((sum, { seat }) => sum + seat.metrics.shortfalls.length, 0),
      majorTurns: majors.reduce((sum, { seat }) => sum + seat.metrics.turns, 0),
      debtDisbands: majors.reduce((sum, { seat }) => sum + seat.metrics.debtDisbands, 0),
    },
    behavior: {
      firstWar: summarize(games.flatMap(({ firstWar }) => (firstWar === null ? [] : [firstWar]))),
      capturesBefore100: games.filter(({ captures }) => captures.some((turn) => turn < 100)).length,
      idleSettlers: games.reduce((sum, game) => sum + game.idleSettlers, 0),
      sieges: {
        successful: captures.length,
        total: sieges.length,
        length: summarize(captures.map(({ length }) => length)),
        unitsLost: summarize(captures.map(({ lost }) => lost)),
      },
      mainlandB: {
        reached: games.filter(({ mainlandBCity }) => mainlandBCity).length,
        sampled: games.filter(({ mainlandBCity }) => mainlandBCity !== null).length,
      },
    },
    cadence: {
      emptyTurns: majors.reduce((sum, { seat }) => sum + seat.metrics.emptyTurns, 0),
      sampledTurns: majors.reduce((sum, { seat }) => sum + seat.metrics.cadenceTurns, 0),
      emptyStreak: summarize(majors.map(({ seat }) => seat.metrics.emptyStreak)),
    },
    seats: Object.fromEntries(
      [...group(majors, ({ seat }) => seat.civ.toString())].map(([id, rows]) => {
        const total = rows.filter(({ game }) => game.firstVillage !== null).length;
        const first = rows.filter(({ game, seat }) => game.firstVillage === seat.civ).length;
        return [
          id,
          {
            siteValue: quartiles(rows.map(({ seat }) => seat.siteValue)).median,
            firstVillageShare: total ? first / total : null,
          },
        ];
      }),
    ),
  };
}

export const timingSummary = (plans: number[]) =>
  Object.fromEntries([90, 95, 99, 100].map((pct) => [`p${pct}`, percentile(plans, pct)]));
