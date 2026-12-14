import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-124g-AC1 WP-124g-AC2 WP-124g-AC3 ARCH-760: canonical world AI constants load and freeze in their specified units', () => {
  const rules = loadRuleset();
  expect(rules.constants.AIWORLD).toEqual({
    AI_PROPOSALS_PER_TURN: 2,
    WONDER_VALUE_A: 16,
    WONDER_VALUE_B: 10,
    WONDER_VALUE_C: 4,
    WONDER_MAX_TURNS: 25,
    PROJECT_FALLBACK_UTILITY: 2,
    TEMPLE_ENHANCE_BONUS: 4,
    FAITH_RESERVE_PCT: 10,
    FAITH_BANK_MAX: 5000,
    PROPHET_PATRON_MAX_MISSING: 10,
    INQUISITION_FOREIGN_PCT: 35,
    MISSIONARY_PER_CITIES: 4,
    GP_FOCUS_MULT: 150,
    GP_PATRON_VALUE_PCT: 150,
    GP_PATRON_GOLD_SHARE: 50,
    GP_RETIRE_PROMOTE_UNITS: 3,
    GP_RETIRE_REVOLT_TURNS: 5,
    DOF_HOLD_TURNS: 5,
    DOF_COOLDOWN: 20,
    JOINT_WAR_COOLDOWN: 20,
    GIFT_INCOME_MULT: 2,
    GIFT_COOLDOWN: 30,
    PEACE_OFFER_COOLDOWN: 5,
    PEACE_LOSING_SCORE: -20,
    STALEMATE_TURNS: 10,
    ENVOY_SCORE_FIRST: 10,
    ENVOY_SCORE_TIER_3: 6,
    ENVOY_SCORE_TIER_6: 5,
    ENVOY_SCORE_SUZERAIN: 8,
    ENVOY_SCORE_CONTEST: 4,
    ENVOY_SCORE_FAR: -3,
    ENVOY_FOCUS_MULT: 150,
    LEVY_RANGE: 10,
    BARB_PILLAGE_HP: 50,
    RAIDER_RANGE: 6,
  });
  expect(testRuleset().constants.AIWORLD).toEqual(rules.constants.AIWORLD);
  expect(testRuleset().hash).toBe(rules.hash);
});
