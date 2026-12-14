import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-126a-AC1 WP-126a-AC2 WP-126a-AC3 ARCH-760 MAP-900 TEST-480 TEST-490 TEST-750: authored and frozen rules expose the planned defaults', () => {
  const authored = loadRuleset();
  for (const rules of [authored, testRuleset()]) {
    expect(rules.constants.MAP).toEqual({
      MAPGEN_P99_MS: 1500,
      MAPCHECK_PASS_PCT: 99,
      MAPCHECK_MEAN_ATTEMPTS: 4,
      MAPCHECK_P99_ATTEMPTS: 20,
      MAPCHECK_SLOT0_PCT: 3,
      MAPCHECK_UNFAIR_NW_PER_100: 50,
      NW_FAIR_GAP: 4,
    });
    expect(rules.constants.BALANCE).toEqual({ DELTA_WARN_TURNS: 5, PROBE_MAX_DELAY_TURNS: 4 });
    expect(rules.hash).toBe(authored.hash);
  }
});
