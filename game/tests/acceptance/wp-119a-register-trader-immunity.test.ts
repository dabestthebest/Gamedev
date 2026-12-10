import { expect, test } from 'vitest';
import { deferredOwners } from '#rules/culture/availability.ts';
import { effectAppliers } from '#rules/effects/_generated/kinds.ts';
import type { Effect } from '#rules/effects/types.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-119a-AC1 WP-119a-AC2 WP-119a-AC3 TRADE-730: Caravan Guilds is live and immunity respects territory', () => {
  const { effects } = testRuleset().records['pol.commerce_caravan_guilds']!;
  expect(deferredOwners(effects as Effect[], [])).toEqual([]);
  const immune = effectAppliers['tradeRoute.plunderImmune'];
  expect(immune('ownTerritory', false)).toBe(false);
  expect(immune('ownTerritory', true)).toBe(true);
  expect(immune('everywhere', false)).toBe(true);
  expect(immune(undefined, false)).toBe(true);
});
