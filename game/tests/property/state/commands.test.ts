import fc from 'fast-check';
import { expect, test } from 'vitest';
import {
  applyCommand,
  checkInvariants,
  createContext,
  createGame,
  legalCommands,
  tileYield,
  validateCommand,
} from '#rules/api.ts';
import type { GameSetup } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

const nightly = process.env.PROP_NIGHTLY === '1';
const setup: GameSetup = {
  seed: 'fx-early',
  mapSize: 'mapsize.medium',
  mapType: 'maptype.continents',
  difficulty: 'diff.prince',
  players: [
    { civType: 'civ.rome', human: false },
    { civType: 'civ.korea', human: false },
    { civType: 'civ.egypt', human: false },
    { civType: 'civ.greece', human: false },
  ],
  cityStateCount: 0,
  barbarians: 'off',
  villages: true,
  victories: { domination: true, science: true, culture: true },
  religionLimit: 'standard',
  startQuality: 'balanced',
  flags: {},
};

test('WP-008-AC5 TEST-280: generated legal commands preserve the spectator state and tile breakdown totals', () => {
  const rules = testRuleset();
  const options = { allowDebug: false, checkInvariants: true };
  const initialContext = createContext(rules, options);
  const initial = createGame(setup, initialContext).state;
  fc.assert(
    fc.property(fc.array(fc.nat(), { minLength: 1, maxLength: nightly ? 200 : 100 }), (choices) => {
      const ctx = createContext(rules, options);
      const state = structuredClone(initial);
      ctx.cache.rev = initialContext.cache.rev;
      ctx.cache.visible = structuredClone(initialContext.cache.visible);
      for (const index of choices) {
        const civ = state.meta.activeCiv;
        expect(state.meta.phase).toBe('ai');
        const legal = legalCommands(state, civ, ctx);
        expect(legal.length).toBeGreaterThan(0);
        const command = legal[index % legal.length]!;
        expect(validateCommand(state, command, ctx).ok).toBe(true);
        expect(applyCommand(state, command, ctx).ok).toBe(true);
        expect(checkInvariants(state, ctx)).toEqual([]);
      }
      for (const index of state.map.starts) {
        const yields = tileYield(state, ctx, index, state.meta.activeCiv);
        for (const { total, parts } of Object.values(yields))
          expect(parts.reduce((sum, { value }) => sum + value, 0)).toBe(total);
      }
    }),
    { seed: 20261130, numRuns: nightly ? 50 : 20 },
  );
});
