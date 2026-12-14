import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-124o-AC1 WP-124o-AC2 WP-124o-AC3 ARCH-760 AI-820 AI-840: canonical treaty proposal thresholds load and freeze', () => {
  const authored = loadRuleset();
  const frozen = testRuleset();
  const expected = { DOF_PROPOSE: 30, PACT_PROPOSE: 30, ALLIANCE_PROPOSE: 50 };
  expect(authored.constants.DIP).toMatchObject(expected);
  expect(authored.constants.DIP).toMatchObject({
    DOF_ACCEPT: 20,
    PACT_ACCEPT: 30,
    ALLIANCE_ACCEPT: 40,
  });
  expect(frozen.constants.DIP).toMatchObject(expected);
  expect(frozen.hash).toBe(authored.hash);
});
