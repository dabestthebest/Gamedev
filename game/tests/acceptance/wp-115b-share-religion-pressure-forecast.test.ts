import { expect, test } from 'vitest';
import { projectFollowers } from '#rules/religion/selectors.ts';
import type { PressureWorld } from '#rules/religion/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-115b-AC1 WP-115b-AC2 WP-115b-AC3 REL-330 REL-530 REL-560 REL-570 REL-580 REL-590: pressure forecasts use simultaneous sources and count followers across the horizon', () => {
  const { ctx } = makeState(['g.g.g.']);
  const religion = 'religion.buddhism';
  const world: PressureWorld = {
    cities: [0, 1, 2].map((id) => ({
      id,
      tile: id * 10,
      population: 1,
      holySite: id === 0,
      holyCity: null,
      pressure: { none: 100 },
      majority: null,
    })),
    routes: [{ origin: 0, destination: 2 }],
    distance: (a, b) => Math.abs(a - b),
    percent: (city) => (city.id === 0 ? 25 : 0),
  };
  const own = new Set([0]);
  const run = (turns: number) =>
    projectFollowers(world, ctx.rules.constants.REL!, own, 0, religion, turns);
  expect(run(2)).toEqual({ foreignFollowers: 0, ownFollowing: 1 });
  expect(run(3)).toEqual({ foreignFollowers: 1 / 3, ownFollowing: 1 });
  expect(run(8)).toEqual({ foreignFollowers: 1, ownFollowing: 1 });
  expect(
    world.cities.every(({ pressure, majority }) => pressure.none === 100 && majority === null),
  ).toBe(true);
  expect(run(8)).toEqual(run(8));
});
