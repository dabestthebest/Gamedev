import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-124e-AC1 WP-124e-AC2 WP-124e-AC3 ARCH-760 AI-720: authored and frozen AI constants match', () => {
  const expected = { BELIEF_HORIZON: 30, BELIEF_FOCUS_MULT: 150 };
  expect(loadRuleset().constants.AI).toMatchObject(expected);
  expect(testRuleset().constants.AI).toMatchObject(expected);
});
