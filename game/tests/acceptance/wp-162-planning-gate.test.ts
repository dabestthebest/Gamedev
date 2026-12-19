import { expect, test, vi } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { runGame } from '#tools/sim/game.ts';

let clock = 0;
vi.mock('#host/syncAIHost.ts', async (original) => {
  const host = await original<typeof import('#host/syncAIHost.ts')>();
  return {
    ...host,
    planBatch(...args: Parameters<typeof host.planBatch>) {
      const [state] = args;
      if (state.civs[state.meta.activeCiv]?.kind !== 'major') clock += 12;
      return host.planBatch(...args);
    },
  };
});
vi.mock('#rules/turn/order.ts', async (original) => {
  const order = await original<typeof import('#rules/turn/order.ts')>();
  return {
    ...order,
    processRound(
      ...[state, ctx, systems, handlers, scratch, start]: Parameters<typeof order.processRound>
    ) {
      return order.processRound(
        state,
        ctx,
        systems,
        {
          ...handlers,
          barbarians: (...args) => {
            clock += 100;
            handlers.barbarians?.(...args);
          },
        },
        scratch,
        start,
      );
    },
  };
});

test('WP-162-AC2 TEST-520 N22: minor planning excludes the simulated round boundary', async () => {
  const now = vi.spyOn(performance, 'now').mockImplementation(() => clock);
  try {
    const { game, timing } = await runGame(
      testRuleset(),
      { gate: 'nightly', seed: '1', size: 'small', civs: 2, maxTurns: 1, checkInvariants: 'off' },
      0,
      'fixture',
      '',
    );
    expect(game).toMatchObject({ outcome: 'timeout', error: null });
    expect(timing.minor).toEqual([24]);
    expect(timing.phase[0]).toBeGreaterThan(100);
  } finally {
    now.mockRestore();
  }
});
