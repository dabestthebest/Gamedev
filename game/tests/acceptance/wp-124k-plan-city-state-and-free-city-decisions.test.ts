import { expect, test } from 'vitest';
import { defendCityState, planCityStateDiplomacy } from '#ai/cityStates.ts';
import { planCivTurn } from '#ai/plan.ts';
import { aiView } from '#ai/view.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function cityStateFixture(gold = 0) {
  const fixture = makeState(['gMg.g.gCgAgBg.gWg.gXg.'], {
    turn: 80,
    civs: [
      { civType: 'civ.rome' },
      { civType: 'civ.korea' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
    ],
    gold: { 0: gold },
    units: {
      M: { owner: 0, type: 'unit.settler' },
      X: { owner: 1, type: 'unit.settler' },
      A: { owner: 2, type: 'unit.archer' },
      B: { owner: 0, type: 'unit.warrior', hp: 10 },
      W: { owner: 0, type: 'unit.warrior', hp: 10 },
    },
  });
  const { state, ctx, tiles, units } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.M! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.X! }, ctx).ok).toBe(true);
  transact(state, ctx, SYSTEMS, (active) => createCityStateCity(state, active, 2, tiles.C!, []), {
    logged: new Set(),
    depthMax: 16,
    deliver: true,
  });
  state.cityStates.states[2] = {
    type: 'cs.geneva',
    city: state.civs[2]!.capital,
    envoys: { 0: 3, 1: 2 },
    suzerain: 0,
    quests: {},
    firstMet: 0,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: null,
    levyReadyTurn: 0,
  };
  state.diplomacy.pairs['0:2']!.met = 80;
  state.meta.activeCiv = 0;
  initialVisibility(state, ctx);
  return fixture;
}

test('WP-124k-AC1 AI-860 scenario 18: a city-state only attacks enemies within its leash', () => {
  const { state, ctx, tiles, units } = cityStateFixture();
  state.cityStates.states[2]!.suzerain = null;
  state.cityStates.states[2]!.envoys = {};
  state.cityStates.states[2]!.directWars = [0];
  state.diplomacy.pairs['0:2']!.status = 'war';
  state.meta.activeCiv = 2;
  const commands: Command[] = [];
  const attack = () =>
    defendCityState(
      2,
      () => aiView(state, 2, ctx),
      (command) => {
        if (!applyCommand(state, command, ctx).ok) return false;
        commands.push(command);
        return true;
      },
    );
  attack();
  expect(commands).toEqual([{ type: 'RangedAttack', civ: 2, unit: units.A, target: tiles.B }]);
  state.units[units.A!]!.moves = state.units[units.A!]!.maxMoves;
  state.units[units.A!]!.attacksThisTurn = 0;
  state.units[units.A!]!.attackedTurn = null;
  attack();
  expect(commands).toHaveLength(1);
  expectInvariants(state, ctx);
});

function checkLevy(gold: number) {
  const { state, ctx, tiles, units } = cityStateFixture(gold);
  state.diplomacy.pairs['0:1']!.status = 'war';
  ctx.cache.visible.get(0)!.add(tiles.X!);
  const commands: Command[] = [];
  planCityStateDiplomacy(
    0,
    () => aiView(state, 0, ctx),
    (command) => {
      if (!applyCommand(state, command, ctx).ok) return false;
      commands.push(command);
      return true;
    },
  );
  expect(commands).toEqual(gold ? [{ type: 'LevyMilitary', civ: 0, cityState: 2 }] : []);
  expect(state.units[units.A!]!.owner).toBe(gold ? 0 : 2);
  expectInvariants(state, ctx);
}

test('WP-124k-AC2 AI-870 scenario 49: levy preserves the gold reserve', () => {
  checkLevy(0);
  checkLevy(500);
});

test.each([
  ['diff.prince', 1, 4],
  ['diff.king', 0, 3],
] as const)(
  'WP-124k-AC2 AI-870: %s uses the authored contested envoy reserve',
  (difficulty, sent, total) => {
    const { state, ctx } = cityStateFixture();
    state.meta.setup.difficulty = difficulty;
    state.cityStates.influence[0] = { points: 0, unspent: 1 };
    const commands: Command[] = [];
    planCityStateDiplomacy(
      0,
      () => aiView(state, 0, ctx),
      (command) => {
        if (!applyCommand(state, command, ctx).ok) return false;
        commands.push(command);
        return true;
      },
    );
    expect(commands).toHaveLength(sent);
    expect(state.cityStates.states[2]!.envoys[0]).toBe(total);
    expect(state.cityStates.influence[0]!.unspent).toBe(1 - sent);
    expectInvariants(state, ctx);
  },
);

function checkFreeCityStrike(wallHp: number) {
  const { state, ctx, units, tiles } = makeState(['gAgWgXg.g.'], {
    units: {
      X: { owner: 0, type: 'unit.settler' },
      W: { owner: 1, type: 'unit.warrior', hp: 60 },
      A: { owner: 1, type: 'unit.archer', hp: 40 },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.X! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  const free = state.civs.find(({ kind }) => kind === 'freeCities')!;
  for (const tile of state.map.tiles) if (tile.city === city.id) tile.owner = free.id;
  city.owner = free.id;
  state.civs[0]!.capital = null;
  free.alive = true;
  city.wallHp = wallHp;
  state.meta.activeCiv = free.id;
  state.meta.phase = 'ai';
  initialVisibility(state, ctx);
  const commands = planCivTurn(state, free.id, ctx);
  expect(commands.map(({ type }) => type)).toEqual(
    wallHp ? ['CityStrike', 'SetAIMemory', 'EndTurn'] : ['SetAIMemory', 'EndTurn'],
  );
  if (wallHp) expect(commands[0]).toMatchObject({ city: city.id, target: tiles.A });
}

test('WP-124k-AC3 AI-880 scenario 50: a Free City only strikes if its walls stand', () => {
  checkFreeCityStrike(0);
  checkFreeCityStrike(50);
});
