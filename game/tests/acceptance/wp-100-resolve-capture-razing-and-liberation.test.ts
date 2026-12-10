import { expect, test } from 'vitest';
import type { Command } from '#rules/_generated/registry.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, validateCommand } from '#rules/api.ts';
import { captureOptions } from '#rules/cities/capture.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture(atWar = false) {
  const { state, ctx, tiles, units } = makeState(['gAg.g.g.gBg.g.gWgC'], {
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      C: { owner: 1, type: 'unit.settler' },
      W: { owner: 0, type: 'unit.swordsman' },
    },
  });
  if (atWar) {
    state.diplomacy.pairs['0:1'] = {
      met: 1,
      status: 'war',
      war: {
        since: 1,
        aggressor: 0,
        casusBelli: 'casus.surprise',
        points: {},
        cities: {},
        lastCityChangeTurn: 1,
        lastCombatTurn: null,
        lastKillTurn: null,
        jointPartners: {},
        separatePeaceAfter: null,
      },
      peaceTreatyUntil: null,
      lastPeaceTurn: null,
      friendship: null,
      defensivePact: null,
      alliance: null,
      treatyEndedTurn: null,
      treatyEndedBy: null,
    };
  }
  for (const [label, civ] of [
    ['A', 0],
    ['B', 1],
    ['C', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  state.meta.activeCiv = 0;
  const cityAt = (tile: number) => state.cities[state.map.tiles[tile]!.city!]!;
  const capital = cityAt(tiles.B!);
  const city = cityAt(tiles.C!);
  const runTransfer = (target: typeof city, to: number, how: 'captured' | 'returned' | 'ceded') =>
    transact(state, ctx, SYSTEMS, (tx) => transferCity(state, tx, target, to, how), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
  const resolve = (choice: 'keep' | 'raze' | 'liberate') =>
    applyCommand(state, { type: 'ResolveCapture', civ: 0, city: city.id, choice }, ctx);
  return { state, ctx, capital, city, runTransfer, resolve, attacker: state.units[units.W!]! };
}

function wartimeFixture() {
  return fixture(true);
}

test.each(['MeleeAttack', 'MoveUnit'] as const)(
  'WP-100-AC1 UNIT-740 UNIT-750 CITY-820: %s captures a zero-HP city without consuming an attack',
  (type) => {
    const { state, ctx, city, attacker } = wartimeFixture();
    city.hp = 0;
    city.wallHp = 75;
    const command: Command =
      type === 'MeleeAttack'
        ? { type, civ: 0, unit: attacker.id, target: city.tile }
        : { type, civ: 0, unit: attacker.id, path: [city.tile] };
    const result = applyCommand(state, command, ctx);
    if (!result.ok) throw new Error(result.reason);
    expect(
      result.events
        .filter(({ type }) => ['UnitMoved', 'CityTransferred', 'CombatResolved'].includes(type))
        .map(({ type }) => type),
    ).toEqual(['UnitMoved', 'CityTransferred']);
    expect(attacker).toMatchObject({ tile: city.tile, moves: 4, xp: 10, attacksThisTurn: 0 });
    expect(city).toMatchObject({ owner: 0, hp: 100, wallHp: 0 });
  },
);

test('WP-100-AC1 UNIT-740 UNIT-750 CITY-820: a melee attack zeroes a city and advances to capture it', () => {
  const { state, ctx, city, attacker } = wartimeFixture();
  city.hp = 1;
  const result = applyCommand(
    state,
    { type: 'MeleeAttack', civ: 0, unit: attacker.id, target: city.tile },
    ctx,
  );
  if (!result.ok) throw new Error(result.reason);
  expect(
    result.events.filter(({ type }) =>
      ['CombatResolved', 'UnitMoved', 'CityTransferred'].includes(type),
    ),
  ).toEqual([
    expect.objectContaining({
      type: 'CombatResolved',
      kind: 'melee',
      defender: expect.objectContaining({ id: city.id, hpBefore: 1, hpAfter: 0 }),
    }),
    expect.objectContaining({
      type: 'UnitMoved',
      unit: attacker.id,
      path: [city.tile],
      cause: 'advance',
    }),
    expect.objectContaining({ type: 'CityTransferred', city: city.id, to: 0, how: 'captured' }),
  ]);
  expect(attacker).toMatchObject({ tile: city.tile, moves: 0, xp: 10, attacksThisTurn: 1 });
  expect(city).toMatchObject({ owner: 0, hp: 100, wallHp: 0 });
});

test('WP-100-AC1 WP-100-AC2 WP-100-AC4 WP-100-AC5 CITY-810 CITY-820 CITY-830 CITY-890 CITY-900: transfer applies ordered population and capital changes', () => {
  const run = () => {
    const { state, capital, city, runTransfer } = fixture();
    expect(capital.hp).toBe(200);
    expect(capital.wallHp).toBe(0);
    Object.assign(capital, { population: 5, food: 12, overflow: 17, repeat: true, focus: 'gold' });
    expect(captureOptions(state, capital, 0)).toEqual(['keep']);
    const relevant = [
      'CityTransferred',
      'PopulationChanged',
      'CapitalMoved',
      'CaptureChoiceRequired',
    ];
    const events = runTransfer(capital, 0, 'captured').filter(({ type }) =>
      relevant.includes(type),
    );
    expect(events.map(({ type }) => type)).toEqual([
      'CityTransferred',
      'PopulationChanged',
      'CapitalMoved',
    ]);
    expect(capital).toMatchObject({
      owner: 0,
      population: 3,
      food: 0,
      overflow: 0,
      repeat: false,
      focus: 'balanced',
      captureChoice: null,
    });
    const palace = (tile: number) =>
      state.districts.byTile[tile]?.buildings.some(({ id }) => id === 'bld.palace');
    expect(state.civs[1]?.capital).toBe(city.id);
    expect(palace(capital.tile)).toBe(false);
    expect(palace(city.tile)).toBe(true);
    capital.food = 12;
    capital.wallHp = 75;
    const cession = runTransfer(capital, 1, 'ceded').filter(({ type }) => relevant.includes(type));
    expect(cession.map(({ type }) => type)).toEqual(['CityTransferred', 'CapitalMoved']);
    expect(capital).toMatchObject({
      owner: 1,
      population: 3,
      food: 12,
      wallHp: 0,
      captureChoice: null,
    });
    expect(state.civs[1]?.capital).toBe(capital.id);
    expect(palace(capital.tile)).toBe(true);
    expect(palace(city.tile)).toBe(false);
    return { events, cession };
  };
  expect(run()).toEqual(run());
});

test('WP-100-AC3 WP-100-AC6 CITY-850 CITY-860 CITY-870: pending decisions block other orders, while keep and raze resolve', () => {
  const { state, ctx, city, runTransfer, resolve } = fixture();
  const events = runTransfer(city, 0, 'captured');
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'CaptureChoiceRequired',
      city: city.id,
      civ: 0,
      options: ['keep', 'raze'],
    }),
  );
  expect(
    validateCommand(state, { type: 'RenameCity', civ: 0, city: city.id, name: 'New' }, ctx),
  ).toMatchObject({ ok: false, reason: 'ERR_CITY_CAPTURE_PENDING' });
  const before = structuredClone(state);
  expect(resolve('liberate')).toMatchObject({ ok: false, reason: 'ERR_CITY_CAPTURE_OPTION' });
  expect(state).toEqual(before);
  expect(resolve('keep').ok).toBe(true);
  expect(city.captureChoice).toBeNull();
  runTransfer(city, 1, 'ceded');
  runTransfer(city, 0, 'captured');
  const tile = state.map.tiles.findIndex((record, i) => record.city === city.id && i !== city.tile);
  Object.assign(state.map.tiles[tile]!, { improvement: 'imp.farm', pillaged: true, road: true });
  const raze = resolve('raze');
  if (!raze.ok) throw new Error(raze.reason);
  expect(raze.events[0]).toMatchObject({ type: 'CityRazed', city: city.id });
  expect(
    raze.events.find(
      ({ type, ...event }) => type === 'TileChanged' && 'tile' in event && event.tile === tile,
    ),
  ).toMatchObject({ fields: ['owner', 'improvement', 'pillaged'] });
  expect(raze.events.findIndex(({ type }) => type === 'CityRemoved')).toBeGreaterThan(1);
  expect(state.cities[city.id]).toBeUndefined();
  expect(state.map.tiles[tile]).toMatchObject({
    city: null,
    owner: null,
    improvement: null,
    pillaged: false,
    road: true,
  });
});

test('WP-100-AC2 WP-100-AC3 CITY-840 CITY-880: liberation returns a city to its living founder without capture losses', () => {
  const { city, runTransfer, resolve } = fixture();
  city.founder = 2;
  runTransfer(city, 0, 'captured');
  expect(city.captureChoice?.options).toEqual(['keep', 'raze', 'liberate']);
  city.food = 12;
  const result = resolve('liberate');
  if (!result.ok) throw new Error(result.reason);
  expect(result.events[0]).toMatchObject({
    type: 'CityTransferred',
    city: city.id,
    how: 'liberated',
    to: 2,
  });
  expect(city).toMatchObject({ owner: 2, food: 12, captureChoice: null });
});
