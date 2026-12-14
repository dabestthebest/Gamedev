import { expect, test } from 'vitest';
import { defendCityState, planCityStateDiplomacy, planCityStateLevies } from '#ai/cityStates.ts';
import { planCivTurn } from '#ai/plan.ts';
import { tradeView } from '#ai/tradeView.ts';
import { aiView } from '#ai/view.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialVisibility, revealTiles } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function cityStateFixture(gold = 0, tradePartner = false) {
  const fixture = makeState(['gMg.g.gCgAgBg.gWg.gXg.'], {
    turn: 80,
    civs: [
      { civType: 'civ.rome' },
      { civType: 'civ.korea' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
      ...(tradePartner ? [{ kind: 'cityState', cityStateType: 'cs.antananarivo' } as const] : []),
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
  planCityStateLevies(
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

test('WP-124k-AC2 AI-330 AI-870: upgrading two units leaves no purchase budget for a levy', () => {
  const { state, ctx, tiles, units } = cityStateFixture(1000);
  state.diplomacy.pairs['0:1']!.status = 'war';
  state.tech.civs[0] = {
    known: ['tech.bronze_working', 'tech.iron_working'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  state.map.tiles[tiles.M!]!.resource = 'res.iron';
  const capital = state.civs[0]!.capital!;
  state.units[units.B!]!.tile = tiles.M!;
  state.units[units.W!]!.tile = tiles.M! + 1;
  for (const unit of [units.B!, units.W!]) state.units[unit]!.hp = 100;
  state.map.tiles[tiles.M! + 1]!.city = capital;
  state.map.tiles[tiles.M! + 1]!.owner = 0;
  initialVisibility(state, ctx);
  ctx.cache.visible.get(0)!.add(tiles.X!);
  const purchases = planCivTurn(state, 0, ctx).filter(({ type }) =>
    ['UpgradeUnit', 'LevyMilitary'].includes(type),
  );
  expect(purchases.map(({ type }) => type)).toEqual(['UpgradeUnit', 'UpgradeUnit']);
});

test('WP-124k-AC2 AI-030 AI-870: equal envoy scores prefer registry order over seat ID', () => {
  const { state, ctx, tiles } = cityStateFixture(0, true);
  state.civs[1]!.capital = null;
  state.civs[2]!.cityStateType = 'cs.antananarivo';
  state.civs[3]!.cityStateType = 'cs.geneva';
  state.cityStates.states[2]!.type = 'cs.antananarivo';
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => createCityStateCity(state, active, 3, tiles.W! + 1, []),
    {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    },
  );
  Object.assign(state.cityStates.states[2]!, { envoys: {}, suzerain: null });
  state.cityStates.states[3] = {
    ...state.cityStates.states[2]!,
    city: state.civs[3]!.capital,
    type: 'cs.geneva',
  };
  state.diplomacy.pairs['0:3']!.met = 80;
  state.cityStates.influence[0] = { points: 0, unspent: 1 };
  const candidates = aiView(state, 0, ctx).cityStateDiplomacy().candidates;
  expect(candidates.map(({ id, count, far }) => ({ id, count, far }))).toEqual([
    { id: 2, count: 0, far: false },
    { id: 3, count: 0, far: false },
  ]);
  const commands: Command[] = [];
  planCityStateDiplomacy(
    0,
    () => aiView(state, 0, ctx),
    (command) => {
      commands.push(command);
      return true;
    },
  );
  expect(commands).toEqual([{ type: 'SendEnvoy', civ: 0, cityState: 3, count: 1 }]);
});

test('WP-124k-AC2 AI-870 scenario 49: trade quests use shuttle turns rather than path length', () => {
  const { state, ctx, tiles, units } = makeState(['gMg.g.g.gDg.g.g.g.g.gCg.'], {
    turn: 80,
    civs: [
      { civType: 'civ.rome' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
      { kind: 'cityState', cityStateType: 'cs.antananarivo' },
    ],
    units: {
      M: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.trader' },
      ],
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.M! }, ctx).ok).toBe(true);
  transact(state, ctx, SYSTEMS, (active) => createCityStateCity(state, active, 1, tiles.C!, []), {
    logged: new Set(),
    depthMax: 16,
    deliver: true,
  });
  transact(state, ctx, SYSTEMS, (active) => createCityStateCity(state, active, 2, tiles.D!, []), {
    logged: new Set(),
    depthMax: 16,
    deliver: true,
  });
  state.cityStates.states[1] = {
    type: 'cs.geneva',
    city: state.civs[1]!.capital,
    envoys: {},
    suzerain: null,
    quests: { 0: { kind: 'quest.trade_route', target: null, issued: 80 } },
    firstMet: 0,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: null,
    levyReadyTurn: 0,
  };
  state.diplomacy.pairs['0:1']!.met = 80;
  state.tech.civs[0] = {
    known: ['tech.the_wheel'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const trader = Object.values(state.units).find(({ type }) => type === 'unit.trader')!;
  trader.homeCity = state.civs[0]!.capital;
  initialVisibility(state, ctx);
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) =>
      revealTiles(
        state,
        active,
        0,
        state.map.tiles.map((_, tile) => tile),
      ),
    {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    },
  );
  const trade = tradeView(state, 0, trader.id, ctx);
  const option = trade.options().find(({ owner }) => owner === 1)!;
  expect(option.path).toHaveLength(11);
  expect(aiView(state, 0, ctx).cityStateDiplomacy().candidates[0]?.routeQuest).toBe(true);
  state.diplomacy.pairs['0:2']!.met = 80;
  expect(
    applyCommand(
      state,
      {
        type: 'StartTradeRoute',
        civ: 0,
        unit: trader.id,
        destination: state.civs[2]!.capital!,
      },
      ctx,
    ).ok,
  ).toBe(true);
  const route = Object.values(state.trade.routes)[0]!;
  route.lockedUntil = 83;
  const quest = state.cityStates.states[1]!.quests[0]!;
  quest.issued = 53;
  expect(aiView(state, 0, ctx).cityStateDiplomacy().candidates[0]?.routeQuest).toBe(false);
  quest.issued++;
  expect(aiView(state, 0, ctx).cityStateDiplomacy().candidates[0]?.routeQuest).toBe(true);
  expectInvariants(state, ctx);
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
