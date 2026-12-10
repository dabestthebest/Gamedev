import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { advanceWorldEra } from '#rules/eras/world.ts';
import { transact } from '#rules/engine/transaction.ts';
import { civEra } from '#rules/tech/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-102b-AC1 WP-102b-AC2 WP-102b-AC3 ERA-010 ERA-020 ERA-100 ERA-110 ERA-120 ERA-130: starts at the minimum, then transitions at the fixed turn', () => {
  const { state, ctx } = makeState(['g.'], {
    civs: Array.from({ length: 4 }, () => ({ civType: 'civ.rome' })),
  });
  const run = (turn: number) => {
    state.meta.turn = turn;
    return transact(state, ctx, SYSTEMS, (active) => advanceWorldEra(state, active), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
  };
  for (const civ of [0, 1])
    state.tech.civs[civ] = {
      known: ['tech.iron_working'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  expect(ctx.rules.order.era).toHaveLength(6);
  expect(civEra(state, ctx, 0)).toBe('era.classical');
  expect(civEra(state, ctx, 2)).toBe('era.ancient');
  expect(run(33)).toEqual([]);
  expect(run(34)).toEqual([]);
  expect(run(35)).toMatchObject([
    { type: 'WorldEraCountdown', era: 'era.classical', startsTurn: 41 },
  ]);
  state.civs[1]!.alive = false;
  state.eras.civs[0] = { ...initialEra(ctx.rules), score: 32 };
  expect(run(39)).toEqual([]);
  expect(run(40).map(({ type }) => type)).toEqual([
    'WorldEraStarted',
    'AgeStarted',
    'DedicationChoiceRequired',
    'AgeStarted',
    'DedicationChoiceRequired',
    'AgeStarted',
    'DedicationChoiceRequired',
  ]);
  expect(state.eras).toMatchObject({ world: 'era.classical', worldSince: 41, countdown: null });
  expect(state.eras.civs[0]).toMatchObject({ score: 4, age: 'golden', dedicationChoice: 1 });
  expect(state.eras.civs[1]).toBeUndefined();
});

test('WP-102b-AC4 ERA-110 ERA-140: an era times out even without a qualifying major; Modern never counts down', () => {
  const { state, ctx } = makeState(['g.']);
  state.eras.world = 'era.medieval';
  state.eras.worldSince = 80;
  const run = (turn: number) => {
    state.meta.turn = turn;
    return transact(state, ctx, SYSTEMS, (active) => advanceWorldEra(state, active), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
  };
  expect(run(113)).toEqual([]);
  expect(run(114)).toMatchObject([
    { type: 'WorldEraCountdown', era: 'era.renaissance', startsTurn: 120 },
  ]);
  state.eras.world = 'era.modern';
  state.eras.countdown = null;
  expect(run(300)).toEqual([]);
});
