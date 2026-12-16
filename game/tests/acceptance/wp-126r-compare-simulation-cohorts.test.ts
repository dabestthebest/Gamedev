import { expect, test } from 'vitest';
import { cohortWatches } from '#tools/sim/cohort.ts';
import { row } from '#tools/sim/measure.ts';

type Sample = Parameters<typeof cohortWatches>[0][number];
const setup = {
  difficulty: 'diff.prince',
  players: Array.from({ length: 4 }, () => ({})),
  religionLimit: 'standard',
} as Sample['setup'];

function game(fields: Partial<Sample>): Sample {
  return {
    setup,
    outcome: 'timeout',
    turn: 31,
    type: null,
    victoryFocus: null,
    collectors: [
      { id: 'dip', doc: 'diplomacy.md', rows: [row('At least one alliance', 0)] },
      { id: 'rel', doc: 'religion.md', rows: [row('Religions founded by T85', 1)] },
      {
        id: 'reg',
        doc: 'content-registry.md',
        rows: [row('proj.campus_research_grants: started', 0)],
      },
    ],
    ...fields,
  };
}

test('WP-126r-AC1 WP-126r-AC2 WP-126r-AC3 WP-126r-AC4 TEST-490: cohorts use observation windows and exclude failed games', () => {
  const science = game({
    outcome: 'victory',
    turn: 170,
    type: 'science',
    victoryFocus: 'science',
    collectors: [
      { id: 'dip', doc: 'diplomacy.md', rows: [row('At least one alliance', 1)] },
      { id: 'rel', doc: 'religion.md', rows: [row('Religions founded by T85', 3)] },
      { id: 'vic', doc: 'victory-flow.md', rows: [row('Victory preceded by warning', 1)] },
    ],
  });
  const culture = game({
    outcome: 'victory',
    turn: 255,
    type: 'culture',
    collectors: [
      {
        id: 'cs',
        doc: 'city-states.md',
        rows: [row('Largest sampled city-state share by one major (%)', 75)],
      },
      {
        id: 'vic',
        doc: 'victory-flow.md',
        rows: [
          row('Victory preceded by warning', 1),
          row('First culture warning lead (turns)', 18),
        ],
      },
    ],
  });
  expect(
    cohortWatches(
      [game({}), game({ turn: 251 }), game({ outcome: 'error', turn: 900 }), science, culture],
      1,
    ),
  ).toMatchObject({
    fourMajorReligionSlotsFilledByT85: { games: 2, share: 50 },
    fourMajorGamesWithAlliance: { games: 1, share: 100 },
    princeWinsPrecededByWarning: { games: 2, share: 100 },
    princeWithoutWinnerAtT250: { games: 3, share: 200 / 3 },
    princeScienceFocusScienceWinTurns: { count: 1, median: 170 },
    princeFirstCultureWarningLead: { count: 1, median: 18 },
    gamesWithMajorityCityStateControlAtSample: { games: 1, share: 100 },
    unusedDistrictProjects: ['proj.campus_research_grants'],
  });
});
