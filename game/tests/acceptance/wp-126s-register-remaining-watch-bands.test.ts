import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { loadRuleset } from '#tools/validate-data.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-126s-AC1 WP-126s-AC2 WP-126s-AC3 TEST-490: watch bands match the authored plan and frozen fixtures', () => {
  const rules = loadRuleset();
  const frozen = testRuleset();
  expect(rules.constants.BALANCE).toMatchObject({
    MAINLAND_B_FIRST_CITY_MIN_TURN: 110,
    MAINLAND_B_FIRST_CITY_MAX_TURN: 140,
    CIV_VICTORY_MEDIAN_MIN_TURN: 160,
    CIV_VICTORY_MEDIAN_MAX_TURN: 185,
    ANCIENT_SCORE_MEDIAN_MIN: 15,
    ANCIENT_SCORE_MEDIAN_MAX: 18,
    ERA_MAX_LENGTH_ENDINGS_MAX_PCT: 10,
  });
  expect(frozen.constants.BALANCE).toEqual(rules.constants.BALANCE);
  expect(frozen.hash).toBe(rules.hash);
  const fixture = JSON.parse(
    readFileSync(new URL('../fixtures/states/art-calibration.json', import.meta.url), 'utf8'),
  );
  expect(fixture.meta.rulesetHash).toBe(rules.hash);
});
