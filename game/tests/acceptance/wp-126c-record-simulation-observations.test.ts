import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { runGame } from '#tools/sim/game.ts';
import { siegeTracker } from '#tools/sim/siege.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-126c-AC1 WP-126c-AC3 TEST-470 TEST-480: the same seed emits the same game and turn-one probes', async () => {
  const rules = loadRuleset();
  const run = () =>
    runGame(
      rules,
      {
        seed: 'wp126-probes',
        size: 'small',
        maxTurns: 1,
        checkInvariants: 'round',
      },
      0,
      'fixture',
      'artifacts',
    );
  const { game } = await run();
  expect(game.outcome).toBe('timeout');
  expect(game.majors.map(({ probes }) => probes[0])).toEqual([
    expect.objectContaining({
      id: 'P1',
      scheduled: 1,
      cost: 300,
      turn: 1,
      nominalTurns: expect.any(Number),
    }),
    expect.objectContaining({
      id: 'P1',
      scheduled: 1,
      cost: 300,
      turn: 1,
      nominalTurns: expect.any(Number),
    }),
  ]);
  expect((await run()).game).toEqual(game);
}, 30_000);

test('WP-126c-AC2 WP-126c-AC4 TEST-470 scenario 16: successful siege excludes reassigned units and failed operations', () => {
  const tracker = siegeTracker();
  const operation = {
    kind: 'siege',
    stage: 'siege',
    target: 1,
    targetCity: 42,
    units: [11, 12],
    rally: 0,
    started: 79,
    startPower: 20,
    lastProgressTurn: 80,
  } as const;
  const killed = (unit: number): GameEvent => ({
    type: 'UnitRemoved',
    turn: 84,
    seq: 0,
    seenBy: [0],
    unit,
    owner: 0,
    unitType: 'unit.warrior',
    tile: 1,
    cause: 'killed',
    by: 1,
  });
  tracker.observe(0, 80, { ...operation, units: [11, 12] });
  tracker.observe(0, 82, { ...operation, units: [11] });
  tracker.event(killed(11));
  tracker.event(killed(12));
  tracker.event({
    type: 'CityTransferred',
    turn: 86,
    seq: 1,
    seenBy: [0],
    city: 42,
    from: 1,
    to: 0,
    how: 'captured',
    originalCapital: false,
  });
  tracker.observe(0, 120, { ...operation, started: 119, targetCity: 43, units: [13] });
  tracker.observe(0, 131, null);
  expect(tracker.sieges.map(({ length, lost }) => [length, lost])).toEqual([
    [6, 1],
    [null, 0],
  ]);
});
