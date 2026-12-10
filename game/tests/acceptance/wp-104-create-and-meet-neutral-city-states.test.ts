import { expect, test } from 'vitest';
import { applyCommand, createGame, validateCommand } from '#rules/api.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { initCityStates, selectCityStates } from '#rules/citystates/setup.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-104-AC1 WP-104-AC3 CS-050 CS-060 CS-070 CS-080: seeded seats start with walls, units and religion', () => {
  const { ctx, state } = makeState(['g.']);
  const setup = {
    ...state.meta.setup,
    seed: 'placement',
    mapSize: 'mapsize.small' as const,
    cityStateCount: 2,
  };
  const roster = selectCityStates({ ...setup, cityStateCount: 8 }, ctx.rules, 8);
  expect(new Set(roster).size).toBe(8);
  expect(new Set(roster.slice(0, 6).map((id) => ctx.rules.cityStates![id]!.type)).size).toBe(6);
  expect(selectCityStates(setup, ctx.rules, 1)).toEqual(roster.slice(0, 1));

  const game = createGame(setup, ctx).state;
  const cityStates = game.civs.filter(({ kind }) => kind === 'cityState');
  expect(cityStates.map(({ id, cityStateType }) => [id, cityStateType])).toEqual([
    [2, roster[0]],
    [3, roster[1]],
  ]);
  for (const { id, capital, originalCapital, cityStateType } of cityStates) {
    expect(originalCapital).toBeNull();
    const city = game.cities[capital!]!;
    expect(city).toMatchObject({
      owner: id,
      population: 1,
      hp: 200,
      wallHp: 75,
      focus: 'balanced',
    });
    expect(game.cityStates.states[id]).toMatchObject({ city: city.id, type: cityStateType });
    expect(game.districts.byTile[city.tile]!.buildings).toEqual([
      { id: 'bld.ancient_walls', builtAs: 'bld.ancient_walls', pillaged: false, turn: 1 },
    ]);
    expect(game.religion.cities[city.id]).toEqual({
      pressure: { none: 100 },
      followers: { none: 1 },
      majority: null,
      inquisitionReadyTurn: null,
      immuneUntil: null,
    });
    const units = Object.values(game.units).filter(({ owner }) => owner === id);
    expect(units.map(({ type }) => type)).toEqual(['unit.warrior', 'unit.archer']);
    expect(units[0]!.tile).toBe(city.tile);
    expect(units[1]!.tile).not.toBe(city.tile);
    expect(units.every(({ moves, maxMoves }) => moves > 0 && moves === maxMoves)).toBe(true);
  }
  expect(game.log.entries.map(({ type }) => type)).toEqual(['GameCreated']);
});

function fixture(contact = false) {
  const { state, ctx } = makeState(['gAgBgCgDgEgFgGgHgIgJgK'], {
    turn: 16,
    ...(contact
      ? { units: { D: { owner: 0, type: 'unit.warrior' }, E: { owner: 1, type: 'unit.warrior' } } }
      : {}),
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.arabia' },
      { kind: 'cityState', cityStateType: 'cs.kabul' },
    ],
  });
  state.meta.setup.barbarians = 'off';
  for (const civ of [0, 1, 2])
    state.tech.civs[civ] = {
      known: [],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  const systems = SYSTEMS;
  transact(
    state,
    ctx,
    systems,
    (active) =>
      initCityStates(state, active, {
        map: state.map,
        log: {
          landAttempts: 0,
          landMaps: 0,
          placementAttempts: 0,
          fallback: false,
          failedChecks: [],
          relaxedStartDistance: null,
          nwSpacingRelaxed: 0,
          shortfalls: {},
        },
        cityStateSites: [1],
        villages: [],
        naturalWonders: {},
      }),
    { deliver: false, depthMax: 16, logged: new Set() },
  );
  const city = state.cities[state.civs[3]!.capital!]!;
  const warrior = Object.values(state.units).find(
    ({ owner, type }) => owner === 3 && type === 'unit.warrior',
  )!;
  return { state, ctx, city, warrior };
}

test('WP-104-AC2 WP-104-AC5 CS-010 CS-020 CS-030 CS-040 CS-140 CS-150 CS-160 CS-200: step 15 upgrades only after half the living majors know the tech', () => {
  const { state, ctx, warrior } = fixture();
  state.tech.civs[0]!.known.push('tech.iron_working');
  state.meta.activeCiv = 3;
  warrior.tile = 5;
  const move = (to: number) =>
    validateCommand(state, { type: 'MoveUnit', civ: 3, unit: warrior.id, path: [to] }, ctx);
  expect(move(6)).toMatchObject({ ok: false, reason: 'ERR_CS_UNIT_LEASH' });
  warrior.tile = 7;
  expect(move(6)).toMatchObject({ ok: true });
  expect(move(8)).toMatchObject({ ok: false, reason: 'ERR_CS_UNIT_LEASH' });
  state.map.tiles[6]!.improvement = 'imp.barbarian_camp';
  expect(move(6)).toMatchObject({ ok: false, reason: 'ERR_CS_UNIT_FORBIDDEN' });
  state.map.tiles[6]!.improvement = null;
  state.map.tiles[6]!.terrain = 'ter.coast';
  expect(move(6)).toMatchObject({ ok: false, reason: 'ERR_CS_UNIT_FORBIDDEN' });
  state.map.tiles[6]!.terrain = 'ter.grassland';
  expect(
    validateCommand(state, { type: 'SetResearch', civ: 3, queue: ['tech.mining'] }, ctx),
  ).toMatchObject({ ok: false });
  expect(
    applyCommand(state, { type: 'MoveUnit', civ: 3, unit: warrior.id, path: [6, 7] }, ctx),
  ).toMatchObject({ ok: true });
  expect(warrior.tile).toBe(7);
  const finish = () => {
    state.meta.activeCiv = state.civs.at(-1)!.id;
    return applyCommand(state, { type: 'EndTurn', civ: state.meta.activeCiv, force: false }, ctx);
  };
  expect(finish()).toMatchObject({ ok: true });
  expect(warrior.type).toBe('unit.warrior');
  state.tech.civs[1]!.known.push('tech.iron_working');
  expect(finish()).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'UnitUpgraded',
        unit: warrior.id,
        to: 'unit.swordsman',
        gold: 0,
      }),
    ]),
  });
});

test.each([
  [1, { kind: 'quest.clear_camp', target: '7', issued: 16 }],
  [2, { kind: 'quest.eureka', target: 'tech.astrology', issued: 16 }],
] as const)(
  'WP-104-AC6 CS-200 CS-210 CS-220 CS-620: weighted draw %i on first contact',
  (draw, quest) => {
    const { state, ctx } = fixture(true);
    state.world.camps[7] = { tile: 7, created: 16, nextSpawnTurn: 20, spawns: 0, guard: null };
    state.meta.rng.cityStates = [draw, 0, 0, 0];
    initialVisibility(state, ctx);
    state.meta.activeCiv = state.civs.at(-1)!.id;
    const result = applyCommand(
      state,
      { type: 'EndTurn', civ: state.meta.activeCiv, force: false },
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      events: expect.arrayContaining([
        expect.objectContaining({ type: 'CityStateMet', civ: 0, cityState: 3, first: true }),
        expect.objectContaining({ type: 'CityStateMet', civ: 1, cityState: 3, first: false }),
        expect.objectContaining({ type: 'QuestIssued', civ: 0, cityState: 3, quest }),
      ]),
    });
    expect(state.cityStates.states[3]).toMatchObject({
      firstMet: 0,
      envoys: { 0: 1 },
      quests: { 0: quest },
    });
    expect(state.diplomacy.pairs['0:3']?.met).toBe(16);
    expect(state.diplomacy.pairs['1:3']?.met).toBe(16);
    expect(state.tech.civs[0]!.boosted['tech.writing']).toBeDefined();
    expect(Object.hasOwn(state.civs[0]!.seen, '7')).toBe(draw === 1);
  },
);

test('WP-104-AC4 CS-100 CS-110 CS-120 CS-130: improvements and capped production', () => {
  const { state, ctx, city } = fixture();
  state.meta.activeCiv = 3;
  const queue = (items: typeof city.queue) =>
    applyCommand(state, { type: 'SetQueue', civ: 3, city: city.id, items, repeat: false }, ctx);
  expect(queue([{ kind: 'unit', id: 'unit.builder' }])).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_BUILDABLE',
  });
  expect(queue([{ kind: 'unit', id: 'unit.warrior' }])).toMatchObject({ ok: true });
  city.progress['unit:unit.warrior'] = 400;
  state.map.tiles[2]!.resource = 'res.iron';
  for (const civ of [0, 1]) state.tech.civs[civ]!.known.push('tech.mining', 'tech.bronze_working');
  const finish = () => {
    state.meta.activeCiv = state.civs.at(-1)!.id;
    return applyCommand(state, { type: 'EndTurn', civ: state.meta.activeCiv, force: false }, ctx);
  };
  expect(finish()).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ImprovementBuilt', tile: 2, improvement: 'imp.mine' }),
    ]),
  });
  expect(city.queue).toEqual([{ kind: 'unit', id: 'unit.warrior' }]);
  expect(Object.values(state.units).filter(({ owner }) => owner === 3)).toHaveLength(2);
  state.map.tiles[2]!.pillaged = true;
  expect(finish()).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ImprovementRepaired', tile: 2 }),
    ]),
  });
  expect(state.civs[3]).toMatchObject({ gold: 0, faith: 0 });
  expect(city.focus).toBe('balanced');
  for (const civ of [0, 1]) state.tech.civs[civ]!.known.push('tech.iron_working');
  state.meta.activeCiv = 3;
  expect(queue([{ kind: 'unit', id: 'unit.warrior' }])).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_BUILDABLE',
  });
  expect(queue([{ kind: 'unit', id: 'unit.swordsman' }])).toMatchObject({ ok: true });
});
