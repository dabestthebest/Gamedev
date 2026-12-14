import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { meetsSite, personSite } from '#rules/greatpeople/selectors.ts';
import { eurekaPool, hasEureka } from '#rules/tech/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-124n-AC1 GP-700 scenario 44: site selectors expose the Artist slot requirement', () => {
  const { ctx } = makeState(['g.']);
  expect(personSite(ctx.rules, 'person.valmiki')).toEqual({
    kind: 'greatWorkSlot',
    district: null,
  });
  expect(personSite(ctx.rules, 'person.hypatia')).toEqual({
    kind: 'ownCity',
    district: 'dist.campus',
  });
});

test('WP-124n-AC2 GP-610 GP-700: Hypatia needs an active Campus', () => {
  const { state, ctx, units, tiles } = makeState(['gAgB'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.B!;
  const suitable = () => meetsSite(state, ctx.rules, city, 'person.hypatia');
  expect(suitable()).toBe(false);
  state.districts.byTile[tile] = {
    city: city.id,
    tile,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    progress: 0,
    cost: 1000,
    pillaged: false,
    hp: 100,
    strikeTurn: null,
    buildings: [],
  };
  expect(suitable()).toBe(true);
  state.districts.byTile[tile]!.pillaged = true;
  expect(suitable()).toBe(false);
});

test('WP-124n-AC3 GP-770 TECH-410: eureka eligibility filters by era and preserves tree order', () => {
  const { state, ctx } = makeState(['g.']);
  state.tech.civs[0] = {
    known: ['tech.sailing'],
    boosted: { 'tech.archery': 30 },
    progress: {},
    queue: [],
    overflow: 0,
    lastScience: 0,
    lifetime: 0,
    futureTechs: 0,
  };
  expect(hasEureka('tech.pottery')).toBe(false);
  expect(hasEureka('tech.mathematics')).toBe(true);
  expect(
    eurekaPool(state, ctx.rules, 0, (era) => era === 'era.ancient').map(({ id }) => id),
  ).toEqual([
    'tech.astrology',
    'tech.writing',
    'tech.masonry',
    'tech.bronze_working',
    'tech.the_wheel',
  ]);
});
