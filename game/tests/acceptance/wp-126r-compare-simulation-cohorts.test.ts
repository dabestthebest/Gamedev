import { expect, test } from 'vitest';
import { cohortWatches } from '#tools/sim/cohort.ts';
import type { Record } from '#tools/sim/collectors.ts';
import { row } from '#tools/sim/measure.ts';
import religion from '#tools/sim/metrics/rel.ts';
import { loadRuleset } from '#tools/validate-data.ts';

type Sample = Parameters<typeof cohortWatches>[0][number];
const setup = {
  difficulty: 'diff.prince',
  players: { length: 4 },
  religionLimit: 'standard',
} satisfies Sample['setup'];

function game(fields: Partial<Sample>): Sample {
  return {
    setup,
    outcome: 'timeout',
    turn: 31,
    type: null,
    victoryFocus: null,
    collectors: [
      { id: 'dip', doc: 'diplomacy.md', rows: [row('At least one alliance', 0)] },
      {
        id: 'rel',
        doc: 'religion.md',
        rows: [row('Religions founded by T85', 1), row('Religion slots claimed by T85', 1)],
      },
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
      {
        id: 'rel',
        doc: 'religion.md',
        rows: [row('Religions founded by T85', 3), row('Religion slots claimed by T85', 3)],
      },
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
    fourMajorGamesWithAlliance: { games: 3, share: 100 / 3 },
    princeWinsPrecededByWarning: { games: 2, share: 100 },
    princeWithoutWinnerAtT250: { games: 3, share: 200 / 3 },
    princeScienceFocusScienceWinTurns: { count: 1, median: 170 },
    princeFirstCultureWarningLead: { count: 1, median: 18 },
    gamesWithMajorityCityStateControlAtSample: { games: 1, share: 100 },
    unusedDistrictProjects: ['proj.campus_research_grants'],
  });
});

test('WP-126r-AC1 TEST-490: the last Prophet claims the slot on T85 before founding', () => {
  const sample = game({ turn: 86 });
  const meta = { seenBy: [] };
  const recruit = {
    ...meta,
    type: 'GreatPersonRecruited',
    method: 'points',
    unit: null,
  } as const;
  const rows = religion.collect(
    sample as unknown as Record,
    [
      { ...recruit, seq: 0, turn: 60, civ: 0, person: 'person.confucius' },
      { ...recruit, seq: 1, turn: 70, civ: 1, person: 'person.zoroaster' },
      { ...recruit, seq: 2, turn: 84, civ: 2, person: 'person.euclid' },
      { ...recruit, seq: 3, turn: 85, civ: 3, person: 'person.laozi' },
      { ...recruit, seq: 4, turn: 86, civ: 2, person: 'person.bodhidharma' },
    ],
    [],
    loadRuleset(),
  );
  const report = (religionLimit: typeof setup.religionLimit | 'onePerCiv') =>
    cohortWatches(
      [
        {
          ...sample,
          setup: { ...setup, religionLimit },
          collectors: [{ id: religion.id, doc: religion.doc, rows }],
        },
      ],
      1,
    ).fourMajorReligionSlotsFilledByT85;
  expect(rows).toContainEqual(row('Religions founded by T85', 0));
  expect(report('standard')).toEqual({ games: 1, share: 100 });
  expect(report('onePerCiv')).toEqual({ games: 1, share: 0 });
});

test('WP-126r-AC1 TEST-490: timed-out games with and without an alliance share the same denominator', () => {
  const noAlliance = game({ turn: 351 });
  const withAlliance = game({
    turn: 351,
    collectors: [{ id: 'dip', doc: 'diplomacy.md', rows: [row('At least one alliance', 1)] }],
  });
  expect(cohortWatches([withAlliance, noAlliance], 1).fourMajorGamesWithAlliance).toEqual({
    games: 2,
    share: 50,
  });
});
