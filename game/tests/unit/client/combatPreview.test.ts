import { expect, test } from 'vitest';
import { unitAttacks } from '#client/ui/combatPreview.ts';

test('WP-027-AC1 UI-310 UI-330: preview only uses legal attacks of the selected unit', () => {
  const attack = { type: 'RangedAttack', civ: 0, unit: 1, target: 3 } as const;
  const legal = [attack, { ...attack, unit: 2 }];
  expect(unitAttacks(legal, null)).toEqual([]);
  expect(unitAttacks(legal, 1)).toEqual([attack]);
});
