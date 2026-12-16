import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-114a-AC1 ARCH-760 REL-220: the GP namespace loads canonical whole-point costs', () => {
  const { GP } = loadRuleset().constants;
  expect(GP).toMatchObject({
    PROPHET_COST_FIRST: 20,
    PROPHET_COST_BASE: 30,
    PROPHET_COST_STEP: 15,
  });
});

test('WP-114a-AC2 ARCH-760 REL-230: the prophet cutoff is the Renaissance era index', () => {
  const rules = loadRuleset();
  expect(rules.constants.GP?.PROPHET_LAST_WORLD_ERA).toBe(3);
  expect(rules.constants.GP?.PROPHET_LAST_WORLD_ERA).toBe(
    rules.records['era.renaissance']?.eraIndex,
  );
});

test('WP-114a-AC3 ARCH-760 REL-220: the frozen ruleset loads its pinned GP namespace', () => {
  expect(testRuleset().constants.GP).toMatchObject({
    PROPHET_COST_FIRST: 20,
    PROPHET_COST_BASE: 30,
    PROPHET_COST_STEP: 15,
    PROPHET_LAST_WORLD_ERA: 3,
  });
});
