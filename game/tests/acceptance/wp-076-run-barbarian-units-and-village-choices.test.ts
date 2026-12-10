import { expect, test } from 'vitest';
import { applyCommand, hashState } from '#rules/api.ts';
import { foodToGrow } from '#rules/cities/economy.ts';
import { makeState } from '#tests/support/makeState.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { removeUnit } from '#rules/engine/units.ts';
import { transact } from '#rules/engine/transaction.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-076-AC5 WORLD-500 TILE-510: the village record is a non-buildable land map object', () => {
  expect(testRuleset().records['imp.tribal_village']).toEqual({
    id: 'imp.tribal_village',
    tech: null,
    buildable: false,
    domain: 'land',
    resources: [],
    withoutResource: null,
    yields: { food: 0, production: 0, gold: 0, science: 0, culture: 0, faith: 0 },
    housing: 0,
    loot: false,
    builtBy: [],
  });
});

test('WP-076-AC5 WORLD-550 UNIT-190: an occupied village places its Scout outside closed borders', () => {
  const { state, ctx, tiles, units } = makeState(['gFgVgE'], {
    units: { V: { owner: 0, type: 'unit.warrior' } },
  });
  state.map.tiles[tiles.F!]!.owner = 1;
  initialVisibility(state, ctx);
  state.world.villageOffers[0] = { tile: tiles.V!, unit: units.V!, options: ['reward.scout'] };
  const result = applyCommand(
    state,
    { type: 'ChooseVillageReward', civ: 0, reward: 'reward.scout' },
    ctx,
  );
  expect(result.ok).toBe(true);
  expect(Object.values(state.units).find(({ type }) => type === 'unit.scout')?.tile).toBe(tiles.E);
});

test('WP-076-AC1 AC4 AC5 AC6 WORLD-500 WORLD-510 WORLD-520 WORLD-530 WORLD-540: a keyed offer stops movement and blocks EndTurn', () => {
  function run() {
    const { state, ctx, units, tiles } = makeState(['gSgVg.gW'], {
      seed: 'village-1',
      units: { S: { owner: 0, type: 'unit.scout' } },
    });
    state.world.villages.push(tiles.V!, tiles.W!);
    const enter = applyCommand(
      state,
      { type: 'MoveUnit', civ: 0, unit: units.S!, path: [tiles.V!, 2] },
      ctx,
    );
    if (!enter.ok) throw new Error(enter.reason);
    expect(
      enter.events
        .filter((event) =>
          ['TileChanged', 'VillageEntered', 'VillageOfferMade'].includes(event.type),
        )
        .map(({ type }) => type),
    ).toEqual(['TileChanged', 'VillageEntered', 'VillageOfferMade']);
    expect(state.world.villages).toEqual([tiles.W]);
    expect(state.map.tiles[tiles.V!]!.improvement).toBeNull();
    expect(state.units[units.S!]!).toMatchObject({
      tile: tiles.V,
      xp: 5,
      order: { kind: 'goto', path: [2] },
    });
    expect(state.stats[0]?.['world.villages_entered']).toBe(1);
    expect(state.world.villageOffers[0]).toEqual({
      tile: tiles.V,
      unit: units.S,
      options: ['reward.experience', 'reward.culture'],
    });
    expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_TURN_BLOCKED',
      params: { kind: 'villageReward' },
    });
    expect(
      applyCommand(state, { type: 'MoveUnit', civ: 0, unit: units.S!, path: [2] }, ctx).ok,
    ).toBe(true);
    expect(
      applyCommand(state, { type: 'MoveUnit', civ: 0, unit: units.S!, path: [tiles.W!] }, ctx),
    ).toMatchObject({ ok: false, reason: 'ERR_WORLD_VILLAGE_PENDING' });
    expect(
      applyCommand(state, { type: 'ChooseVillageReward', civ: 0, reward: 'reward.faith' }, ctx),
    ).toMatchObject({ ok: false, reason: 'ERR_WORLD_NOT_OFFERED' });
    expect(
      applyCommand(state, { type: 'ChooseVillageReward', civ: 0, reward: 'reward.culture' }, ctx)
        .ok,
    ).toBe(true);
    expect(state.culture.civs[0]).toMatchObject({ culture: 150, lifetime: 150 });
    expect(state.world.lastVillageReward[0]).toBe('reward.culture');
    expect(state.world.villageOffers[0]).toBeNull();
    expect(
      applyCommand(state, { type: 'ChooseVillageReward', civ: 0, reward: 'reward.culture' }, ctx),
    ).toMatchObject({ ok: false, reason: 'ERR_WORLD_NO_OFFER' });
    return hashState(state);
  }
  expect(run()).toBe(run());
});

test('WP-076-AC5 WORLD-550: a missing XP recipient falls back to gold but records the selected reward', () => {
  const { state, ctx, units, tiles } = makeState(['gSgVgG'], {
    seed: 'village-1',
    units: {
      S: { owner: 0, type: 'unit.scout' },
      G: { owner: 0, type: 'unit.warrior' },
    },
  });
  state.world.villages.push(tiles.V!);
  expect(
    applyCommand(state, { type: 'MoveUnit', civ: 0, unit: units.S!, path: [tiles.V!] }, ctx).ok,
  ).toBe(true);
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => removeUnit(state, active, state.units[units.S!]!, 'killed', 3),
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  const chosen = applyCommand(
    state,
    { type: 'ChooseVillageReward', civ: 0, reward: 'reward.experience' },
    ctx,
  );
  if (!chosen.ok) throw new Error(chosen.reason);
  expect(chosen.events).toContainEqual(
    expect.objectContaining({
      type: 'VillageRewardGranted',
      civ: 0,
      tile: tiles.V,
      reward: 'reward.gold',
    }),
  );
  expect(state.civs[0]!.gold).toBe(500);
  expect(state.world.lastVillageReward[0]).toBe('reward.experience');
});

test('WP-076-AC5 WORLD-530 WORLD-550: one eligible reward grants immediately even if it was the last reward', () => {
  const base = testRuleset();
  const rules = { ...base, order: { ...base.order, reward: ['reward.gold'] } };
  const { state, ctx, units, tiles } = makeState(['gSgV'], {
    rules,
    units: { S: { owner: 0, type: 'unit.builder' } },
  });
  state.world.villages.push(tiles.V!);
  state.world.lastVillageReward[0] = 'reward.gold';
  const result = applyCommand(
    state,
    { type: 'MoveUnit', civ: 0, unit: units.S!, path: [tiles.V!] },
    ctx,
  );
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.some(({ type }) => type === 'VillageOfferMade')).toBe(false);
  expect(state.world.villageOffers[0]).toBeNull();
  expect(state.civs[0]!.gold).toBe(500);
});

test('WP-076-AC5 WORLD-550 TRADE-120: the Trader reward goes to the nearest city center without consuming a slot', () => {
  const { state, ctx, units, tiles } = makeState(['gSgBgV'], {
    units: {
      S: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.builder' },
      ],
      B: { owner: 0, type: 'unit.warrior' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.world.villageOffers[0] = {
    tile: tiles.V!,
    unit: units.B!,
    options: ['reward.trader', 'reward.gold'],
  };
  const result = applyCommand(
    state,
    { type: 'ChooseVillageReward', civ: 0, reward: 'reward.trader' },
    ctx,
  );
  expect(result.ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  expect(Object.values(state.units).find(({ type }) => type === 'unit.trader')).toMatchObject({
    owner: 0,
    tile: city.tile,
    homeCity: city.id,
    moves: 0,
  });
});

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
