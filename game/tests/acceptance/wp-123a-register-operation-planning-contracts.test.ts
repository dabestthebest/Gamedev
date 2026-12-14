import { expect, test } from 'vitest';
import { applyCommand, hashState, referenceUnitRoute, siegeCityStrength } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-123a-AC1: authored tuning exposes canonical operation and landing values', () => {
  const { ctx } = makeState(['g.']);
  expect(ctx.rules.constants.AIOPERATIONS).toMatchObject({
    RALLY_RADIUS: 3,
    SIEGE_PREDICT_TURNS: 8,
    AI_KILL_TARGETS_MAX: 20,
    POS_K_HEALTHY: 50,
    LANDING_MAX_WATER: 12,
    LANDING_MIN_ESCORTS: 2,
    WALL_RATE_MELEE_LATER: 15,
    WALL_RATE_OTHER: 15,
  });
  expect(ctx.rules.constants.AI!.ATTACK_MIN_SCORE).toBe(30);
});

test('WP-123a-AC2: siege strength reads visible and own cities without mutating state', () => {
  const { state, ctx, units } = makeState(['gA'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const home = siegeCityStrength(state, ctx, 0, city.id);
  expect(home).toMatchObject({ base: 13, wallTier: 0, strike: 15 });
  expect(siegeCityStrength(state, ctx, 1, city.id)).toBeNull();
  ctx.cache.visible.set(1, new Set([city.tile]));
  const before = hashState(state);
  expect(siegeCityStrength(state, ctx, 1, city.id)).toEqual(home);
  expect(hashState(state)).toBe(before);
});

test('WP-123a-AC3: a reference route spans turns and ignores hidden enemy occupants', () => {
  const { state, ctx } = makeState(['g.g.gBg.g.g.'], {
    units: { B: { owner: 1, type: 'unit.warrior' } },
  });
  ctx.cache.visible.set(0, new Set());
  const route = (maxTurns: number) =>
    referenceUnitRoute(state, ctx, 0, 'unit.warrior', 0, [5], { maxTurns, landOnly: true });
  const before = hashState(state);
  expect(route(2)).toBeNull();
  expect(route(3)).toEqual({
    turns: 3,
    path: [
      { tile: 1, turn: 1 },
      { tile: 2, turn: 1 },
      { tile: 3, turn: 2 },
      { tile: 4, turn: 2 },
      { tile: 5, turn: 3 },
    ],
  });
  expect(hashState(state)).toBe(before);
  ctx.cache.visible.get(0)!.add(2);
  expect(route(3)).toBeNull();
});

test('WP-123a-AC3 UNIT-230: unexplored wonders do not block a reference route', () => {
  const { state, ctx } = makeState(['g.g.g.']);
  state.map.tiles[1]!.naturalWonder = 'nw.matterhorn';
  ctx.cache.visible.set(0, new Set());
  const route = () => referenceUnitRoute(state, ctx, 0, 'unit.warrior', 0, [2], { maxTurns: 2 });
  expect(route()?.path.map(({ tile }) => tile)).toEqual([1, 2]);
  ctx.cache.visible.get(0)!.add(1);
  expect(route()).toBeNull();
});
