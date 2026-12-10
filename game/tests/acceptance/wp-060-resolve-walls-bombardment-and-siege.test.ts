import { expect, test } from 'vitest';
import { applyCommand, fogState, hashState, legalCommands, predict } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { transact } from '#rules/engine/transaction.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-060-AC1 WP-060-AC2 UNIT-650 UNIT-730: production and purchases add incremental wall HP', () => {
  const { state, ctx, units } = makeState(['gSg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  state.civs[0]!.gold = 20000;
  state.tech.civs[0] = {
    known: ['tech.masonry', 'tech.castles', 'tech.metallurgy'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const center = state.cities[city]!;
  for (const id of ['bld.ancient_walls', 'bld.medieval_walls', 'bld.renaissance_walls'] as const) {
    const item = { kind: 'building', id } as const;
    const queue = { type: 'SetQueue', civ: 0, city, items: [item], repeat: false } as const;
    const purchase = { type: 'PurchaseItem', civ: 0, city, item, currency: 'gold' } as const;
    expect(legalCommands(state, 0, ctx)).toContainEqual(queue);
    expect(legalCommands(state, 0, ctx)).toContainEqual(purchase);
    const before = center.wallHp;
    if (id === 'bld.ancient_walls') {
      expect(applyCommand(state, { ...queue, items: [item] }, ctx).ok).toBe(true);
      expect(center.wallHp).toBe(before);
      const events = processRound(
        state,
        ctx,
        SYSTEMS,
        { production: ROUND_STEPS.production },
        {
          production: { [city]: 800 },
        },
      );
      expect(events).toContainEqual(
        expect.objectContaining({ type: 'BuildingCompleted', building: id }),
      );
      expect(center.wallHp).toBe(75);
      center.wallHp = 30;
    } else {
      expect(applyCommand(state, purchase, ctx).ok).toBe(true);
      expect(center.wallHp).toBe(before + 75);
    }
  }
});

test('WP-060 UNIT-650 UNIT-730: Steel grants urban wall HP and obsoletes queued walls without blocking production', () => {
  const { state, ctx, units } = makeState(['gSg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.tech.civs[0] = {
    known: [],
    queue: ['tech.steel'],
    progress: {},
    boosted: {},
    overflow: 100000,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect(processRound(state, ctx, SYSTEMS, { research: ROUND_STEPS.research }, {})).toContainEqual(
    expect.objectContaining({ type: 'TechResearched', tech: 'tech.steel' }),
  );
  expect(city.wallHp).toBe(300);
  const monument = { kind: 'building', id: 'bld.monument' } as const;
  city.queue = [{ kind: 'building', id: 'bld.ancient_walls' }, monument];
  const events = processRound(
    state,
    ctx,
    SYSTEMS,
    { production: ROUND_STEPS.production },
    { production: { [city.id]: 500 } },
  );
  expect(events.filter(({ type }) => type === 'BuildingCompleted')).toMatchObject([
    { building: monument.id },
  ]);
  expect(city.queue).toEqual([]);
  expect(city.wallHp).toBe(300);
});

test('WP-060-AC3 UNIT-730: the half-known Steel transition adds only the increase in wall capacity', () => {
  const { state, ctx, tiles } = makeState(['gCg.g.g.gFg.'], {
    civs: [
      { civType: 'civ.rome' },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { kind: 'cityState' },
    ],
  });
  transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      createCityStateCity(state, tx, 3, tiles.C!, []);
      createCityStateCity(state, tx, 4, tiles.F!, []);
    },
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  const cityState = state.cities[state.map.tiles[tiles.C!]!.city!]!;
  const freeCity = state.cities[state.map.tiles[tiles.F!]!.city!]!;
  state.districts.byTile[cityState.tile]!.buildings.push({
    id: 'bld.ancient_walls',
    builtAs: 'bld.ancient_walls',
    pillaged: false,
    turn: 1,
  });
  cityState.wallHp = 20;
  const researchSteel = (civ: number) => {
    state.tech.civs[civ] = {
      known: [],
      queue: ['tech.steel'],
      progress: {},
      boosted: {},
      overflow: 100000,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    return processRound(state, ctx, SYSTEMS, { research: ROUND_STEPS.research }, {});
  };
  expect(researchSteel(0)).toContainEqual(
    expect.objectContaining({ type: 'TechResearched', tech: 'tech.steel', civ: 0 }),
  );
  expect([cityState.wallHp, freeCity.wallHp]).toEqual([20, 0]);
  researchSteel(1);
  expect([cityState.wallHp, freeCity.wallHp]).toEqual([245, 300]);
  researchSteel(2);
  expect([cityState.wallHp, freeCity.wallHp]).toEqual([245, 300]);
});

test('WP-060-AC1 UNIT-660 UNIT-700 UNIT-710 UNIT-720: walls absorb and discard excess damage, and siege prevents recovery', () => {
  const { state, ctx, units } = makeState(['gSgW'], {
    units: { S: { owner: 0, type: 'unit.settler' }, W: { owner: 3, type: 'unit.warrior' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.districts.byTile[city.tile]!.buildings.push({
    id: 'bld.ancient_walls',
    builtAs: 'bld.ancient_walls',
    pillaged: false,
    turn: 1,
  });
  city.wallHp = 1;
  state.meta.activeCiv = 3;
  const command = { type: 'MeleeAttack', civ: 3, unit: units.W!, target: city.tile } as const;
  expect(legalCommands(state, 3, ctx)).toContainEqual(command);
  const before = hashState(state);
  expect(predict(state, ctx, command)?.expected).toMatchObject({
    wallsDamage: 1,
    defender: { damage: 0 },
  });
  expect(hashState(state)).toBe(before);
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'CombatResolved',
        wallsDamage: 1,
        defender: expect.objectContaining({
          kind: 'city',
          hpAfter: 200,
          damage: 0,
        }),
      }),
      expect.objectContaining({ type: 'WallsDestroyed', city: city.id }),
    ]),
  });
  const heal = () =>
    processRound(state, ctx, SYSTEMS, { cityDefense: ROUND_STEPS.cityDefense }, {});
  city.hp = 140;
  state.meta.turn += 3;
  heal();
  expect(city).toMatchObject({ hp: 140, wallHp: 0 });
  delete state.units[units.W!];
  state.meta.turn--;
  heal();
  expect(city).toMatchObject({ hp: 160, wallHp: 0 });
  state.meta.turn++;
  heal();
  expect(city).toMatchObject({ hp: 180, wallHp: 25 });
});

test('WP-060-AC1 UNIT-270 UNIT-280 UNIT-700 UNIT-710 UNIT-720: Scout ZOC closes an unoccupied siege approach', () => {
  const { state, ctx, units } = makeState(['gSg.gR'], {
    units: { S: { owner: 0, type: 'unit.settler' }, R: { owner: 3, type: 'unit.scout' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.districts.byTile[city.tile]!.buildings.push({
    id: 'bld.ancient_walls',
    builtAs: 'bld.ancient_walls',
    pillaged: false,
    turn: 1,
  });
  city.hp = 140;
  city.wallHp = 25;
  const heal = () =>
    processRound(state, ctx, SYSTEMS, { cityDefense: ROUND_STEPS.cityDefense }, {});
  heal();
  expect(city).toMatchObject({ hp: 140, wallHp: 25 });
  delete state.units[units.R!];
  heal();
  expect(city).toMatchObject({ hp: 160, wallHp: 50 });
});

test('WP-060-AC1 UNIT-500 UNIT-660: allies next to a city do not grant flanking against its walls', () => {
  const { state, ctx, units } = makeState(['gSgW', ' gAg.'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      W: { owner: 3, type: 'unit.warrior' },
      A: { owner: 3, type: 'unit.warrior' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.districts.byTile[city.tile]!.buildings.push({
    id: 'bld.ancient_walls',
    builtAs: 'bld.ancient_walls',
    pillaged: false,
    turn: 1,
  });
  city.wallHp = 75;
  state.meta.activeCiv = 3;
  const command = { type: 'MeleeAttack', civ: 3, unit: units.W!, target: city.tile } as const;
  const preview = predict(state, ctx, command);
  expect(preview?.strength.attacker.total).toBe(20);
  expect(preview?.strength.attacker.parts).not.toContainEqual(
    expect.objectContaining({ label: 'BD_COMBAT_FLANKING' }),
  );
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'CombatResolved',
        attacker: expect.objectContaining({ strength: 20 }),
      }),
    ]),
  });
});

test('WP-060-AC1 UNIT-470 UNIT-540 UNIT-630: a badly wounded city retaliates with at least 1 strength', () => {
  const { state, ctx, units, tiles } = makeState(['gFg.g.g.gSgW'], {
    units: {
      F: { owner: 0, type: 'unit.settler' },
      S: { owner: 0, type: 'unit.settler' },
      W: { owner: 3, type: 'unit.warrior' },
    },
  });
  for (const unit of [units.F!, units.S!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const city = state.cities[state.map.tiles[tiles.S!]!.city!]!;
  city.hp = 10;
  state.meta.activeCiv = 3;
  const command = { type: 'MeleeAttack', civ: 3, unit: units.W!, target: city.tile } as const;
  const preview = predict(state, ctx, command);
  expect(preview?.strength.defender).toMatchObject({
    total: 1,
    parts: expect.arrayContaining([expect.objectContaining({ op: 'clamp', value: 1 })]),
  });
  expect(preview?.expected.attacker.damage).toBe(14);
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'CombatResolved',
        defender: expect.objectContaining({ kind: 'city', strength: 1 }),
      }),
    ]),
  });
});

test('WP-060-AC1 WP-060-AC5 UNIT-650 UNIT-670 UNIT-590: a walled city strikes once per turn without retaliation', () => {
  const { state, ctx, units, tiles } = makeState(['gSg.gW'], {
    units: { S: { owner: 0, type: 'unit.settler' }, W: { owner: 3, type: 'unit.warrior' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const cmd = { type: 'CityStrike', civ: 0, city: city.id, target: tiles.W! } as const;
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_COMBAT_CANNOT_STRIKE',
  });
  city.wallHp = 75;
  expect(legalCommands(state, 0, ctx)).toContainEqual(cmd);
  const before = hashState(state);
  expect(predict(state, ctx, cmd)).toMatchObject({
    strength: { attacker: { total: 15 } },
    expected: { defender: { damage: 25, xp: 2 }, attacker: { damage: 0 } },
  });
  expect(hashState(state)).toBe(before);
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'CombatResolved',
        kind: 'cityStrike',
        rolls: [expect.any(Number)],
        attacker: expect.objectContaining({ kind: 'city', damage: 0 }),
        defender: expect.objectContaining({ kind: 'unit', id: units.W }),
      }),
    ]),
  });
  expect(city.strikeTurn).toBe(state.meta.turn);
  expect(state.units[units.W!]!.hp).toBeLessThan(100);
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_COMBAT_STRIKE_USED',
  });
  state.meta.turn++;
  expect(legalCommands(state, 0, ctx)).toContainEqual(cmd);
  city.hp = 0;
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_COMBAT_CANNOT_STRIKE',
  });
});

test('WP-060-AC2 UNIT-440 UNIT-680 UNIT-710: Encampments initialize, strike, shield units, take damage and recover', () => {
  const { state, ctx, units, tiles } = makeState(['gSgGgW'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      G: { owner: 0, type: 'unit.warrior' },
      W: { owner: 3, type: 'unit.warrior' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.G!;
  const district = (state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.encampment',
    builtAs: 'dist.encampment',
    complete: true,
    progress: 0,
    cost: 0,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  });
  const scope = { tiles: [tile], civs: [0], global: false };
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_state, active) =>
        active.emit(
          { type: 'DistrictCompleted', district: district.type, city: city.id, tile },
          scope,
        ),
    },
    {},
  );
  expect(district.hp).toBe(100);
  const strike = { type: 'EncampmentStrike', civ: 0, district: tile, target: tiles.W! } as const;
  expect(applyCommand(state, strike, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_COMBAT_CANNOT_STRIKE',
  });
  city.wallHp = 75;
  expect(legalCommands(state, 0, ctx)).toContainEqual(strike);
  expect(applyCommand(state, strike, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'CombatResolved',
        kind: 'encampmentStrike',
        attacker: expect.objectContaining({ kind: 'district', tile }),
      }),
    ]),
  });
  expect(city.strikeTurn).toBeNull();
  expect(district.strikeTurn).toBe(state.meta.turn);
  state.meta.activeCiv = 3;
  const attack = { type: 'MeleeAttack', civ: 3, unit: units.W!, target: tile } as const;
  expect(legalCommands(state, 3, ctx)).toContainEqual(attack);
  expect(applyCommand(state, attack, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'CombatResolved',
        wallsDamage: 0,
        defender: expect.objectContaining({ kind: 'district', tile }),
      }),
    ]),
  });
  expect(state.units[units.G!]!.hp).toBe(100);
  expect(district.hp).toBeLessThan(100);
  expect(city.wallHp).toBe(75);
  delete state.units[units.W!];
  district.hp = 40;
  processRound(state, ctx, SYSTEMS, { cityDefense: ROUND_STEPS.cityDefense }, {});
  expect(district.hp).toBe(60);
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_state, active) =>
        active.emit({ type: 'DistrictRepaired', tile, building: null }, scope),
    },
    {},
  );
  expect(district.hp).toBe(100);
});

test.each([false, true])(
  'WP-060-AC2 UNIT-440 UNIT-580 UNIT-690: melee advances into defeated Encampments when the garrison is gone (garrison: %s)',
  (garrisoned) => {
    const { state, ctx, tiles, units } = makeState(['gSg.gEgW'], {
      units: {
        S: { owner: 0, type: 'unit.settler' },
        ...(garrisoned ? { E: { owner: 0, type: 'unit.warrior', hp: 1 } as const } : {}),
        W: { owner: 3, type: 'unit.warrior' },
      },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
    const city = state.civs[0]!.capital!;
    const tile = tiles.E!;
    state.map.tiles[tile]!.owner = 0;
    const district = (state.districts.byTile[tile] = {
      tile,
      city,
      type: 'dist.encampment',
      builtAs: 'dist.encampment',
      complete: true,
      progress: 750,
      cost: 750,
      hp: 1,
      pillaged: false,
      strikeTurn: null,
      buildings: [],
    });
    state.meta.activeCiv = 3;
    const unit = state.units[units.W!]!;
    const attack = () =>
      applyCommand(state, { type: 'MeleeAttack', civ: 3, unit: unit.id, target: tile }, ctx);
    let result = attack();
    expect(result.ok).toBe(true);
    expect(district.hp).toBe(0);
    if (garrisoned) {
      expect(unit.tile).toBe(tiles.W);
      expect(district.pillaged).toBe(false);
      expect(state.units[units.E!]!.hp).toBe(1);
      unit.moves = unit.maxMoves;
      unit.attacksThisTurn = 0;
      result = attack();
      expect(state.units[units.E!]).toBeUndefined();
    }
    expect(result.ok && result.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'UnitMoved', cause: 'advance', path: [tile] }),
        expect.objectContaining({ type: 'DistrictCaptured', tile, by: 3 }),
      ]),
    );
    expect(unit.tile).toBe(tile);
    expect(district.pillaged).toBe(true);
    expect(state.cities[city]!.owner).toBe(0);
  },
);

test.each(['MoveUnit', 'MeleeAttack'] as const)(
  'WP-060-AC2 UNIT-690 UNIT-760 MAP-970: %s entry into a defeated Encampment captures its Builder',
  (command) => {
    const { state, ctx, tiles, units } = makeState(['gSg.gBgW'], {
      activeCiv: 1,
      units: {
        S: { owner: 1, type: 'unit.settler' },
        B: { owner: 1, type: 'unit.builder' },
        W: { owner: 0, type: 'unit.warrior' },
      },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
    const city = state.civs[1]!.capital!;
    const tile = tiles.B!;
    const builder = state.units[units.B!]!;
    builder.charges = 2;
    builder.order = { kind: 'sleep' };
    state.diplomacy.pairs['0:1'] = {
      met: 1,
      status: 'war',
      war: null,
      peaceTreatyUntil: null,
      lastPeaceTurn: null,
      friendship: null,
      defensivePact: null,
      alliance: null,
      treatyEndedTurn: null,
      treatyEndedBy: null,
    };
    state.map.tiles[tile]!.owner = 1;
    const district = (state.districts.byTile[tile] = {
      tile,
      city,
      type: 'dist.encampment',
      builtAs: 'dist.encampment',
      complete: true,
      progress: 750,
      cost: 750,
      hp: command === 'MoveUnit' ? 0 : 1,
      pillaged: false,
      strikeTurn: null,
      buildings: [{ id: 'bld.barracks', builtAs: 'bld.barracks', pillaged: false, turn: 1 }],
    });
    state.meta.activeCiv = 0;
    const unit = units.W!;
    expect(fogState(state, ctx, 0, tiles.S!)).toBe('unexplored');
    const result = applyCommand(
      state,
      command === 'MoveUnit'
        ? { type: command, civ: 0, unit, path: [tile] }
        : { type: command, civ: 0, unit, target: tile },
      ctx,
    );
    expect(result.ok && result.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ type: 'UnitCaptured', unit: builder.id, from: 1, to: 0, tile }),
        expect.objectContaining({ type: 'DistrictCaptured', tile, by: 0 }),
      ]),
    );
    expect(result.ok && result.events.filter(({ type }) => type === 'TilesRevealed')).toEqual([
      expect.objectContaining({ type: 'TilesRevealed', civ: 0, tiles: [tiles.S], unit }),
    ]);
    expect(builder).toMatchObject({ owner: 0, moves: 0, order: null, charges: 2, tile });
    expect(state.units[unit]!.tile).toBe(tile);
    expect(district).toMatchObject({ hp: 0, pillaged: true, buildings: [{ pillaged: true }] });
    expect(state.cities[city]!.owner).toBe(1);
    expect(state.map.tiles[tile]!.owner).toBe(1);
  },
);

test('WP-060-AC1 WP-060-AC5 UNIT-440 UNIT-660: a Catapult bombards walls only if it has not moved', () => {
  const { state, ctx, units } = makeState(['gSg.gC'], {
    units: { S: { owner: 0, type: 'unit.settler' }, C: { owner: 3, type: 'unit.catapult' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  city.wallHp = 75;
  state.meta.activeCiv = 3;
  ctx.cache.visible.set(3, new Set([city.tile]));
  const unit = state.units[units.C!]!;
  const attack = { type: 'RangedAttack', civ: 3, unit: unit.id, target: city.tile } as const;
  unit.movedTurn = state.meta.turn;
  expect(applyCommand(state, attack, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_COMBAT_SIEGE_MOVED',
  });
  expect(city.wallHp).toBe(75);
  unit.movedTurn = state.meta.turn - 1;
  expect(applyCommand(state, attack, ctx).ok).toBe(true);
  expect(city.wallHp).toBeLessThan(75);
  expect(city.hp).toBe(200);
  expect(unit.hp).toBe(100);
});

test('WP-060-AC1 UNIT-350 UNIT-400 UNIT-670: a naval melee unit can hit a coastal city and be struck from shore', () => {
  const { state, ctx, units, tiles } = makeState(['gS~W'], {
    units: { S: { owner: 0, type: 'unit.settler' }, W: { owner: 3, type: 'unit.warrior' } },
  });
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      'unit.galley': {
        ...ctx.rules.records['unit.warrior'],
        class: 'uclass.naval_melee',
        domain: 'naval',
      },
    },
  };
  const active = { ...ctx, rules };
  state.units[units.W!]!.type = 'unit.galley';
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, active).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  city.wallHp = 75;
  const strike = { type: 'CityStrike', civ: 0, city: city.id, target: tiles.W! } as const;
  expect(predict(state, active, strike)?.strength.defender.total).toBe(20);
  expect(applyCommand(state, strike, active).ok).toBe(true);
  state.meta.activeCiv = 3;
  const attack = { type: 'MeleeAttack', civ: 3, unit: units.W!, target: city.tile } as const;
  expect(applyCommand(state, attack, active)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'CombatResolved',
        defender: expect.objectContaining({ kind: 'city', damage: 0 }),
        wallsDamage: expect.any(Number),
      }),
    ]),
  });
  expect(city.wallHp).toBeLessThan(75);
  expect(state.units[units.W!]!.tile).toBe(tiles.W);
});

test('WP-060 UNIT-350 UNIT-370: a convoy targets the ship first and an exposed passenger uses world-era defence', () => {
  const { state, ctx, tiles, units } = makeState(['~A~C'], {
    units: {
      A: { owner: 0, type: 'unit.warrior' },
      C: [
        { owner: 2, type: 'unit.warrior', embarked: true },
        { owner: 2, type: 'unit.builder' },
      ],
    },
  });
  const rules = {
    ...ctx.rules,
    records: {
      ...ctx.rules.records,
      'unit.galley': {
        ...ctx.rules.records['unit.warrior'],
        class: 'uclass.naval_melee',
        domain: 'naval',
        cs: 30,
      },
    },
  };
  const active = { ...ctx, rules };
  const [passenger, escort] = Object.values(state.units).filter(({ owner }) => owner === 2);
  Object.assign(state.units[units.A!]!, { type: 'unit.galley', embarked: false });
  Object.assign(escort!, { type: 'unit.galley', embarked: false, hp: 1 });
  state.eras.world = 'era.industrial';
  const attack = { type: 'MeleeAttack', civ: 0, unit: units.A!, target: tiles.C! } as const;
  expect(predict(state, active, attack)?.strength.defender.parts[0]?.value).toBe(30);
  const result = applyCommand(state, attack, active);
  if (!result.ok) throw new Error(result.reason);
  expect(result.events).toContainEqual(
    expect.objectContaining({
      type: 'CombatResolved',
      defender: expect.objectContaining({ kind: 'unit', id: escort!.id }),
    }),
  );
  expect(state.units[units.A!]!.tile).toBe(tiles.A);
  expect(state.units[passenger!.id]?.hp).toBe(100);
  Object.assign(state.units[units.A!]!, { moves: 8, attacksThisTurn: 0 });
  expect(predict(state, active, attack)?.strength.defender.total).toBe(50);
});
