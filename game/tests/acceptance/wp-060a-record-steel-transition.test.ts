import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-060a-AC1 WP-060a-AC2 WP-060a-AC3 UNIT-730: only the ordered research completion crossing the Steel threshold is marked', () => {
  const { state, ctx } = makeState(['g.g.'], {
    civs: [
      { civType: 'civ.rome' },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { civType: 'civ.aztec' },
    ],
  });
  for (const { id, kind } of state.civs) {
    if (kind !== 'major') continue;
    state.tech.civs[id] = {
      known: [],
      queue: ['tech.steel'],
      overflow: 100000,
      progress: {},
      boosted: {},
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  }
  const events = processRound(state, ctx, SYSTEMS, { research: ROUND_STEPS.research }, {});
  const completions = events
    .filter((event) => event.type === 'TechResearched')
    .filter(({ tech }) => tech === 'tech.steel');
  expect(completions.map(({ civ }) => civ)).toEqual([0, 1, 2, 3]);
  expect(completions.filter(({ steelBecameHalfKnown }) => steelBecameHalfKnown)).toEqual([
    expect.objectContaining({ civ: 1, steelBecameHalfKnown: true }),
  ]);
});
