import { expect, test } from 'vitest';
import { deferredEffects, effectAppliers } from '#rules/effects/_generated/kinds.ts';

test('WP-118a-AC1 WP-118a-AC2 WP-118a-AC3 DIST-850 DIST-860: register grant and Fort effect envelopes', () => {
  expect(deferredEffects.grant).toBeUndefined();
  expect(deferredEffects['tile.fort']).toBeUndefined();
  expect(effectAppliers.grant({ kind: 'builderCharges', amount: 1 }, 'builderCharges')).toBe(true);
  expect(effectAppliers.grant({ freePolicy: 1 }, 'builderCharges')).toBe(false);
  expect(effectAppliers['tile.fort'](4, 4)).toBe(true);
  expect(effectAppliers['tile.fort'](4, 5)).toBe(false);
  expect(effectAppliers['tile.fort'](undefined, 4)).toBe(false);
});
