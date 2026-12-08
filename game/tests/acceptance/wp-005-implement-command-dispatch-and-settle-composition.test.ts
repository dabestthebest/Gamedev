import { expect, test } from 'vitest';
import { canonicalJson } from '#core/hash.ts';
import { nextU32, seedRng } from '#core/rng.ts';
import { composeGame } from '#rules/create.ts';
import { makeDispatch } from '#rules/engine/dispatch.ts';
import { LOGGED_EVENTS } from '#rules/engine/logged.ts';
import { createContext, transact } from '#rules/engine/transaction.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { SLICE_KEYS } from '#rules/_generated/registry.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { GameEvent } from '#rules/_generated/registry.ts';
import type { CoreState } from '#rules/state/types.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const state = {
    meta: {
      turn: 1,
      phase: 'player',
      activeCiv: 0,
      rng: { general: seedRng('wp-005', 'general') },
    },
    units: { 7: { owner: 1, tile: 3 } },
    civs: [
      { id: 0, kind: 'major', alive: true },
      { id: 1, kind: 'major', alive: true },
      { id: 2, kind: 'major', alive: true },
    ],
    log: { entries: [], nextSeq: 0 },
  } as unknown as GameState;
  return { state, ctx: createContext({}) };
}

test('WP-005-AC2 WP-005-AC6 ARCH-350 ARCH-360 ARCH-370 T2: a foreign unit is rejected without any mutation', () => {
  const { state, ctx } = fixture();
  const dispatch = makeDispatch([], { logged: LOGGED_EVENTS, depthMax: 8 });
  const before = canonicalJson(state);
  expect(
    dispatch.applyCommand(state, { type: 'MoveUnit', civ: 0, unit: 7, path: [4] }, ctx),
  ).toEqual({ ok: false, reason: 'ERR_ENGINE_NOT_OWNER', params: {} });
  expect(canonicalJson(state)).toBe(before);
  expect(ctx.cache.rev).toBe(0);
  expect(dispatch.legalCommands(state, 0, ctx)).toEqual([]);
});

test('WP-005-AC1 WP-005-AC3 WP-005-AC5 ARCH-390 ARCH-400 ARCH-440 ARCH-445 ARCH-610 T17: ordered reactions and settlement preserve replay and scope', () => {
  function replay() {
    const { state, ctx } = fixture();
    const calls: string[] = [];
    ctx.cache.visible.set(0, new Set([3]));
    const systems: EngineSystem<object>[] = [
      {
        id: 'visibility',
        order: 30,
        commands: {},
        invariants: [],
        reactions: {
          GameCreated: () => {
            calls.push('reaction:visibility');
          },
        },
        settle() {
          calls.push('visibility');
          ctx.cache.visible.set(0, new Set());
          ctx.cache.visible.set(1, new Set([3]));
        },
      },
      {
        id: 'movement',
        order: 60,
        commands: {},
        invariants: [],
        reactions: {
          GameCreated: (_, evt, active) => {
            calls.push('reaction:movement');
            active.emit(
              { type: 'CivTurnStarted', civ: 0 },
              { tiles: [], civs: [0], global: false },
            );
            expect(evt.seq).toBe(0);
          },
        },
        settle(_, _ctx, pass) {
          calls.push('movement:' + pass.relocate.join(','));
        },
      },
    ];
    const events = transact(
      state,
      ctx,
      systems,
      (active) => {
        active.requestRelocation([2, 1, 2]);
        active.emit(
          { type: 'GameCreated', seed: String(nextU32(state.meta.rng.general)) },
          { tiles: [3], civs: [], global: false },
        );
        active.emit({ type: 'CivTurnEnded', civ: 2 }, { tiles: [], civs: [2], global: false });
      },
      { logged: LOGGED_EVENTS, depthMax: 8, deliver: true },
    );
    expect(events.map(({ type, seenBy, seq }) => [type, seenBy, seq])).toEqual([
      ['GameCreated', [0, 1], 0],
      ['CivTurnEnded', [2], 1],
      ['CivTurnStarted', [0], 2],
    ]);
    expect(state.log.entries).toEqual([events[0]]);
    expect(calls).toEqual([
      'reaction:visibility',
      'reaction:movement',
      'movement:1,2',
      'visibility',
    ]);
    return canonicalJson({ state, events });
  }
  expect(replay()).toBe(replay());
});

test('WP-005-AC4 ARCH-480 ARCH-490 E15: setup transactions run reactions without taking log sequence numbers', () => {
  const { state, ctx } = fixture();
  const system: EngineSystem<object> = {
    id: 'units',
    order: 70,
    commands: {},
    invariants: [],
    settle: null,
    reactions: {
      CivTurnStarted: (current) => {
        current.units[7]!.moves = 8;
      },
    },
  };
  expect(
    transact(
      state,
      ctx,
      [system],
      (active) =>
        active.emit({ type: 'CivTurnStarted', civ: 0 }, { tiles: [], civs: [], global: true }),
      { logged: LOGGED_EVENTS, depthMax: 8, deliver: false },
    ),
  ).toEqual([]);
  expect(state.units[7]!.moves).toBe(8);
  expect(state.log).toEqual({ entries: [], nextSeq: 0 });
});

test('WP-005-AC4 ARCH-490 T20: spectator setup composes systems, reactions and visibility without publishing setup events', () => {
  const { state: template } = makeState(['g.'], {
    civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea' }],
    seed: 'arch-t20',
  });
  const calls: string[] = [];
  const hooks = {
    validateSetup: () => ({ ok: true as const }),
    resolveSetup: () => template.meta.setup,
    createMajors: () =>
      template.civs.flatMap((civ) => (civ.civType ? [{ ...civ, civType: civ.civType }] : [])),
    generateMap: () => ({
      map: template.map,
      cityStateSites: [],
      naturalWonders: {},
      villages: [],
      log: {
        landAttempts: 1,
        landMaps: 1,
        placementAttempts: 1,
        fallback: false,
        failedChecks: [],
        relaxedStartDistance: null,
        nwSpacingRelaxed: 0,
        shortfalls: {},
      },
    }),
    addMinorCivs: (state: GameState) => {
      state.civs.push(...template.civs.slice(2));
    },
    createSlices: () =>
      Object.fromEntries(SLICE_KEYS.map((key) => [key, template[key]])) as Omit<
        GameState,
        keyof CoreState<GameEvent>
      >,
    addStartingUnits: (_state: GameState, ctx: ReturnType<typeof createContext<object>>) => {
      calls.push('start');
      ctx.emit({ type: 'CivTurnStarted', civ: 0 }, { tiles: [], civs: [], global: true });
    },
    systems: [
      {
        id: 'units' as const,
        order: 70,
        commands: {},
        invariants: [],
        settle: null,
        init: () => {
          calls.push('init');
        },
        reactions: {
          CivTurnStarted: () => {
            calls.push('react');
          },
        },
      },
    ],
    initialVisibility: () => {
      calls.push('visibility');
    },
    schemaVersion: template.meta.schemaVersion,
    rulesetVersion: template.meta.rulesetVersion,
    rulesetHash: template.meta.rulesetHash,
    reactionDepthMax: 8,
  };
  const { state } = composeGame(template.meta.setup, createContext({}), hooks);
  expect(calls).toEqual(['start', 'init', 'react', 'visibility']);
  expect(state.meta).toMatchObject({ phase: 'ai', activeCiv: 0, turn: 1 });
  expect(state.log).toEqual({
    nextSeq: 1,
    entries: [{ type: 'GameCreated', seq: 0, turn: 1, seenBy: [0, 1], seed: 'arch-t20' }],
  });
});
