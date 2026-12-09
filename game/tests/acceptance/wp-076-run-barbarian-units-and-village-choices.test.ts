import { expect, test } from 'vitest';
import { applyCommand, hashState } from '#rules/api.ts';
import { foodToGrow } from '#rules/cities/economy.ts';
import { makeState } from '#tests/support/makeState.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';

test.each([true, false])(
  'WP-076-AC3 WORLD-360: approaching alerts respect visibility (%s) and only fire on entry',
  (visible) => {
    const { state, ctx, units, tiles } = makeState(['gAgDgCgBgR'], {
      activeCiv: 3,
      units: {
        R: { owner: 3, type: 'unit.warrior', moves: 8 },
        ...(visible ? { D: { owner: 0, type: 'unit.builder' as const } } : {}),
      },
    });
    state.map.tiles[tiles.A!]!.owner = 0;
    initialVisibility(state, ctx);
    const result = applyCommand(
      state,
      { type: 'MoveUnit', civ: 3, unit: units.R!, path: [tiles.B!, tiles.C!] },
      ctx,
    );
    if (!result.ok) throw new Error(result.reason);
    const alerts = result.events.flatMap((event) =>
      event.type === 'BarbarianApproaching' ? [event.tile] : [],
    );
    expect(alerts).toEqual(visible ? [tiles.B] : []);
    expect(state.units[units.R!]?.tile).toBe(tiles.C);
  },
);

test.each(['step', 'attack', 'advance'] as const)(
  'WP-076-AC2 WORLD-330 UNIT-740: a barbarian sacks a city by %s without occupying it',
  (kind) => {
    const { state, ctx, units, tiles } = makeState(['gSgRg.'], {
      turn: 30,
      units: {
        S: [
          { owner: 0, type: 'unit.settler' },
          { owner: 0, type: 'unit.warrior' },
        ],
        R: { owner: 3, type: 'unit.swordsman' },
      },
      gold: { 0: 20 },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
    const city = Object.values(state.cities)[0]!;
    city.hp = kind === 'advance' ? 1 : 0;
    city.population = 2;
    city.food = foodToGrow(ctx, 2) - 1;
    state.meta.activeCiv = 3;
    state.meta.phase = 'ai';
    const result = applyCommand(
      state,
      kind === 'step'
        ? { type: 'MoveUnit', civ: 3, unit: units.R!, path: [city.tile] }
        : { type: 'MeleeAttack', civ: 3, unit: units.R!, target: city.tile },
      ctx,
    );
    if (!result.ok) throw new Error(result.reason);
    const types = result.events.map(({ type }) => type);
    expect(types).not.toContain('UnitMoved');
    expect(types.includes('CombatResolved')).toBe(kind === 'advance');
    expect(result.events).toContainEqual(
      expect.objectContaining({
        type: 'CitySacked',
        city: city.id,
        by: 3,
        goldLost: 200,
        populationLost: 1,
      }),
    );
    expect(city).toMatchObject({ owner: 0, hp: 100, population: 1, food: foodToGrow(ctx, 1) - 1 });
    expect(state.civs[0]?.gold).toBe(0);
    expect(state.units[units.R!]).toBeUndefined();
    expect(Object.values(state.units)).toMatchObject([{ owner: 0, tile: tiles.S }]);
  },
);

test('WP-076-AC3 WORLD-400: a city-state warrior cannot enter a camp', () => {
  const { state, ctx, units, tiles } = makeState(['gAgC'], {
    civs: [{ kind: 'cityState', cityStateType: 'cs.militaristic' }],
    units: { A: { owner: 0, type: 'unit.warrior' }, C: { owner: 2, type: 'unit.warrior', hp: 1 } },
  });
  const tile = tiles.C!;
  state.world.camps[tile] = { tile, guard: units.C!, created: 1, nextSpawnTurn: 8, spawns: 1 };
  const attack = applyCommand(
    state,
    { type: 'MeleeAttack', civ: 0, unit: units.A!, target: tile },
    ctx,
  );
  expect(attack.ok).toBe(true);
  expect(state.world.camps[tile]?.guard).toBeNull();
  expect(state.units[units.A!]?.tile).toBe(tiles.A);
  const mover = state.units[units.A!]!;
  mover.moves = mover.maxMoves;
  expect(
    applyCommand(state, { type: 'MoveUnit', civ: 0, unit: mover.id, path: [tile] }, ctx),
  ).toMatchObject({ ok: false, reason: 'ERR_CS_UNIT_FORBIDDEN' });
});

test('WP-076-AC1 WP-076-AC4 WP-076-AC6 WORLD-400 WORLD-410 WORLD-290: a melee advance clears a camp and re-homes its raiders', () => {
  function run() {
    const { state, ctx, units, tiles } = makeState(['gAgCgRgIg.gJ~SgKg.'], {
      turn: 40,
      units: {
        A: { owner: 0, type: 'unit.warrior' },
        C: { owner: 3, type: 'unit.warrior', hp: 1 },
        R: { owner: 3, type: 'unit.warrior' },
        S: { owner: 3, type: 'unit.galley' },
      },
    });
    state.tech.civs[0] = {
      known: ['tech.iron_working'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    const site = tiles.C!;
    for (const tile of [site, tiles.I!, tiles.J!, tiles.K!])
      state.world.camps[tile] = {
        tile,
        guard: tile === site ? units.C! : null,
        created: 30,
        nextSpawnTurn: 50,
        spawns: 1,
      };
    for (const unit of [units.R!, units.S!]) state.world.homes[unit] = { kind: 'camp', tile: site };
    const result = applyCommand(
      state,
      { type: 'MeleeAttack', civ: 0, unit: units.A!, target: site },
      ctx,
    );
    expect(result).toMatchObject({
      ok: true,
      events: expect.arrayContaining([
        expect.objectContaining({ type: 'CampDestroyed', tile: site, by: 0, gold: 350 }),
      ]),
    });
    expect(state.world.camps[site]).toBeUndefined();
    expect(state.world.campBlocks[site]).toBe(60);
    expect(state.stats[0]?.['world.camps_cleared']).toBe(1);
    expect(state.civs[0]?.gold).toBe(350);
    expect(state.world.homes[units.R!]).toEqual({ kind: 'camp', tile: tiles.I });
    expect(state.world.homes[units.S!]).toEqual({ kind: 'camp', tile: tiles.J });
    return hashState(state);
  }
  expect(run()).toBe(run());
});
