import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-126w-AC1 WP-126w-AC2 WP-126w-AC3 TEST-490 ARCH-940 TEST-210: authored and frozen rules register the Missionary flip warning floor', () => {
  const rules = loadRuleset();
  expect(rules.constants.WATCH?.MISSIONARY_FLIP_MIN_PCT).toBe(50);
  expect(testRuleset().hash).toBe(rules.hash);
  const fixture = JSON.parse(
    readFileSync(new URL('../fixtures/states/art-calibration.json', import.meta.url), 'utf8'),
  );
  expect(fixture.meta.rulesetHash).toBe(rules.hash);
});
