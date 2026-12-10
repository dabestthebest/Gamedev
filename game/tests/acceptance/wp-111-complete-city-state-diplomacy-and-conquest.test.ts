import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { heldEnvoysBeforeConquest, warTargets } from '#rules/citystates/diplomacy.ts';
import { updateSuzerain } from '#rules/citystates/suzerain.ts';
import { pairOf } from '#rules/diplomacy/selectors.ts';
import { reconcileCityStateWars, endWar } from '#rules/diplomacy/warLifecycle.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { processRound } from '#rules/turn/order.ts';
import { nextTurnSeat } from '#rules/turn/system.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gAgBgCgDgEgFgGgHgIgJgKgLgMgNgOgPgQ'], {
    seed: 'wp-111',
    turn: 50,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
      { kind: 'cityState', cityStateType: 'cs.brussels' },
    ],
    units: {
      A: { owner: 0, type: 'unit.warrior' },
      L: { owner: 2, type: 'unit.archer' },
    },
  });
  const { state, ctx, tiles } = f;
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 16, deliver: true });
  run((active) => {
    createCityStateCity(state, active, 2, tiles.K!, []);
    createCityStateCity(state, active, 3, tiles.Q!, []);
  });
  for (const [id, type, suzerain] of [
    [2, 'cs.geneva', 0],
    [3, 'cs.brussels', 1],
  ] as const) {
    state.cityStates.states[id] = {
      city: state.civs[id]!.capital!,
      type,
      envoys: { [suzerain]: 5 },
      suzerain,
      quests: { 0: null, 1: null },
      firstMet: suzerain,
      questEmptied: {},
      directWars: [],
      envoysAtConquest: {},
      levy: null,
      levyReadyTurn: 0,
    };
  }
  for (const pair of Object.values(state.diplomacy.pairs)) pair.met = 1;
  return { ...f, run, geneva: state.cityStates.states[2]! };
}

function setActive(state: GameState, civ: 0 | 1) {
  state.meta.activeCiv = civ;
  state.meta.phase = civ === 0 ? 'player' : 'ai';
}

test('WP-111-AC1 WP-111-AC2 CS-800 CS-820: city-states join opposing major wars and leave upon a suzerain change', () => {
  const { state, ctx, run, geneva } = fixture();
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'WarDeclared', joined: [2, 3] }),
    ]),
  });
  expect(warTargets(state, 2)).toEqual([1]);
  expect(warTargets(state, 3)).toEqual([0]);
  expect(pairOf(state, 2, 3)?.war ?? null).toBeNull();
  geneva.envoys[1] = 6;
  expect(run((active) => updateSuzerain(state, active, 2))).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ type: 'PeaceMade', a: 2, b: 1 }),
      expect.objectContaining({ type: 'WarDeclared', aggressor: 2, target: 0 }),
    ]),
  );
  expect(warTargets(state, 2)).toEqual([0]);
  expect(geneva.directWars).toEqual([]);
});

test('WP-111-AC3 WP-111-AC6 CS-810 CS-830 CS-840 CS-850: direct war removes envoys and peace checks are ordered', () => {
  const { state, ctx, tiles, run, geneva } = fixture();
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 2 }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CS_WAR_SUZERAIN',
  });
  geneva.envoys[1] = 4;
  geneva.quests[1] = { kind: 'quest.clear_camp', target: String(tiles.A), issued: 45 };
  setActive(state, 1);
  const gift = { type: 'Propose', civ: 1, to: 2, terms: { kind: 'friendship' } } as const;
  const before = hashState(state);
  expect(applyCommand(state, gift, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CS_PROPOSAL_KIND',
  });
  expect(hashState(state)).toBe(before);
  expect(applyCommand(state, { type: 'DeclareWar', civ: 1, target: 2 }, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'QuestEnded', cityState: 2, civ: 1, cause: 'war' }),
    ]),
  });
  expect(geneva.envoys[1]).toBe(0);
  expect(geneva.quests[1]).toBeNull();
  const peace = () =>
    applyCommand(
      state,
      { type: 'Propose', civ: 1, to: 2, terms: { kind: 'peace', give: [], take: [] } },
      ctx,
    );
  state.meta.turn = 52;
  expect(peace()).toMatchObject({ ok: false, reason: 'ERR_DIP_MIN_WAR' });
  state.meta.turn = 56;
  setActive(state, 0);
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  state.meta.turn = 58;
  setActive(state, 1);
  const rejected = (reason: string) =>
    expect(peace()).toMatchObject({
      ok: true,
      events: expect.arrayContaining([
        expect.objectContaining({ type: 'ProposalAnswered', accepted: false, reason }),
      ]),
    });
  rejected('CS_PEACE_SUZERAIN_WAR');
  state.meta.turn = 69;
  const combatant = {
    kind: 'city',
    id: geneva.city!,
    civ: 2,
    tile: tiles.K!,
    unitType: null,
    strength: 25,
    hpBefore: 60,
    damage: 0,
    hpAfter: 60,
    xp: 0,
    killed: false,
  } as const;
  run((active) =>
    active.emit(
      {
        type: 'CombatResolved',
        kind: 'bombard',
        attacker: { ...combatant, civ: 1 },
        defender: combatant,
        rolls: [],
        wallsDamage: 0,
      },
      { tiles: [tiles.K!], civs: [1, 2], global: false },
    ),
  );
  expect(pairOf(state, 1, 2)?.war?.lastCombatTurn).toBe(69);
  state.meta.turn = 70;
  run((active) => {
    endWar(state, active, 0, 1);
    reconcileCityStateWars(state, active);
  });
  state.meta.turn = 71;
  rejected('CS_PEACE_RECENT_COMBAT');
  state.meta.turn = 72;
  expect(peace()).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ProposalAnswered', accepted: true }),
      expect.objectContaining({ type: 'PeaceMade', a: 1, b: 2 }),
    ]),
  });
  expect(geneva.directWars).toEqual([]);
  expect(pairOf(state, 1, 2)).toMatchObject({
    war: null,
    peaceTreatyUntil: 72 + ctx.rules.constants.DIP!.PEACE_TREATY_TURNS!,
  });
});

test('WP-111-AC4 WP-111-AC5 CS-900 CS-910 CS-920 CS-950 CS-960: conquest and liberation preserve history and replay deterministically', () => {
  function replay() {
    const { state, ctx, tiles, units, run, geneva } = fixture();
    const city = state.cities[geneva.city!]!;
    geneva.levy = { by: 0, until: 51, units: [units.A!] };
    geneva.quests[0] = { kind: 'quest.clear_camp', target: String(tiles.A), issued: 45 };
    const captured = run((active) => transferCity(state, active, city, 1, 'captured'));
    expect(city.captureChoice).toBeNull();
    expect(state.civs[2]).toMatchObject({ alive: false, eliminatedTurn: 50, capital: null });
    expect(nextTurnSeat(state, 1)?.id).toBe(3);
    expect(geneva).toMatchObject({
      city: null,
      suzerain: null,
      envoys: { 0: 0 },
      quests: { 0: null },
      directWars: [],
    });
    expect(heldEnvoysBeforeConquest(state, 2, 0)).toBe(5);
    expect(captured).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'SuzerainChanged', cityState: 2, to: null }),
        expect.objectContaining({ type: 'UnitRemoved', owner: 2, cause: 'eliminated' }),
      ]),
    );
    expect(captured.some(({ type }) => type === 'CivEliminated')).toBe(false);
    expect(state.units[units.A!]?.owner).toBe(0);
    expect(geneva.levy).not.toBeNull();
    state.meta.turn = 51;
    expect(processRound(state, ctx, SYSTEMS, { cityStates: ROUND_STEPS.cityStates }, {})).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'LevyEnded', cityState: 2, cause: 'expired' }),
      ]),
    );
    expect(geneva.levy).toBeNull();
    expect(state.units[units.A!]).toBeUndefined();
    for (const civ of [0, 1]) {
      state.tech.civs[civ] = {
        known: ['tech.gunpowder'],
        queue: [],
        progress: {},
        boosted: {},
        overflow: 0,
        futureTechs: 0,
        lifetime: 0,
        lastScience: 0,
      };
    }
    state.meta.turn = 65;
    expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
    run((active) => transferCity(state, active, city, 0, 'captured'));
    expect(heldEnvoysBeforeConquest(state, 2, 0)).toBe(5);
    expect(city.captureChoice?.options).toEqual(['keep', 'liberate']);
    const liberated = applyCommand(
      state,
      { type: 'ResolveCapture', civ: 0, city: city.id, choice: 'liberate' },
      ctx,
    );
    expect(liberated).toMatchObject({
      ok: true,
      events: expect.arrayContaining([
        expect.objectContaining({ type: 'EnvoysEarned', civ: 0, count: 6, source: 'liberation' }),
        expect.objectContaining({
          type: 'UnitCreated',
          owner: 2,
          unitType: 'unit.musketman',
          tile: tiles.K,
          cause: 'spawned',
        }),
      ]),
    });
    expect(state.civs[2]).toMatchObject({ alive: true, eliminatedTurn: null, capital: city.id });
    expect(geneva).toMatchObject({
      city: city.id,
      suzerain: 0,
      envoys: { 0: 6 },
      envoysAtConquest: {},
    });
    expect(pairOf(state, 2, 1)?.status).toBe('war');
    expect(pairOf(state, 2, 0)?.status).toBe('peace');
    return { hash: hashState(state), captured, liberated };
  }
  expect(replay()).toEqual(replay());
});
