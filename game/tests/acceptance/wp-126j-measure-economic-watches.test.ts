import { expect, test } from 'vitest';
import { applyCommand, cityYields, goldBalance } from '#rules/api.ts';
import type { Record } from '#tools/sim/collectors.ts';
import dist from '#tools/sim/metrics/dist.ts';
import rel from '#tools/sim/metrics/rel.ts';
import unit from '#tools/sim/metrics/unit.ts';
import { economicWatch } from '#tools/sim/watch-economy.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-126j-AC1 WP-126j-AC2 WP-126j-AC3 TEST-490: sample founder yields, unit upkeep and district-project production', () => {
  const { state, ctx, units } = makeState(['gAgBg.g.g.gCg.'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.swordsman' },
      C: { owner: 1, type: 'unit.settler' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.meta.turn = 150;
  state.religion.religions['religion.test'] = {
    id: 'religion.test',
    founder: 0,
    holyCity: city.id,
    beliefs: ['bel.world_church'],
    customName: null,
    enhanced: false,
    founded: 40,
  };
  const center = state.districts.byTile[city.tile]!;
  state.districts.byTile[1] = { ...center, tile: 1, type: 'dist.campus', builtAs: 'dist.campus' };
  const foreign = state.cities[state.civs[1]!.capital!]!;
  state.religion.cities[foreign.id] = {
    pressure: {},
    followers: { 'religion.test': 8 },
    majority: 'religion.test',
    inquisitionReadyTurn: null,
    immuneUntil: null,
  };
  state.civs[1]!.alive = false;
  city.queue = [{ kind: 'project', id: 'proj.campus_research_grants' }];
  const watch = economicWatch();
  watch.round(state, ctx);
  const balance = goldBalance(state, ctx, 0);
  const upkeep = -balance.parts.find(({ label }) => label === 'BD_GOLD_UNIT_UPKEEP')!.value;
  const gold = balance.parts.find(({ label }) => label === 'BD_GOLD_INCOME')!.value;
  expect(upkeep).toBeGreaterThan(0);
  expect(gold).toBeGreaterThan(0);
  expect(watch.income[0]).toMatchObject({
    gold,
    upkeep,
    beliefs: [
      { kind: 'culture', amount: 20, total: 20 + cityYields(state, ctx, city).culture.total },
    ],
  });
  const game = {
    majors: [],
    sieges: [],
    income: watch.income,
    production: [...watch.production.values()],
  } as unknown as Record;
  expect(unit.collect(game)).toContainEqual(
    expect.objectContaining({
      metric: 'T150 seat 0: unit upkeep share of gold income (%)',
      value: (100 * upkeep) / gold,
      band: 'informational',
    }),
  );
  expect(dist.collect(game, [], [], ctx.rules)).toContainEqual(
    expect.objectContaining({
      metric: 'none: production committed to district projects (%)',
      value: 100,
      band: 'informational',
    }),
  );
  expect(rel.collect(game, [], [], ctx.rules)).toContainEqual(
    expect.objectContaining({
      metric: 'T150 seat 0: founder belief share of culture (%)',
      warning: true,
      band: '≤ 15',
    }),
  );
});
