import { conditionEvaluators, effectAppliers } from '#rules/effects/_generated/kinds.ts';
import { expect, test } from 'vitest';

test('WP-133a-AC1 WP-133a-AC2 WP-133a-AC3 REL-820 REL-830 REL-910 REL-420: faith permission and building and combat belief conditions are registered', () => {
  expect(effectAppliers['purchase.allow']('bld.shrine', 'dist.holy_site', ['bld.shrine'], [])).toBe(
    true,
  );
  expect(effectAppliers['purchase.allow']('bld.library', 'dist.campus', [], ['dist.campus'])).toBe(
    true,
  );
  expect(effectAppliers['purchase.allow']('bld.library', 'dist.campus', ['bld.shrine'], [])).toBe(
    false,
  );
  expect(
    conditionEvaluators['city.hasActiveBuilding']({ building: 'bld.shrine' }, ['bld.shrine']),
  ).toBe(true);
  expect(
    conditionEvaluators['tile.followsOwnReligion'](
      'religion.buddhism',
      'religion.buddhism',
      1,
      [0, 1],
    ),
  ).toBe(true);
  expect(
    conditionEvaluators['tile.followsOwnReligion'](
      'religion.buddhism',
      'religion.buddhism',
      2,
      [0, 1],
    ),
  ).toBe(false);
  expect(
    conditionEvaluators['combat.targetFollowsOwnReligion'](
      'religion.buddhism',
      'religion.buddhism',
      1,
      0,
    ),
  ).toBe(true);
  expect(
    conditionEvaluators['combat.targetFollowsOwnReligion']('religion.buddhism', null, 1, 0),
  ).toBe(false);
});
