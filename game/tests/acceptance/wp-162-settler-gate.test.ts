import { expect, test, vi } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { runGame } from '#tools/sim/game.ts';

vi.mock('#tools/lib/drive.ts', () => ({
  playRounds: (async (state, ctx, options) => {
    const dispatch = (command: Parameters<typeof applyCommand>[1]) => {
      const result = applyCommand(state, command, ctx);
      if (!result.ok) throw new Error(result.reason);
      options?.onCommand?.(command, state, result.events);
    };
    const settler = Object.values(state.units).find(
      ({ owner, type }) => owner === 0 && type === 'unit.settler',
    )!;
    dispatch({ type: 'FoundCity', civ: 0, unit: settler.id });
    state.civs[0]!.gold = 100_000;
    state.cities[state.civs[0]!.capital!]!.population = 3;
    dispatch({
      type: 'PurchaseItem',
      civ: 0,
      city: state.civs[0]!.capital!,
      item: { kind: 'unit', id: 'unit.settler' },
      currency: 'gold',
    });
  }) satisfies typeof import('#tools/lib/drive.ts').playRounds,
}));

test('WP-162-AC2 TEST-520 N21: purchases count in the denominator but starting Settlers do not', async () => {
  const { game } = await runGame(
    testRuleset(),
    { seed: '1', size: 'small', civs: 2, maxTurns: 1, checkInvariants: 'off' },
    0,
    'fixture',
    '',
  );
  expect(game.error).toBeNull();
  expect(game.gateMetrics.settlersBuilt).toBe(1);
});
