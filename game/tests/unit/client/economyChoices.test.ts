import { expect, test } from 'vitest';
import { cityChoices, contentLabel } from '#client/ui/economyChoices.ts';
import type { Command } from '#rules/api.ts';

test('WP-028-AC1 UI-450 UI-460: production choices stay scoped to the expanded city', () => {
  const order: Command = {
    type: 'SetQueue',
    civ: 0,
    city: 1,
    items: [{ kind: 'unit', id: 'unit.warrior' }],
    repeat: false,
  };
  expect(cityChoices([order, { ...order, city: 2 }], 1)).toEqual([order]);
  expect(contentLabel('tech.animal_husbandry')).toBe('Animal Husbandry');
});
