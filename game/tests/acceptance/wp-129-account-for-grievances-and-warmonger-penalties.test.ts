import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import {
  attitude,
  grievanceDecay,
  grievances,
  pairOf,
  viewOf,
} from '#rules/diplomacy/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';

const scope = { civs: [0, 1], tiles: [], global: false };

function fixture() {
  const { state, ctx, units } = makeState(['gAg.g.g.g.g.g.gBg.g.g.g.g.g.gCg.g.g.g.g.g.gD'], {
    turn: 60,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { civType: 'civ.england' },
    ],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      C: { owner: 1, type: 'unit.settler' },
      D: { owner: 2, type: 'unit.settler' },
    },
  });
  for (const [label, civ] of [
    ['A', 0],
    ['B', 1],
    ['C', 1],
    ['D', 2],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = state.civs[civ]!.isHuman ? 'player' : 'ai';
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  for (const pair of Object.values(state.diplomacy.pairs)) pair.met = 50;
  state.eras.world = 'era.classical';
  const city = Object.values(state.cities).find(
    (city) => city.owner === 1 && city.id !== state.civs[1]!.originalCapital,
  )!;
  city.population = 8;
  state.cities[state.civs[1]!.originalCapital!]!.population = 10;
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 8, deliver: true });
  const pair = pairOf(state, 0, 1)!;
  pair.status = 'war';
  pair.war = {
    since: 60,
    aggressor: 0,
    casusBelli: 'casus.surprise',
    points: { 0: 0, 1: 0 },
    cities: { 0: 0, 1: 0 },
    lastCityChangeTurn: 60,
    lastCombatTurn: null,
    lastKillTurn: null,
    jointPartners: {},
    separatePeaceAfter: null,
  };
  const declare = () =>
    run((active) =>
      active.emit(
        {
          type: 'WarDeclared',
          aggressor: 0,
          target: 1,
          casusBelli: 'casus.surprise',
          joined: [],
          reason: null,
        },
        scope,
      ),
    );
  const capture = () => run((active) => transferCity(state, active, city, 0, 'captured'));
  return { state, ctx, pair, city, run, declare, capture };
}

test('WP-129-AC1 WP-129-AC2 WP-129-AC5 DIP-170 DIP-180 DIP-190 DIP-200 DIP-250: declaration and capture feed public attitude', () => {
  function replay() {
    const f = fixture();
    const { state, ctx, city } = f;
    f.declare();
    expect(viewOf(state, 1, 0)?.grievances).toBe(800);
    expect(attitude(state, ctx.rules, 1, 0)?.lines).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ key: 'attitude.at_war', shown: -20 }),
        expect.objectContaining({ key: 'attitude.grievances', shown: -20 }),
      ]),
    );
    expect(attitude(state, ctx.rules, 2, 0)?.lines).toEqual(
      expect.arrayContaining([expect.objectContaining({ key: 'attitude.warmonger', shown: -8 })]),
    );
    f.capture();
    expect(city.population).toBe(6);
    expect(viewOf(state, 1, 0)?.captured[city.id]).toBe(250);
    expect(viewOf(state, 1, 0)?.grievances).toBe(1050);
    return hashState(state);
  }
  expect(replay()).toBe(replay());
});

test('WP-129-AC3 WP-129-AC4 WP-129-AC6 DIP-210 DIP-220 DIP-230 DIP-245 DIP-260: shared gains, returns, and decay update deltas', () => {
  const f = fixture();
  const { state, ctx, city, pair } = f;
  pairOf(state, 1, 2)!.alliance = {
    since: 55,
    points: 0,
    level: 1,
    endsTurn: null,
    lastEurekaTurn: null,
    noticeBy: null,
  };
  f.declare();
  f.capture();
  expect(viewOf(state, 2, 0)?.grievanceParts.shared).toBe(520);
  expect(grievanceDecay(state, ctx.rules, 1, 0)).toEqual({
    amount: 0,
    reason: 'BD_DIP_NO_DECAY_WAR',
  });
  f.run((active) => transferCity(state, active, city, 1, 'returned'));
  expect(viewOf(state, 1, 0)?.captured[city.id]).toBeUndefined();
  expect(viewOf(state, 1, 0)?.grievances).toBe(800);
  expect(grievances(state, 1, 0)).toMatchObject({
    total: 800,
    parts: [{ label: 'BD_DIP_GRIEVANCE_WAR', value: 800 }],
  });
  pair.status = 'peace';
  pair.war = null;
  state.meta.activeCiv = state.civs.at(-1)!.id;
  state.meta.phase = 'ai';
  expect(
    applyCommand(state, { type: 'EndTurn', civ: state.meta.activeCiv, force: false }, ctx).ok,
  ).toBe(true);
  expect(viewOf(state, 1, 0)?.grievanceParts).toMatchObject({ war: 800, capture: 0, decay: -70 });
  f.run((active) => active.emit({ type: 'CivEliminated', civ: 3, by: 0 }, scope));
  expect(viewOf(state, 1, 0)?.grievanceParts.other).toBe(600);
  const prior = viewOf(state, 1, 0)?.grievances;
  f.run((active) => active.emit({ type: 'CivEliminated', civ: 3, by: null }, scope));
  expect(viewOf(state, 1, 0)?.grievances).toBe(prior);
});

test('WP-129-AC2 WP-129-AC4 DIP-200 DIP-220 DIP-245: resolving a raze charges the recorded capture and shares the new gain', () => {
  const f = fixture();
  const { state, ctx, city } = f;
  pairOf(state, 1, 2)!.alliance = {
    since: 55,
    points: 0,
    level: 1,
    endsTurn: null,
    lastEurekaTurn: null,
    noticeBy: null,
  };
  f.declare();
  f.capture();
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  expect(
    applyCommand(state, { type: 'ResolveCapture', civ: 0, city: city.id, choice: 'raze' }, ctx).ok,
  ).toBe(true);
  expect(viewOf(state, 1, 0)?.captured[city.id]).toBeUndefined();
  expect(grievances(state, 1, 0)).toMatchObject({
    total: 1550,
    parts: [
      { label: 'BD_DIP_GRIEVANCE_WAR', value: 800 },
      { label: 'BD_DIP_GRIEVANCE_CAPTURE', value: 750 },
    ],
  });
  expect(grievances(state, 2, 0)).toMatchObject({
    total: 770,
    parts: [{ label: 'BD_DIP_GRIEVANCE_SHARED', value: 770 }],
  });
});
