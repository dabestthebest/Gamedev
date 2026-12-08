import { expect, test } from 'vitest';
import {
  applyCommand,
  checkInvariants,
  createContext,
  createGame,
  fogState,
  hashState,
} from '#rules/api.ts';
import type { GameSetup } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-020-AC1 WP-020-AC2 WP-020-AC6 VIC-110 VIC-250 VIC-270 T8: generated game handles blocked and forced turns', () => {
  const setup: GameSetup = {
    seed: 'm0-foundation',
    mapSize: 'mapsize.small',
    mapType: 'maptype.continents',
    difficulty: 'diff.prince',
    players: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea', human: false },
    ],
    cityStateCount: 0,
    barbarians: 'off',
    villages: true,
    victories: { domination: true, science: true, culture: true },
    religionLimit: 'standard',
    startQuality: 'balanced',
    flags: {},
  };
  const ctx = createContext(testRuleset(), { allowDebug: false, checkInvariants: true });
  const { state } = createGame(setup, ctx);
  expect(hashState(state)).toBe(hashState(createGame(setup, createContext(ctx.rules)).state));
  expect(state.log.entries.map((event) => event.type)).toEqual(['GameCreated']);
  expect(fogState(state, ctx, 0, state.map.starts[0]!)).toBe('visible');
  expect(fogState(state, ctx, 0, state.map.starts[1]!)).toBe('unexplored');
  expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: false }, ctx)).toEqual({
    ok: false,
    reason: 'ERR_TURN_BLOCKED',
    params: { kind: 'chooseResearch' },
  });
  const settler = Object.values(state.units).find(
    (unit) => unit.owner === 0 && unit.type === 'unit.settler',
  )!;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: settler.id }, ctx).ok).toBe(true);
  expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
  expect(state.meta).toMatchObject({ activeCiv: 1, phase: 'ai', turn: 1 });
  const scout = Object.values(state.units).find(
    (unit) => unit.owner === 0 && unit.type === 'unit.scout',
  )!;
  scout.moves = 0;
  const result = applyCommand(state, { type: 'EndTurn', civ: 1, force: true }, ctx);
  expect(result.ok && result.events.map((event) => event.type)).toEqual(
    expect.arrayContaining(['CivTurnEnded', 'RoundStarted', 'TurnStarted', 'CivTurnStarted']),
  );
  expect(state.meta).toMatchObject({ activeCiv: 0, phase: 'player', turn: 2 });
  expect(scout.moves).toBe(scout.maxMoves);
  expect(checkInvariants(state, ctx)).toEqual([]);
});
