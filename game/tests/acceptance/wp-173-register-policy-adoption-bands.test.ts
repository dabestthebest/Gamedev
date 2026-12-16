import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { rulesetSnapshotFile } from '#tools/golden.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-173-AC1 WP-173-AC2 WP-173-AC3 TEST-100 TEST-140 TEST-490 POL-320 POL-570: shipped rules snapshot the authored bands without repinning mechanics', () => {
  const bands = {
    POLICY_TREE_SHARE_MIN_PCT: 8,
    POLICY_TREE_SHARE_MAX_PCT: 30,
    LEGALISM_MONUMENTS_MIN: 2,
    LEGALISM_MONUMENTS_MAX: 3,
  };
  expect(loadRuleset().constants.WATCH).toMatchObject(bands);
  expect(JSON.parse(readFileSync(rulesetSnapshotFile, 'utf8')).constants.WATCH).toMatchObject(
    bands,
  );
  const calibration = JSON.parse(
    readFileSync(new URL('../fixtures/states/art-calibration.json', import.meta.url), 'utf8'),
  );
  expect(calibration.meta.rulesetHash).toBe(testRuleset().hash);
});
