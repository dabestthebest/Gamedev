import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { hashState } from '#rules/api.ts';
import type { GameSetup } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

const setup: GameSetup = {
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
  religionLimit: 'standard',
  startQuality: 'balanced',
  victories: { domination: true, science: true, culture: true },
  flags: {},
};

test('WP-165-AC1 WP-165-AC4 WP-165-AC5 ARCH-510 ARCH-520 ART-925: audio gets one immutable delivery per applied command without changing replay state', async () => {
  const rules = testRuleset();
  const control = createController(setup, rules);
  const game = createController(setup, rules);
  const end = { type: 'EndTurn', civ: 0, force: true } as const;
  const expected = control.dispatch(end);
  const received = await game.dispatchAsync(end, { includeDeliveries: true });
  expect(received.ok && 'deliveries' in received && expected.ok).toBe(true);
  if (!received.ok || !('deliveries' in received) || !received.deliveries || !expected.ok)
    throw new Error('Expected both dispatches to succeed and audio deliveries to be present');
  expect(received.deliveries.length).toBeGreaterThan(2);
  expect(received.deliveries[0]?.some(({ type }) => type === 'TurnStarted')).toBe(false);
  expect(received.deliveries.at(-1)?.some(({ type }) => type === 'TurnStarted')).toBe(true);
  expect(Object.isFrozen(received.deliveries)).toBe(true);
  expect(received.deliveries.every(Object.isFrozen)).toBe(true);
  expect(received.deliveries.flat()).toEqual(received.events);
  expect(received.events).toEqual(expected.events);
  expect(hashState(game.state)).toBe(hashState(control.state));
  expect(game.commandLog('test')).toEqual(control.commandLog('test'));
});

test('WP-165-AC6 ARCH-510 ART-925: rejected commands have no read-only delivery and do not change state', async () => {
  const game = createController(setup, testRuleset());
  const before = hashState(game.state);
  const result = await game.dispatchAsync(
    { type: 'EndTurn', civ: 1, force: false },
    { includeDeliveries: true },
  );
  expect(result).toMatchObject({ ok: false, deliveries: [] });
  expect(hashState(game.state)).toBe(before);
});
