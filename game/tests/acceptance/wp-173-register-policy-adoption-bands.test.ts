import { expect, test } from 'vitest';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-173-AC1 TEST-490 POL-320 POL-570: shipped rules register the authored policy watch bands', () => {
  expect(loadRuleset().constants.WATCH).toMatchObject({
    POLICY_TREE_SHARE_MIN_PCT: 8,
    POLICY_TREE_SHARE_MAX_PCT: 30,
    LEGALISM_MONUMENTS_MIN: 2,
    LEGALISM_MONUMENTS_MAX: 3,
  });
});
