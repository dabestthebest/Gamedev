import { expect, test } from 'vitest';
import settlement from '#tools/sim/metrics/map.ts';
import { runGame } from '#tools/sim/game.ts';
import { settlementWatch } from '#tools/sim/settlement-watch.ts';
import { summarizeGames } from '#tools/sim/summary.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

type Game = Parameters<typeof summarizeGames>[0][number];
const rules = testRuleset();
const sample = (fields: Partial<Game>) =>
  ({
    outcome: 'timeout',
    turn: 141,
    majors: [0, 1].map((civ) => ({
      civ,
      civilization: civ === 0 ? 'civ.rome' : 'civ.greece',
      focus: [{ focus: 'science', focusTurn: 1 }],
      eliminatedTurn: null,
      samples: {},
      probes: [],
      metrics: { eras: [], policy20: null, landOut: null, shortfalls: [] },
    })),
    sieges: [],
    captures: [],
    firstWar: null,
    idleSettlers: 0,
    firstNavigation: null,
    mainlandBCity: null,
    ...fields,
  }) as unknown as Game;

test('WP-126t-AC1 WP-126t-AC2 TEST-490 MAP-250: mainland B records only major foundings and city counts include acquisitions and losses', () => {
  const watch = settlementWatch();
  const meta = { seq: 0, seenBy: [] };
  const onB = (tile: number) => tile >= 100;
  for (let city = 0; city < 4; city++)
    watch.observe(
      { ...meta, type: 'CityFounded', civ: 0, city, tile: city, turn: city + 2 },
      2,
      onB,
    );
  watch.observe({ ...meta, type: 'CityFounded', civ: 2, city: 4, tile: 100, turn: 10 }, 2, onB);
  watch.observe(
    {
      ...meta,
      type: 'CityTransferred',
      from: 2,
      to: 0,
      city: 4,
      how: 'captured',
      originalCapital: false,
      turn: 90,
    },
    2,
    onB,
  );
  watch.observe({ ...meta, type: 'CityRemoved', owner: 0, city: 4, tile: 100, turn: 91 }, 2, onB);
  for (let city = 5; city <= 7; city++)
    watch.observe(
      { ...meta, type: 'CityFounded', civ: 0, city, tile: 100 + city, turn: city + 109 },
      2,
      onB,
    );
  const game = sample({
    cityMilestones: watch.milestones,
    mainlandBFoundings: watch.mainlandBFoundings,
  });
  expect(settlement.collect(game, [], [], rules)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        metric: 'First major founding turn on mainland B',
        value: 114,
        warning: false,
      }),
      expect.objectContaining({ metric: 'Major cities founded on mainland B by T140', value: 3 }),
    ]),
  );
  const { fiveCities, sevenCities } = summarizeGames([game]).pacing;
  expect(fiveCities.science?.curve).toMatchObject([
    { turn: 90, events: 1 },
    { turn: 140, censored: 1 },
  ]);
  expect(sevenCities.science?.median).toBe(116);
});

test('WP-126t-AC3 TEST-490: median victory turns are split by civilization and victory type', () => {
  const win = (winner: number, type: Game['type'], turn: number) =>
    sample({ outcome: 'victory', winner, type, turn });
  expect(
    summarizeGames([win(0, 'science', 170), win(0, 'culture', 190), win(1, 'science', 159)], rules)
      .victories.civilizationByVictoryType,
  ).toMatchObject([
    { metric: 'civ.greece/science', median: 159, count: 1, warning: true },
    { metric: 'civ.rome/culture', median: 190, count: 1, warning: true },
    { metric: 'civ.rome/science', median: 170, count: 1, warning: false },
  ]);
});

test('WP-126t-AC1 TEST-490 MAP-250: the mainland-B watch follows the generated Continents layout', async () => {
  for (const civs of [2, 3, 4] as const) {
    const { game, events } = await runGame(
      rules,
      {
        seed: 'wp126-mainland-b',
        size: 'medium',
        type: 'continents',
        civs,
        flags: { continentsTwoPlusTwo: true },
        maxTurns: 1,
        checkInvariants: 'round',
      },
      0,
      'fixture',
      'artifacts',
    );
    expect(game.outcome).toBe('timeout');
    expect(game.mainlandBFoundings).toEqual(civs === 4 ? null : []);
    expect(
      settlement
        .collect(game, events, [], rules)
        .some(({ metric }) => metric === 'First major founding turn on mainland B'),
    ).toBe(civs !== 4);
  }
}, 30_000);
