import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { createGame } from '#rules/api.ts';
import { hashState } from '#core/hash.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { eraEventNotices, eraTurnNotices } from '#rules/eras/notices.ts';
import {
  availableMoments,
  dedicationForecast,
  eraScoreBreakdown,
  eraTimeline,
  eraTurnsLeft,
  lifetimeEraScore,
  projectedAge,
  thresholdBreakdown,
  worldEra,
} from '#rules/eras/selectors.ts';
import { advanceWorldEra } from '#rules/eras/world.ts';
import { makeState } from '#tests/support/makeState.ts';

const civs = [
  { civType: 'civ.rome', human: true },
  { civType: 'civ.korea' },
  { civType: 'civ.england' },
] as const;

test('WP-127-AC3 ERA-700 ERA-710 ERA-730: three majors begin in Ancient with zero tallies and fixed thresholds', () => {
  const { state, ctx } = makeState(['g.'], { civs: [...civs] });
  const game = createGame(
    { ...state.meta.setup, seed: 'wp-127', mapSize: 'mapsize.small' },
    ctx,
  ).state;
  expect(game.eras).toMatchObject({
    world: 'era.ancient',
    worldSince: 1,
    countdown: null,
    firsts: {},
  });
  expect(Object.keys(game.eras.civs)).toEqual(['0', '1', '2']);
  const zero = { districts: 0, eurekas: 0, routes: 0, kills: 0, captures: 0 };
  for (const id of [0, 1, 2]) {
    expect(game.eras.civs[id]).toEqual({
      score: 0,
      carry: 0,
      age: 'normal',
      dedications: [],
      dedicationChoice: 0,
      darkBelow: 11,
      goldenAt: 23,
      once: [],
      eraOnce: [],
      turnCounts: { turn: 1, counts: {} },
      tally: zero,
      lastTally: zero,
      ages: [
        {
          era: 'era.ancient',
          age: 'normal',
          turn: 1,
          score: null,
          darkBelow: null,
          goldenAt: null,
        },
      ],
    });
    expect(thresholdBreakdown(game, ctx, id)?.goldenAt).toMatchObject({
      total: 23,
      parts: [{ value: 22 }, { value: 1, params: { count: 1 } }],
    });
    expect(Object.values(dedicationForecast(game, ctx, id))).toEqual([0, 0, 0, 0]);
  }
});

test('WP-127-AC1 WP-127-AC2 WP-127-AC6 ERA-600 ERA-610 ERA-620 ERA-720: transition records carry world-era labels and reveal only met firsts', () => {
  const { state, ctx } = makeState(['g.'], { civs: [...civs], turn: 40 });
  for (const id of [0, 1, 2]) state.eras.civs[id] = initialEra(ctx.rules);
  addPair(state, pairKey(0, 1)).met = 1;
  state.eras.civs[0]!.score = 20;
  state.eras.countdown = { era: 'era.classical', startsTurn: 41 };
  const opts = { logged: new Set<never>(), depthMax: 8, deliver: true };
  const privateScope = { tiles: [], civs: [0], global: false };
  const before = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      active.emit(
        { type: 'WonderCompleted', city: 0, wonder: 'won.pyramids', tile: 0, civ: 0 },
        privateScope,
      );
    },
    opts,
  );
  const transition = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => advanceWorldEra(state, active),
    opts,
  );
  const after = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      for (const civ of [0, 1, 2])
        active.emit(
          { type: 'CivEraEntered', civ, era: 'era.classical' },
          { ...privateScope, civs: [civ] },
        );
    },
    opts,
  );
  expect(state.eras.civs[0]).toMatchObject({ age: 'golden', carry: 0, score: 1 });
  expect(transition.find(({ type }) => type === 'WorldEraStarted')?.seenBy).toEqual([0, 1, 2]);
  expect(transition.find(({ type }) => type === 'AgeStarted')?.seenBy).toEqual([0, 1]);
  expect(transition.find(({ type }) => type === 'DedicationChoiceRequired')?.seenBy).toEqual([0]);
  expect(before.find(({ type }) => type === 'MomentEarned')?.seenBy).toEqual([0]);
  expect(eraTimeline(state, ctx, 0)).toMatchObject({
    civs: [
      { civ: 0, age: 'golden' },
      { civ: 1, ages: [] },
    ],
    moments: [
      { civ: 0, turn: 40, era: 'era.ancient', moment: 'moment.wonder_built', score: 4 },
      { civ: 0, turn: 40, era: 'era.classical', moment: 'moment.era_first_tech', score: 1 },
      { civ: 1, turn: 40, era: 'era.classical', moment: 'moment.era_first_tech', score: 1 },
    ],
  });
  expect(eraScoreBreakdown(state, ctx, 0)).toMatchObject({
    total: 1,
    parts: [{ label: 'moment.era_first_tech', value: 1, params: { count: 1 } }],
  });
  expect(lifetimeEraScore(state, 0)).toBe(5);
  const notices = eraEventNotices(state, ctx, 0, [...before, ...transition, ...after]);
  expect(notices.filter(({ kind }) => kind === 'moment')).toMatchObject([
    { class: 'I', total: 5, moments: [{ score: 4 }, { score: 1 }] },
  ]);
  expect(notices.filter(({ kind }) => kind === 'rivalFirst')).toMatchObject([
    { class: 'L', event: { civ: 1 } },
  ]);
  expect(notices.find(({ kind }) => kind === 'newEraOrAge')).toMatchObject({
    class: 'A',
    params: { era: 'era.classical', age: 'golden', score: 24, dark: 11, golden: 23 },
  });
  state.meta.phase = 'ended';
  expect(eraTimeline(state, ctx, 0).moments.map(({ civ }) => civ)).toEqual([0, 0, 1, 2]);
  expect(eraTimeline(state, ctx, 0).civs[1]?.ages).toHaveLength(2);
});

test('WP-127-AC2 WP-127-AC4 WP-127-AC5 ERA-630 ERA-730: warnings and available moments are stable and read-only', () => {
  const { state, ctx } = makeState(['g.'], { civs: [...civs], turn: 37 });
  state.eras.civs[0] = { ...initialEra(ctx.rules), score: 20, once: ['moment.unique_item'] };
  state.eras.countdown = { startsTurn: 41, era: 'era.classical' };
  state.eras.firsts['moment.pantheon_founded'] = [
    [1, 34],
    [2, 35],
  ];
  const snapshot = hashState(state);
  const read = () => ({
    era: worldEra(state, ctx),
    left: eraTurnsLeft(state, ctx),
    projected: projectedAge(state, ctx, 0),
    warnings: eraTurnNotices(state, ctx, 0),
    available: availableMoments(state, ctx, 0).map(({ id }) => id),
  });
  const result = read();
  expect(read()).toEqual(result);
  expect(hashState(state)).toBe(snapshot);
  expect(result).toMatchObject({
    era: 'era.ancient',
    left: 4,
    projected: 'normal',
    warnings: [{ kind: 'eraNearThreshold', key: 'ERA_WARN_GOLDEN', n: 3, turns: 4, age: 'golden' }],
  });
  expect(result.available).toEqual(
    ctx.rules.order.moment!.filter((id) => result.available.includes(id as never)),
  );
  expect(result.available).toContain('moment.camp_destroyed');
  expect(result.available).not.toContain('moment.unique_item');
  expect(result.available).not.toContain('moment.pantheon_founded');
  expect(result.available).not.toContain('moment.ded_kill');
  state.eras.civs[0]!.score = 10;
  expect(read().warnings).toMatchObject([{ key: 'ERA_WARN_DARK', n: 1, turns: 4 }]);
  state.eras.civs[0]!.score = 19;
  expect(read().warnings).toEqual([]);
  state.meta.turn = 40;
  expect(read().warnings).toMatchObject([{ kind: 'eraLastTurn', era: 'era.ancient' }]);
  expect(eraTurnNotices(state, ctx, 1)).toEqual([]);
  expect(availableMoments(state, ctx, 99)).toEqual([]);
});
