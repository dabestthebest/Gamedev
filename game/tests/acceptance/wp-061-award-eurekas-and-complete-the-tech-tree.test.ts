import { expect, test } from 'vitest';
import { bestUnitKnownByHalf, isHalfKnown } from '#rules/tech/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-061-AC5 TECH-900: the half-known threshold counts only living majors', () => {
  const { state } = makeState(['g.'], {
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.rome' },
      { civType: 'civ.korea' },
      { kind: 'cityState' },
    ],
  });
  const tech = 'tech.navigation';
  const learn = (id: number) => {
    state.tech.civs[id] = {
      known: [tech],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  };
  for (const id of [0, 4, 5, 6]) learn(id);
  expect(isHalfKnown(state, tech)).toBe(false);
  learn(1);
  expect(isHalfKnown(state, tech)).toBe(true);
  state.civs[1]!.alive = false;
  expect(isHalfKnown(state, tech)).toBe(false);
  state.civs[2]!.alive = false;
  expect(isHalfKnown(state, tech)).toBe(true);
});

test('WP-061-AC5 TECH-910: role scoring breaks ties by class then registry and excludes uniques', () => {
  const { state, ctx } = makeState(['g.']);
  const warrior = ctx.rules.records['unit.warrior']!;
  const rows = {
    'unit.pikeman': { class: 'uclass.anti_cavalry', cs: 45, tech: 'tech.castles' },
    'unit.man_at_arms': {
      class: 'uclass.melee',
      cs: 45,
      tech: 'tech.apprenticeship',
      resource: 'res.iron',
    },
    'unit.same_strength': { class: 'uclass.melee', cs: 45, tech: 'tech.apprenticeship' },
    'unit.unique': {
      class: 'uclass.melee',
      cs: 80,
      tech: 'tech.apprenticeship',
      replaces: 'unit.man_at_arms',
    },
    'unit.archer': { class: 'uclass.ranged', cs: 15, rs: 25, tech: 'tech.archery' },
  };
  const rules = {
    ...ctx.rules,
    records: { ...ctx.rules.records, ...rows, 'unit.warrior': warrior },
    order: { ...ctx.rules.order, unit: ['unit.warrior', ...Object.keys(rows), 'unit.galley'] },
  };
  const read = (role: Parameters<typeof bestUnitKnownByHalf>[2]) =>
    bestUnitKnownByHalf(state, rules, role);
  expect([read('melee'), read('ranged'), read('naval')]).toEqual(['unit.warrior', null, null]);
  state.tech.civs[0] = {
    known: ['tech.castles', 'tech.apprenticeship', 'tech.archery', 'tech.sailing'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect([read('melee'), read('ranged'), read('naval')]).toEqual([
    'unit.man_at_arms',
    'unit.archer',
    'unit.galley',
  ]);
});
