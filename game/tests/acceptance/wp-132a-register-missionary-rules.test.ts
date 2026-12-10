import { expect, test } from 'vitest';
import { effectAppliers, deferredEffects } from '#rules/effects/_generated/kinds.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-132a-AC1 WP-132a-AC2 WP-132a-AC3 REL-610 REL-620 REL-630 REL-660 REL-670 REL-710: register religious action constants and the cap effect', () => {
  const { ctx } = makeState(['g.']);
  expect(ctx.rules.constants.REL).toMatchObject({
    MISSIONARY_BASE_FAITH: 1200,
    MISSIONARY_FAITH_PER_ERA: 300,
    MISSIONARY_CHARGES: 2,
    MISSIONARY_CAP: 2,
    MISSIONARY_SPREAD: 400,
    MISSIONARY_REDUCE_PCT: 25,
    RELIGIOUS_DISCOUNT_FLOOR: -50,
    MISSIONARY_ATTRITION_PCT: 25,
    INQUISITION_KEEP_PCT: 25,
    INQUISITION_COOLDOWN_TURNS: 10,
    INQUISITION_IMMUNITY_TURNS: 10,
  });
  expect(deferredEffects['unitCap.flat']).toBeUndefined();
  expect(effectAppliers['unitCap.flat'](1)).toBe(1);
});
