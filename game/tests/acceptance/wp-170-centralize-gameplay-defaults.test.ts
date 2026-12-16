import { expect, test } from 'vitest';
import { chooseVillageReward } from '#ai/villageRewards.ts';
import { applyCommand, campGold, productionRemaining, unitProductionCost } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import world from '#rules/world/system.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';
import { applyOverrides, constantOverrides } from '#tools/sim/overrides.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-170-AC1 ARCH-760 WORLD-410: camp gold uses the authored amount and era step', () => {
  expect(campGold(testRuleset(), 1)).toBe(350);
  const rules = loadRuleset((raw) =>
    applyOverrides(raw, { constants: { WORLD: { CAMP_GOLD_BASE: 12.5, CAMP_GOLD_PER_ERA: 2 } } }),
  );
  expect(campGold(rules, 1)).toBe(145);
});

test('WP-170-AC1 WORLD-120 WORLD-130: simulator overrides change camp placement and spawn delay', () => {
  const rules = loadRuleset((raw) =>
    applyOverrides(
      raw,
      constantOverrides(['WORLD.CAMP_NEAR_CITY_MAX=5', 'WORLD.BARB_FIRST_SPAWN_DELAY=7']),
    ),
  );
  const { state, ctx, units } = makeState(['gA' + 'g.'.repeat(19)], {
    rules,
    turn: 10,
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  state.world.nextCampTurn = 10;
  transact(state, ctx, [world], (tx) => world.roundSteps.barbarians(state, tx), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  expect(Object.values(state.world.camps)).toEqual([
    expect.objectContaining({ tile: 5, nextSpawnTurn: 17 }),
  ]);
});

test.each([
  ['WORLD', 'BARB_SPAWN_JITTER', -1],
  ['WORLD', 'BARB_SPAWN_JITTER', 0x1_0000_0000],
  ['WORLD', 'CAMP_CAP_LAND_PER_CAMP', 0],
  ['WORLD', 'CAMP_CAP_MAX', 1],
  ['WORLD', 'BARB_RANGED_EVERY', 0],
  ['WORLD', 'SACK_HP_PCT', 101],
  ['WORLD', 'VILLAGE_OPTIONS', 0],
  ['AIREWARDS', 'VILLAGE_GOLD_DIVISOR', 0],
  ['AIREWARDS', 'PILLAGE_FOOD_WEIGHT', -0.1],
  ['AIREWARDS', 'VILLAGE_SURPLUS_UNIT_PCT', 101],
])('WP-170-AC1 WP-170-AC4 ARCH-760: rejects invalid %s.%s=%s at load', (namespace, name, value) => {
  expect(() =>
    loadRuleset((raw) => applyOverrides(raw, constantOverrides([`${namespace}.${name}=${value}`]))),
  ).toThrow(`ERROR data/rules/constants/${namespace.toLowerCase()}.json /${name}/value:`);
});

test('WP-170-AC2 WP-170-AC3 TRADE-100 CITY-600: production and the AI quote use the same unit prices', () => {
  const rules = withRules(testRuleset(), {
    'units.json': { 'unit.trader': { cost: 45 }, 'unit.builder': { cost: 0.5 } },
  });
  const { state, ctx, tiles, units } = makeState(['gAg.gT'], {
    rules,
    units: { A: { owner: 0, type: 'unit.settler' }, T: { owner: 0, type: 'unit.trader' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = state.cities[state.map.tiles[tiles.A!]!.city!]!;
  expect(productionRemaining(state, rules, city, { kind: 'unit', id: 'unit.trader' })).toBe(550);
  const builder = { kind: 'unit', id: 'unit.builder' } as const;
  expect(unitProductionCost(state, rules, 0, builder.id)).toBe(10);
  expect(productionRemaining(state, rules, city, builder)).toBe(10);
  state.civs[0]!.buildersTrained = 2;
  expect(unitProductionCost(state, rules, 0, builder.id)).toBe(65);
  expect(productionRemaining(state, rules, city, builder)).toBe(65);
});

test('WP-170-AC4 ARCH-760 WORLD-540: village valuation follows the configured AI weights', () => {
  const gold = { type: 'ChooseVillageReward', civ: 0, reward: 'reward.gold' } as const;
  const faith = { type: 'ChooseVillageReward', civ: 0, reward: 'reward.faith' } as const;
  const choices = [
    { command: gold, preview: { kind: 'gold', amount: 500 } },
    { command: faith, preview: { kind: 'faith', amount: 150 } },
  ] as const;
  const order = [gold.reward, faith.reward];
  expect(chooseVillageReward(choices, testRuleset(), order, 1, false)).toBe(gold);
  const rules = loadRuleset((raw) =>
    applyOverrides(raw, { constants: { AIREWARDS: { VILLAGE_FAITH_DIVISOR: 5 } } }),
  );
  expect(chooseVillageReward(choices, rules, order, 1, false)).toBe(faith);
});
