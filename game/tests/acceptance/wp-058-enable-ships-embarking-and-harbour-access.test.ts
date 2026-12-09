import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState, legalCommands, reachable, stepCost } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { TechId } from '#rules/state/ids.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-058-AC2 UNIT-180 UNIT-330: embarked military can land on a guardless camp', () => {
  const { state, ctx, units, tiles } = makeState(['~AgC~B'], {
    units: {
      A: { owner: 0, type: 'unit.warrior', embarked: true },
      B: { owner: 0, type: 'unit.builder', embarked: true },
    },
  });
  const camp = tiles.C!;
  state.world.camps[camp] = { tile: camp, created: 1, nextSpawnTurn: 5, spawns: 0, guard: null };
  const move = (unit: number) =>
    applyCommand(state, { type: 'MoveUnit', civ: 0, unit, path: [camp] }, ctx);
  expect(move(units.B!)).toMatchObject({ ok: false, reason: 'ERR_WORLD_CAMP_CIVILIAN' });
  expect(move(units.A!)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'UnitMoved', path: [camp], embarked: false }),
    ]),
  });
  expect(state.units[units.A!]).toMatchObject({ tile: camp, embarked: false, moves: 0 });
});

const research = (...known: TechId[]) => ({
  known,
  queue: [],
  progress: {},
  boosted: {},
  overflow: 0,
  futureTechs: 0,
  lifetime: 0,
  lastScience: 0,
});

test('WP-058-AC1 WP-058-AC2 WP-058-AC4 WP-058-AC5 WP-058-AC6 UNIT-310 UNIT-330 UNIT-340: Sailing lets a Builder embark and harvest Fish', () => {
  function run() {
    const { state, ctx, units, tiles } = makeState(['gS~F~WgL'], {
      units: {
        S: [
          { owner: 0, type: 'unit.settler' },
          { owner: 0, type: 'unit.warrior' },
        ],
        L: { owner: 0, type: 'unit.builder' },
      },
      tiles: { F: { resource: 'res.fish' } },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
    const unit = state.units[units.L!]!;
    unit.charges = 2;
    const path = [tiles.W!, tiles.F!];
    const move = { type: 'MoveUnit', civ: 0, unit: unit.id, path } as const;
    const before = hashState(state);
    expect(applyCommand(state, move, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_MOVEMENT_IMPASSABLE',
    });
    expect(hashState(state)).toBe(before);
    state.tech.civs[0] = research('tech.sailing');
    const warrior = Object.values(state.units).find(({ type }) => type === 'unit.warrior')!;
    expect(applyCommand(state, { ...move, unit: warrior.id, path: [tiles.F!] }, ctx)).toMatchObject(
      { ok: false, reason: 'ERR_MOVEMENT_IMPASSABLE' },
    );
    expect(reachable(state, ctx, unit.id).get(tiles.W!)).toBe(0);
    expect(reachable(state, ctx, unit.id).has(tiles.F!)).toBe(false);
    const result = applyCommand(state, move, ctx);
    if (!result.ok) throw new Error(result.reason);
    expect(result.events).toContainEqual(
      expect.objectContaining({ type: 'UnitMoved', path: [tiles.W!], embarked: true }),
    );
    expect(unit).toMatchObject({ tile: tiles.W, embarked: true, moves: 0, maxMoves: 8 });
    const reset = () =>
      transact(state, ctx, SYSTEMS, (tx) => ROUND_STEPS.units(state, tx), {
        logged: new Set(),
        depthMax: 4,
        deliver: true,
      });
    reset();
    expect(applyCommand(state, { ...move, path: [tiles.F!] }, ctx).ok).toBe(true);
    expect(unit.moves).toBe(4);
    expect(applyCommand(state, { type: 'HarvestResource', civ: 0, unit: unit.id }, ctx).ok).toBe(
      true,
    );
    expect(state.map.tiles[tiles.F!]!.resource).toBeNull();
    state.tech.civs[0] = research('tech.sailing', 'tech.navigation');
    reset();
    expect(unit).toMatchObject({ maxMoves: 12, moves: 12 });
    state.tech.civs[0] = research('tech.sailing', 'tech.navigation', 'tech.steam_power');
    reset();
    expect(unit).toMatchObject({ maxMoves: 16, moves: 16 });
    expect(stepCost(state, ctx, unit.id, tiles.F!, tiles.S!)?.total).toBe(4);
    expect(applyCommand(state, { ...move, path: [tiles.S!] }, ctx).ok).toBe(true);
    expect(unit).toMatchObject({ tile: tiles.S, embarked: false, maxMoves: 8, moves: 8 });
    expectInvariants(state, ctx);
    return hashState(state);
  }
  expect(run()).toBe(run());
});

test('WP-058-AC2 UNIT-330 UNIT-340: own City Centers and completed Harbors charge the port rate', () => {
  const { state, ctx, units, tiles } = makeState(['gS~AgB~H~W'], {
    units: {
      S: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.warrior' },
      ],
      B: { owner: 0, type: 'unit.builder' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.tech.civs[0] = research('tech.shipbuilding');
  const city = state.civs[0]!.capital!;
  const tile = tiles.H!;
  Object.assign(state.map.tiles[tile]!, { city, owner: 0 });
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.harbor',
    builtAs: 'dist.harbor',
    complete: true,
    progress: 750,
    cost: 750,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  const warrior = Object.values(state.units).find(({ type }) => type === 'unit.warrior')!;
  const move = (unit: number, path: number[]) =>
    applyCommand(state, { type: 'MoveUnit', civ: 0, unit, path }, ctx);
  expect(move(warrior.id, [tiles.A!]).ok).toBe(true);
  expect(warrior).toMatchObject({ tile: tiles.A, embarked: true, moves: 4 });
  expect(move(units.B!, [tile, tiles.W!]).ok).toBe(true);
  expect(state.units[units.B!]!).toMatchObject({ tile: tiles.W, embarked: true, moves: 0 });
  expectInvariants(state, ctx);
});

test('WP-058-AC2 UNIT-340: an embarked unit counts only applicable embarked movement bonuses', () => {
  const { state, ctx, units } = makeState(['~B'], {
    units: { B: { owner: 0, type: 'unit.builder', embarked: true } },
  });
  const unit = state.units[units.B!]!;
  unit.movesBonus = 1;
  const active = {
    ...ctx,
    providedEffects: () =>
      [
        { params: { amount: 4 }, when: [{ kind: 'self.embarked', params: {} }] },
        { params: { amount: 4 }, when: [] },
        {
          params: { amount: 4, domain: 'naval' },
          when: [{ kind: 'self.embarked', params: {} }],
        },
      ].map(({ params, when }) => ({
        effect: { kind: 'moves.flat', scope: 'units' as const, params, when },
        source: { kind: 'system' as const, id: 'movement-fixture', civ: 0, city: null },
      })),
  };
  transact(state, active, SYSTEMS, (tx) => ROUND_STEPS.units(state, tx), {
    logged: new Set(),
    depthMax: 4,
    deliver: true,
  });
  expect(unit).toMatchObject({ moves: 12, maxMoves: 12 });
  expectInvariants(state, active);
});

test('WP-058-AC3 UNIT-320 UNIT-360 UNIT-380: ships use coastal Centers, avoid inland land, and gate Ocean by Navigation', () => {
  const { state, ctx, units, tiles } = makeState(['~AgS~BoOgI'], {
    units: { A: { owner: 0, type: 'unit.warrior' }, S: { owner: 0, type: 'unit.settler' } },
  });
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      'unit.galley': {
        ...ctx.rules.records['unit.warrior'],
        class: 'uclass.naval_melee',
        domain: 'naval',
        moves: 12,
      },
    },
  };
  const active = { ...ctx, rules };
  const unit = state.units[units.A!]!;
  Object.assign(unit, { type: 'unit.galley', embarked: false, moves: 12, maxMoves: 12 });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, active).ok).toBe(true);
  const move = (path: number[]) =>
    ({ type: 'MoveUnit', civ: unit.owner, unit: unit.id, path }) as const;
  expect(legalCommands(state, 0, active)).toContainEqual(move([tiles.S!]));
  expect(applyCommand(state, move([tiles.S!, tiles.B!]), active).ok).toBe(true);
  expect(unit).toMatchObject({ tile: tiles.B, embarked: false, moves: 4 });
  expect(applyCommand(state, move([tiles.O!]), active)).toMatchObject({
    ok: false,
    reason: 'ERR_MOVEMENT_OCEAN',
  });
  state.tech.civs[0] = research('tech.navigation');
  expect(applyCommand(state, move([tiles.O!]), active).ok).toBe(true);
  unit.moves = 12;
  expect(applyCommand(state, move([tiles.I!]), active)).toMatchObject({
    ok: false,
    reason: 'ERR_MOVEMENT_IMPASSABLE',
  });
  const barbarian = state.civs.length - 1;
  unit.owner = barbarian;
  unit.tile = tiles.B!;
  state.meta.activeCiv = barbarian;
  state.tech.civs[0] = research();
  expect(applyCommand(state, move([tiles.O!]), active)).toMatchObject({
    ok: false,
    reason: 'ERR_MOVEMENT_OCEAN',
  });
  state.tech.civs[1] = research('tech.navigation');
  expect(applyCommand(state, move([tiles.O!]), active).ok).toBe(true);
  expect(unit).toMatchObject({ tile: tiles.O, moves: 8 });
  expectInvariants(state, active);
});
