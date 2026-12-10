import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import type { GameEvent } from '#rules/_generated/registry.ts';
import { applyCommand, hashState, legalCommands, validateCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { transact } from '#rules/engine/transaction.ts';
import { distributeFollowers, majorityOf } from '#rules/religion/followers.ts';
import { makeState } from '#tests/support/makeState.ts';

const buddhism = 'religion.buddhism';
const islam = 'religion.islam';
const item = { kind: 'unit', id: 'unit.missionary' } as const;

function fixture() {
  const { state, ctx, tiles, units } = makeState(['gSgHgMg.g.gBg.gFgY'], {
    seed: 'wp-132',
    turn: 60,
    units: {
      S: { owner: 0, type: 'unit.settler' },
      M: { owner: 0, type: 'unit.missionary' },
      Y: { owner: 1, type: 'unit.settler' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.Y! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  const city = state.civs[0]!.capital!;
  const foreign = state.civs[1]!.capital!;
  const unit = state.units[units.M!]!;
  unit.charges = 2;
  state.religion.missionaries[unit.id] = { religion: buddhism, strength: 100 };
  state.tech.civs[0] = {
    known: ['tech.education'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  function setPressure(id: number, population: number, pressure: Record<string, number>) {
    const record = state.religion.cities[id]!;
    state.cities[id]!.population = population;
    record.pressure = pressure;
    record.followers = distributeFollowers(pressure, population);
    record.majority = majorityOf(record.followers, population);
    return record;
  }
  const round = () =>
    transact(state, ctx, SYSTEMS, (tx) => ROUND_STEPS.religionSpread(state, tx), {
      logged: new Set<GameEvent['type']>(),
      depthMax: 8,
      deliver: true,
    });
  return { state, ctx, city, foreign, tiles, unit, setPressure, round };
}

test('WP-132-AC2 WP-132-AC6 REL-600 REL-610 REL-620 REL-630: a faith purchase checks shrine, majority and cap before creating the Missionary', () => {
  const { state, ctx, tiles, city, unit, setPressure } = fixture();
  const cmd = { type: 'PurchaseItem', civ: 0, city, item, currency: 'faith' } as const;
  const buy = () => applyCommand(state, cmd, ctx);
  expect(buy()).toMatchObject({ ok: false, reason: 'ERR_REL_NO_SHRINE' });
  const tile = tiles.H!;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    cost: 540,
    progress: 540,
    hp: 100,
    strikeTurn: null,
    pillaged: false,
    buildings: [{ id: 'bld.shrine', builtAs: 'bld.shrine', turn: 60, pillaged: false }],
  };
  expect(buy()).toMatchObject({ ok: false, reason: 'ERR_REL_NO_MAJORITY' });
  setPressure(city, 1, { [buddhism]: 100 });
  expect(buy()).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_ENOUGH_FAITH' });
  state.civs[0]!.faith = 5000;
  const first = buy();
  expect(first).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ItemPurchased', cost: 1500 }),
    ]),
  });
  state.civs[0]!.faith = 5000;
  const before = hashState(state);
  expect(buy()).toMatchObject({ ok: false, reason: 'ERR_REL_MISSIONARY_CAP' });
  expect(hashState(state)).toBe(before);
  state.religion.religions[buddhism] = {
    id: buddhism,
    founder: 0,
    holyCity: city,
    customName: null,
    beliefs: ['bel.holy_order'],
    enhanced: true,
    founded: 1,
  };
  expect(legalCommands(state, 0, ctx)).toContainEqual(cmd);
  const third = buy();
  expect(third.ok).toBe(true);
  expect(state.civs[0]!.faith).toBe(3880);
  const purchased = Object.values(state.units).filter(({ id }) => id !== unit.id);
  expect(purchased).toHaveLength(2);
  for (const { id, charges } of purchased) {
    expect(charges).toBe(2);
    expect(state.religion.missionaries[id]).toEqual({ religion: buddhism, strength: 100 });
  }
});

test('WP-132-AC1 WP-132-AC3 WP-132-AC5 REL-635 REL-640 REL-650 REL-660: two spreads flip the city and consume the Missionary deterministically', () => {
  const run = () => {
    const { state, ctx, city, foreign, tiles, unit, setPressure } = fixture();
    const record = setPressure(city, 8, { none: 800 });
    const spread = { type: 'SpreadReligion', civ: 0, city, unit: unit.id } as const;
    expect(applyCommand(state, { ...spread, city: foreign }, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_REL_SPREAD_RANGE',
    });
    unit.tile = tiles.H!;
    expect(applyCommand(state, spread, ctx).ok).toBe(true);
    expect(record).toMatchObject({
      pressure: { none: 600, [buddhism]: 400 },
      followers: { none: 5, [buddhism]: 3 },
      majority: null,
    });
    expect(unit).toMatchObject({ charges: 1, moves: 0 });
    expect(applyCommand(state, spread, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_REL_NO_MOVES',
    });
    state.meta.turn++;
    unit.moves = unit.maxMoves;
    const result = applyCommand(state, spread, ctx);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    expect(
      result.events.filter(({ type }) =>
        ['CityConverted', 'ReligionSpread', 'UnitRemoved'].includes(type),
      ),
    ).toMatchObject([
      { type: 'CityConverted', cause: 'missionary', by: 0 },
      { type: 'ReligionSpread', amount: 400 },
      { type: 'UnitRemoved', cause: 'consumed' },
    ]);
    expect(record).toMatchObject({
      pressure: { none: 450, [buddhism]: 800 },
      followers: { none: 3, [buddhism]: 5 },
      majority: buddhism,
    });
    expect(state.religion.missionaries[unit.id]).toBeUndefined();
    return { events: result.events, hash: hashState(state) };
  };
  expect(run()).toEqual(run());
});

test('WP-132-AC4 REL-640 REL-670 REL-700 REL-710 REL-720: step 11 applies attrition and Inquisition blocks only opposing Missionaries', () => {
  const { state, ctx, city, foreign, unit, tiles, setPressure, round } = fixture();
  const record = setPressure(city, 6, { none: 200, [buddhism]: 600, [islam]: 1000 });
  state.religion.religions[buddhism] = {
    id: buddhism,
    founder: 0,
    holyCity: city,
    customName: null,
    beliefs: [],
    enhanced: false,
    founded: 1,
  };
  state.civs[0]!.faith = 2000;
  const launch = { type: 'LaunchInquisition', civ: 0, city } as const;
  expect(applyCommand(state, launch, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'InquisitionLaunched', city, civ: 0 }),
    ]),
  });
  expect(state.civs[0]!.faith).toBe(500);
  expect(record).toMatchObject({
    pressure: { none: 200, [buddhism]: 600, [islam]: 250 },
    followers: { none: 1, [buddhism]: 4, [islam]: 1 },
    majority: buddhism,
    immuneUntil: 70,
    inquisitionReadyTurn: 70,
  });
  state.meta.turn = 69;
  expect(applyCommand(state, launch, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_REL_INQUISITION_COOLDOWN',
  });
  const carried = state.religion.missionaries[unit.id]!;
  unit.tile = tiles.H!;
  const spread = { type: 'SpreadReligion', civ: 0, city, unit: unit.id } as const;
  expect(validateCommand(state, spread, ctx)).toEqual({ ok: true });
  carried.religion = islam;
  expect(applyCommand(state, spread, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_REL_CITY_IMMUNE',
  });
  round();
  expect(record.immuneUntil).toBeNull();
  expect(record.inquisitionReadyTurn).toBeNull();
  state.meta.turn = 70;
  expect(validateCommand(state, spread, ctx)).toEqual({ ok: true });
  unit.tile = tiles.F! - 1;
  addPair(state, pairKey(0, 1)).met = 60;
  expect(state.map.tiles[tiles.F!]!.owner).toBe(1);
  expect(
    applyCommand(state, { type: 'MoveUnit', civ: 0, unit: unit.id, path: [tiles.F!] }, ctx).ok,
  ).toBe(true);
  round();
  expect(carried.strength).toBe(75);
  expect(applyCommand(state, { ...spread, city: foreign }, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ReligionSpread', amount: 300 }),
    ]),
  });
  round();
  round();
  const events = round();
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'UnitRemoved', unit: unit.id, cause: 'expired' }),
  );
  expect(state.religion.missionaries[unit.id]).toBeUndefined();
});
