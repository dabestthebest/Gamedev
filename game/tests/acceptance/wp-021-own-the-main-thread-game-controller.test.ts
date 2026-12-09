import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-021-AC1 ARCH-140: controller dispatches a founding and returns after the rival turn', () => {
  const ctl = createController(
    {
      seed: '42',
      mapSize: 'mapsize.small',
      mapType: 'maptype.continents',
      difficulty: 'diff.prince',
      players: [
        { civType: 'civ.rome', human: true },
        { civType: 'civ.korea', human: false },
      ],
      cityStateCount: 0,
      barbarians: 'off',
      villages: false,
      victories: { domination: true, science: true, culture: true },
      religionLimit: 'standard',
      startQuality: 'balanced',
      flags: {},
    },
    testRuleset(),
  );
  const found = ctl.legal().find((action) => action.type === 'FoundCity')!;
  expect(ctl.dispatch(found).ok).toBe(true);
  expect(ctl.dispatch({ type: 'EndTurn', civ: ctl.human, force: true }).ok).toBe(true);
  expect(ctl.state.meta).toMatchObject({ turn: 2, phase: 'player', activeCiv: 0 });
  expect(Object.values(ctl.state.cities).map(({ owner }) => owner)).toEqual([0, 1]);
});
