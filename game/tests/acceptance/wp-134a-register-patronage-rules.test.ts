import { expect, test } from 'vitest';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-134a-AC1 WP-134a-AC2 WP-134a-AC3 GP-420 GP-470: patronage rules are registered', () => {
  const { ctx } = makeState(['g.']);
  expect(ctx.rules.constants.GP).toMatchObject({
    PATRONAGE_GOLD_BASE: 80,
    PATRONAGE_GOLD_PER_POINT: 15,
    PATRONAGE_FAITH_BASE: 60,
    PATRONAGE_FAITH_PER_POINT: 10,
  });
  expect(effectAppliers['greatPerson.reserveLastProphet']()).toBe(true);
});
