import type { GameResult } from './batch.ts';
import type { GameState } from '#rules/api.ts';
import { pct } from './measure.ts';
import { quartiles } from './statistics.ts';

type Game = GameResult['game'];
type CohortGame = Pick<Game, 'outcome' | 'turn' | 'type' | 'collectors'> & {
  victoryFocus: GameState['ai'][number]['focus'];
  setup:
    | (Pick<NonNullable<Game['setup']>, 'difficulty' | 'religionLimit'> & {
        players: { readonly length: number };
      })
    | null;
};

export function cohortWatches(records: readonly CohortGame[], religionsBase: number) {
  const games = records.filter(({ outcome }) => outcome !== 'error');
  const measure = (values: readonly (boolean | null)[]) => {
    const observed = values.filter((value) => value !== null);
    return { games: observed.length, share: pct(observed.filter(Boolean).length, observed.length) };
  };
  const value = (game: CohortGame, id: string, name: string) =>
    game.collectors
      ?.find((collector) => collector.id === id)
      ?.rows.find(({ metric }) => metric === name)?.value ?? null;
  const fourMajor = games.filter(({ setup }) => setup?.players.length === 4);
  const prince = games.filter(({ setup }) => setup?.difficulty === 'diff.prince');
  const wins = prince.filter(({ outcome }) => outcome === 'victory');
  const scienceWins = wins.filter(
    ({ type, victoryFocus }) => type === 'science' && victoryFocus === 'science',
  );
  const cultureLeads = wins.flatMap((game) => {
    if (game.type !== 'culture') return [];
    const lead = value(game, 'vic', 'First culture warning lead (turns)');
    return lead === null ? [] : [lead];
  });
  const reached = ({ turn, outcome }: CohortGame, checkpoint: number) =>
    turn - Number(outcome === 'timeout') >= checkpoint;
  return {
    fourMajorReligionSlotsFilledByT85: measure(
      fourMajor.map((game) => {
        const claimed = value(game, 'rel', 'Religion slots claimed by T85');
        const slots = game.setup?.religionLimit === 'onePerCiv' ? 4 : religionsBase + 2;
        return claimed === null ? null : claimed >= slots ? true : reached(game, 85) ? false : null;
      }),
    ),
    fourMajorGamesWithAlliance: measure(
      fourMajor.map((game) => {
        const alliance = value(game, 'dip', 'At least one alliance');
        return alliance === 1 ? true : alliance === 0 && game.outcome === 'victory' ? false : null;
      }),
    ),
    princeWinsPrecededByWarning: measure(
      wins.map((game) => {
        const warning = value(game, 'vic', 'Victory preceded by warning');
        return warning === null ? null : warning > 0;
      }),
    ),
    princeWithoutWinnerAtT250: measure(
      prince.map((game) =>
        game.outcome === 'victory' ? game.turn > 250 : reached(game, 250) ? true : null,
      ),
    ),
    princeScienceFocusScienceWinTurns: {
      count: scienceWins.length,
      ...quartiles(scienceWins.map(({ turn }) => turn)),
    },
    princeFirstCultureWarningLead: { count: cultureLeads.length, ...quartiles(cultureLeads) },
    gamesWithMajorityCityStateControlAtSample: measure(
      games.map((game) => {
        const share = value(game, 'cs', 'Largest sampled city-state share by one major (%)');
        return share === null ? null : share > 60;
      }),
    ),
    unusedDistrictProjects: [
      ...new Set(
        games.flatMap(
          ({ collectors }) =>
            collectors
              ?.filter(({ id }) => id === 'reg')
              .flatMap(({ rows }) =>
                rows
                  .filter(({ metric, value }) => metric.endsWith(': started') && value !== null)
                  .map(({ metric }) => metric),
              ) ?? [],
        ),
      ),
    ]
      .sort()
      .filter((metric) => games.every((game) => value(game, 'reg', metric) !== 1))
      .map((metric) => metric.replace(': started', '')),
  };
}
