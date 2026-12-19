import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-070c-AC1 WP-070c-AC4 ARCH-170 ARCH-770: the manifest registers and freezes the automation constants once', () => {
  const manifest = readFileSync(new URL('../../data/rules/manifest.json', import.meta.url), 'utf8');
  const { files } = JSON.parse(manifest) as { files: string[] };
  expect(files.filter((name) => name === 'constants/ai.json')).toEqual(['constants/ai.json']);
  expect(
    files.slice(files.indexOf('constants/tile.json'), files.indexOf('constants/dist.json') + 1),
  ).toEqual([
    'constants/tile.json',
    'constants/ai.json',
    'constants/arch.json',
    'constants/city.json',
    'constants/dist.json',
  ]);
  expect(testRuleset().constants.AI).toHaveProperty('BUILDER_VALUE');
});

test('WP-070c-AC2 WP-070c-AC5 WP-070c-AC6 ARCH-730 ARCH-760 AI-330 AI-380 AI-410 AI-740 TILE-680: automation weights load in exact units', () => {
  const { constants } = loadRuleset();
  expect(constants.TILE).toMatchObject({ AUTOMATION_SEARCH_RADIUS: 6 });
  expect(constants.AI).toEqual({
    AI_PURCHASES_PER_TURN: 2,
    BUILDER_JOBS_PER_BUILDER: 3,
    BUILDER_VALUE: 12,
    BUILDER_DISTANCE_COST: 5,
    BUILDER_ROAD_SCORE: 3,
    BUILDER_LUXURY_BONUS: 5,
    BUILDER_STRATEGIC_BONUS: 5,
    HOUSING_JOB_BONUS: 3,
    AMENITY_JOB_BONUS: 5,
    EUREKA_BUILD_BONUS: 3,
    SCOUT_REVEAL_W: 2,
    SCOUT_DANGER_W: 5,
    SCOUT_VILLAGE_RADIUS: 4,
    SCOUT_RETIRE_TURN: 60,
    GOLD_RESERVE_BASE: 40,
    GOLD_RESERVE_PER_ERA: 15,
    ROUTE_W_GOLD: 100,
    ROUTE_W_FOOD: 100,
    ROUTE_W_PRODUCTION: 150,
    ROUTE_W_SCIENCE: 150,
    ROUTE_W_CULTURE: 150,
    ROUTE_W_FAITH: 75,
    ROUTE_W_FOOD_SMALL: 150,
    ROUTE_SMALL_CITY_POP: 4,
    ROUTE_FOCUS_MULT: 150,
    ROUTE_SWITCH_PCT: 125,
    ROUTE_NO_ROAD_BONUS: 3,
    ROUTE_FRIEND_BONUS: 2,
    ROUTE_CAMP_PENALTY: 5,
    ROUTE_WAR_HORIZON: 10,
    QUEST_BONUS: 8,
    BALANCED_W_FOOD: 150,
    BALANCED_W_PRODUCTION: 100,
    BALANCED_W_GOLD: 100,
    BALANCED_W_SCIENCE: 100,
    BALANCED_W_CULTURE: 100,
    BALANCED_W_FAITH: 50,
    HOUSING_VALUE_TIGHT: 4,
    HOUSING_VALUE_LOOSE: 1,
    LUMP_TURNS: 20,
    AMENITY_VALUE: 6,
    GPP_VALUE: 5,
    BELIEF_FOCUS_MULT: 150,
    BELIEF_HORIZON: 30,
    PROMOTE_HEAL_HP: 60,
    ATTACK_MIN_SCORE: 30,
    BUILDER_RETREAT_RADIUS: 2,
    BUILDER_WORKED_BONUS: 2,
    BUILDER_ROAD_RADIUS: 8,
    LEGION_BORDER_RADIUS: 2,
    LEGION_FORT_SPACING: 3,
    SCOUT_HILLS_BONUS: 1,
    SCOUT_TARGET: 1,
    SCOUT_TARGET_LARGE: 2,
    SCOUT_NAVAL_TARGET: 1,
    MIL_CAP_MAX: 25,
    MIL_CAP_BASE: 4,
    MIL_CAP_PER_CITY: 2,
    MIL_VALUE: 8,
    ROUTE_CAMP_RADIUS: 2,
    POLICY_FOCUS_BONUS: 3,
    POLICY_FINISH_BONUS: 2,
    POLICY_SWITCH_MARGIN: 3,
    DEFICIT_DISBAND_MIN_TURNS: 1,
    MIL_RESERVE_PER_CITY_PCT: 50,
    TILE_BUY_UPKEEP_TURNS: 10,
    PURCHASE_MIN_TURNS: 3,
    QUEST_MAX_TURNS: 10,
    MIL_DOMINATION_MULT: 150,
  });
  expect(constants.ARCH).toEqual({ MAX_QUEUE_ITEMS: 5 });
  expect(constants.CITY).toEqual({
    CLAIM_RADIUS: 4,
    FAITH_PER_PRODUCTION: 2,
    WORK_RADIUS: 3,
    CITY_MIN_DISTANCE: 4,
    FOOD_PER_CITIZEN: 20,
    SETTLER_MIN_POP: 2,
    SETTLER_POP_COST: 1,
    HOUSING_FRESH_WATER: 5,
    HOUSING_COASTAL: 3,
    HOUSING_NO_WATER: 2,
    HOUSING_CAPPED_BAND: 3,
    AMENITY_FREE: 1,
    LUXURY_AMENITY: 1,
    LUXURY_CITIES: 4,
    GOLD_PER_PRODUCTION: 4,
  });
  expect(constants.DIST?.DIST_PLACE_RADIUS).toBe(3);
});

test('WP-070c-AC3 ARCH-730: reject duplicate automation constants registrations', () => {
  expect(() =>
    buildRuleset({
      'manifest.json': { version: '0.1.0', files: ['constants/ai.json', 'constants/ai.json'] },
      'constants/ai.json': {},
    }),
  ).toThrow(/duplicate items/);
});
