import { expect, test } from 'vitest';
import { loadRuleset } from '#tools/validate-data.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { readFileSync } from 'node:fs';

test('WP-126i-AC1 WP-126i-AC2 WP-126i-AC3 TEST-490: watch bands match in authored and frozen rules', () => {
  const authored = loadRuleset();
  const frozen = testRuleset();
  for (const { constants } of [authored, frozen]) {
    expect(constants.LOY?.CAPTURE_RETENTION_TURNS).toBe(20);
    expect(constants.LOY?.CAPTURE_RETENTION_MIN_PCT).toBe(80);
    expect(constants.REL?.FOUNDER_YIELD_MAX_PCT).toBe(15);
    expect(constants.REL?.BELIEF_PICK_RATE_MIN_PCT).toBe(2);
    expect(constants.REL?.BELIEF_PICK_RATE_MAX_PCT).toBe(40);
  }
  expect(frozen.hash).toBe(authored.hash);
  const fixture = JSON.parse(
    readFileSync(new URL('../fixtures/states/art-calibration.json', import.meta.url), 'utf8'),
  );
  expect(fixture.meta.rulesetHash).toBe(frozen.hash);
});
