import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-070c-AC1 WP-070c-AC4 ARCH-170 ARCH-770: the manifest registers and freezes the automation constants once', () => {
  const manifest = readFileSync(new URL('../../data/rules/manifest.json', import.meta.url), 'utf8');
  const { files } = JSON.parse(manifest) as { files: string[] };
  expect(files.filter((name) => name === 'constants/ai.json')).toEqual(['constants/ai.json']);
  expect(files.slice(-2)).toEqual(['constants/tile.json', 'constants/ai.json']);
  expect(testRuleset().hash).toBe(loadRuleset().hash);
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
  });
});

test('WP-070c-AC3 ARCH-730: reject duplicate automation constants registrations', () => {
  expect(() =>
    buildRuleset({
      'manifest.json': { version: '0.1.0', files: ['constants/ai.json', 'constants/ai.json'] },
      'constants/ai.json': {},
    }),
  ).toThrow(/duplicate items/);
});
