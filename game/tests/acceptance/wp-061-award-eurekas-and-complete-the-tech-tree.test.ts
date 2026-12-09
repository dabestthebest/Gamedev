import { expect, test } from 'vitest';
import { isHalfKnown } from '#rules/tech/selectors.ts';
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
