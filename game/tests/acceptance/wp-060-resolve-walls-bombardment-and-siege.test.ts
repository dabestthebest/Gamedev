import { expect, test } from 'vitest';
import { applyCommand, hashState, legalCommands, predict } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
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
