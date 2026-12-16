import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-167-AC1 WP-167-AC2 WP-167-AC3 TEST-490 ARCH-940 TEST-210: register the authored policy cohorts and keep the fixtures in sync', () => {
  const rules = loadRuleset();
  expect(rules.constants.WATCH).toMatchObject({
    POLICY_TALL_CITY_COUNT: 4,
    POLICY_WIDE_CITY_COUNT_MIN: 8,
    POLICY_WIDE_CITY_COUNT_MAX: 9,
    POLICY_TALL_WIDE_MAX_GAP_TURNS: 10,
    POLICY_FREE_MAX_GAP_TURNS: 10,
  });
  expect(testRuleset().hash).toBe(rules.hash);
  const fixture = JSON.parse(
    readFileSync(new URL('../fixtures/states/art-calibration.json', import.meta.url), 'utf8'),
  );
  expect(fixture.meta.rulesetHash).toBe(rules.hash);
});
