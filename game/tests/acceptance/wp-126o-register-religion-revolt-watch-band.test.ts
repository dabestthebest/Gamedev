import { expect, test } from 'vitest';
import { loadRuleset } from '#tools/validate-data.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { readFileSync } from 'node:fs';

test('WP-126o-AC1 WP-126o-AC2 WP-126o-AC3 TEST-490: the religion-tipped revolt watch uses the authored and frozen 10% band', () => {
  const authored = loadRuleset();
  const frozen = testRuleset();
  for (const rules of [authored, frozen])
    expect(rules.constants.LOY?.RELIGION_TIPPED_REVOLT_MAX_PCT).toBe(10);
  expect(authored.hash).toBe(frozen.hash);
  const fixture = JSON.parse(
    readFileSync(new URL('../fixtures/states/art-calibration.json', import.meta.url), 'utf8'),
  );
  expect(fixture.meta.rulesetHash).toBe(frozen.hash);
});
