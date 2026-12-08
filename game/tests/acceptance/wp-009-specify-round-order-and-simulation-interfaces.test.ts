import { expect, test } from 'vitest';
import { ROUND_STEPS } from '#rules/_generated/registry.ts';
import { CURRENT_SCHEMA_VERSION } from '#rules/state/version.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-009-AC1 WP-009-AC2 WP-009-AC4 WP-009-AC5 WP-009-AC6 ARCH-500 ARCH-570 ARCH-690: registry follows Table 3.11 and spectator fixtures begin in AI phase', () => {
  const expected =
    'begin yields deals gold growth production research culture borders faith religionSpread greatPeople loyalty trade cityStates barbarians units cityDefense warWeariness diplomacy eras victory history log advance'.split(
      ' ',
    );
  expect(Object.keys(ROUND_STEPS)).toEqual(expected);
  expect(CURRENT_SCHEMA_VERSION).toBe(1);
  const fixture = () =>
    makeState(['g.'], { civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea' }] }).state.meta;
  expect(fixture()).toMatchObject({
    phase: 'ai',
    turn: 1,
    activeCiv: 0,
    schemaVersion: CURRENT_SCHEMA_VERSION,
  });
  expect(fixture()).toEqual(fixture());
});
