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
import { transact } from '#rules/engine/transaction.ts';
import { removeUnit, transferUnit } from '#rules/engine/units.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-020-AC6 ARCH-450: engine unit ownership and removal publish the canonical events', () => {
  const { state, ctx, tiles, units } = makeState(['gBgS'], {
    units: { B: { owner: 0, type: 'unit.builder' }, S: { owner: 1, type: 'unit.settler' } },
  });
  const builder = state.units[units.B!]!;
  const settler = state.units[units.S!]!;
  const before = { ...builder };
  const events = transact(
    state,
    ctx,
    [],
    (active) => {
      transferUnit(state, active, builder, 1, 'capture');
      removeUnit(state, active, settler, 'killed', 0);
    },
    { depthMax: 4, deliver: true, logged: new Set(['UnitCaptured', 'UnitRemoved']) },
  );
  expect(state.units[builder.id]).toEqual({ ...before, owner: 1 });
  expect(state.units[settler.id]).toBeUndefined();
  expect(events).toMatchObject([
    { type: 'UnitCaptured', unit: builder.id, tile: tiles.B, from: 0, to: 1, seenBy: [0, 1] },
    {
      type: 'UnitRemoved',
      unit: settler.id,
      tile: tiles.S,
      owner: 1,
      unitType: 'unit.settler',
      cause: 'killed',
      by: 0,
      seenBy: [0, 1],
    },
  ]);
});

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
  const strategicTiles = state.map.tiles.filter(
    ({ resource }) => resource && ctx.rules.records[resource]?.class === 'strategic',
  ).length;
  expect(state.meta.strategicSlotsPerSource).toBe(strategicTiles < 20 ? 4 : 3);
  expect(hashState(state)).toBe(hashState(createGame(setup, createContext(ctx.rules)).state));
  expect(state.log.entries.map((event) => event.type)).toEqual(['GameCreated']);
  expect(state.world.villages.length).toBeGreaterThan(0);
  for (const tile of state.world.villages) expect(state.map.tiles[tile]!.improvement).toBeNull();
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
  for (const civ of [1, 2])
    expect(applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx)).toMatchObject({
      ok: true,
    });
  const result = applyCommand(state, { type: 'EndTurn', civ: 3, force: true }, ctx);
  expect(result.ok && result.events.map((event) => event.type)).toEqual(
    expect.arrayContaining(['CivTurnEnded', 'RoundStarted', 'TurnStarted', 'CivTurnStarted']),
  );
  expect(state.meta).toMatchObject({ activeCiv: 0, phase: 'player', turn: 2 });
  expect(scout.moves).toBe(scout.maxMoves);
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-020-AC1 WORLD-560 CITY-020: an unentered village blocks founding without an improvement marker', () => {
  const { state, ctx, units, tiles } = makeState(['gS'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const command = { type: 'FoundCity', civ: 0, unit: units.S! } as const;
  state.world.villages.push(tiles.S!);
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_FOUND_OBJECT',
  });
  state.world.villages.pop();
  expect(applyCommand(state, command, ctx).ok).toBe(true);
});
