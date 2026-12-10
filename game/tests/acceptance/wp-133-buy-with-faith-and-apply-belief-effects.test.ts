import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState, promiseBreaks, validateCommand } from '#rules/api.ts';
import { amenitySurplus } from '#rules/cities/amenities.ts';
import { cityHousing, cityYields } from '#rules/cities/economy.ts';
import { predict } from '#rules/combat/land.ts';
import { cultureOf } from '#rules/culture/grants.ts';
import type { District } from '#rules/districts/slice.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { attitude, viewOf } from '#rules/diplomacy/selectors.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { majorChange } from '#rules/loyalty/change.ts';
import { religiousPrice } from '#rules/cities/religiousPrice.ts';
import { recomputeFollowers } from '#rules/religion/followers.ts';
import type { BeliefId, CityId, DistrictTypeId, ReligionId } from '#rules/state/ids.ts';
import { makeState } from '#tests/support/makeState.ts';

const buddhism = 'religion.buddhism';
const islam = 'religion.islam';

function fixture() {
  const { state, ctx, tiles, units } = makeState(['gHgSgCg.g.g.g.gWgYgM'], {
    seed: 'wp-133',
    turn: 60,
    units: {
      S: { owner: 0, type: 'unit.settler' },
      Y: { owner: 1, type: 'unit.settler' },
      M: { owner: 0, type: 'unit.missionary' },
      W: { owner: 0, type: 'unit.warrior' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.Y! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  addPair(state, pairKey(0, 1)).met = 60;
  const city = state.cities[state.civs[0]!.capital!]!;
  const foreign = state.cities[state.civs[1]!.capital!]!;
  state.tech.civs[0] = {
    known: ['tech.astrology', 'tech.drama_poetry', 'tech.writing'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  function site(tile: number, type: DistrictTypeId): District {
    return (state.districts.byTile[tile] = {
      tile,
      city: city.id,
      type,
      builtAs: type,
      complete: true,
      cost: 540,
      progress: 540,
      hp: 100,
      strikeTurn: null,
      pillaged: false,
      buildings: [],
    });
  }
  const holySite = site(tiles.H!, 'dist.holy_site');
  site(tiles.C!, 'dist.campus');
  const run = (fn: Parameters<typeof transact<typeof ctx.rules>>[3]) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 8, deliver: true });
  function religion(id: ReligionId, founder: number, holyCity: CityId, beliefs: BeliefId[]) {
    state.religion.religions[id] = {
      id,
      founder,
      holyCity,
      beliefs,
      customName: null,
      enhanced: true,
      founded: 1,
    };
  }
  function pressure(id: CityId, values: Record<string, number>) {
    state.religion.cities[id]!.pressure = values;
    return run((tx) => recomputeFollowers(state, tx, id, 'population'));
  }
  return { state, ctx, city, foreign, holySite, units, tiles, run, religion, pressure };
}

test('WP-133-AC1 WP-133-AC2 REL-800 REL-810 REL-820 REL-830: ordinary faith buys Shrine and Temple; Jesuit Education permits its own districts only', () => {
  const { state, ctx, city, holySite, pressure, religion } = fixture();
  const buy = (id: `bld.${string}`) =>
    ({
      type: 'PurchaseItem',
      civ: 0,
      city: city.id,
      item: { kind: 'building', id },
      currency: 'faith',
    }) as const;
  const shrine = buy('bld.shrine');
  const before = hashState(state);
  expect(applyCommand(state, shrine, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_ENOUGH_FAITH',
  });
  expect(hashState(state)).toBe(before);
  state.civs[0]!.faith = 10000;
  state.civs[0]!.difficulty = 'diff.deity';
  expect(applyCommand(state, shrine, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'ItemPurchased', cost: 1100 }),
    ]),
  });
  expect(applyCommand(state, buy('bld.temple'), ctx).ok).toBe(true);
  expect(state.civs[0]!.faith).toBe(7000);
  const library = buy('bld.library');
  expect(validateCommand(state, library, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_PURCHASABLE',
  });
  religion(buddhism, 0, city.id, ['bel.jesuit_education', 'bel.stupa']);
  pressure(city.id, { [buddhism]: 100 });
  expect(validateCommand(state, library, ctx).ok).toBe(true);
  const beforeStupa = amenitySurplus(state, ctx, city);
  expect(applyCommand(state, buy('bld.stupa'), ctx).ok).toBe(true);
  expect(holySite.buildings.map(({ id }) => id)).toContain('bld.stupa');
  expect(amenitySurplus(state, ctx, city)).toBe(beforeStupa + 1);
  pressure(city.id, { [islam]: 100 });
  expect(validateCommand(state, library, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_PURCHASABLE',
  });
  expect(
    validateCommand(state, { ...shrine, item: { kind: 'unit', id: 'unit.warrior' } }, ctx).ok,
  ).toBe(false);
});

test('WP-133-AC3 REL-840 REL-900 REL-910 REL-920: belief effects follow city majority and loyalty uses founded religion', () => {
  const { state, ctx, city, foreign, holySite, pressure, religion } = fixture();
  religion(buddhism, 1, foreign.id, ['bel.feed_the_world']);
  for (const id of ['bld.shrine', 'bld.temple'] as const)
    holySite.buildings.push({ id, builtAs: id, turn: 60, pillaged: false });
  const originalHousing = cityHousing(state, ctx, city);
  pressure(city.id, { [buddhism]: 100 });
  pressure(foreign.id, { [buddhism]: 100 });
  expect(cityHousing(state, ctx, city)).toBe(originalHousing + 2);
  expect(
    cityYields(state, ctx, city)
      .food.parts.filter(({ source }) => source?.id === 'bel.feed_the_world')
      .map(({ value }) => value),
  ).toEqual([20, 40]);
  expect(majorChange(state, ctx, city).parts).not.toContainEqual(
    expect.objectContaining({ label: 'BD_LOY_RELIGION' }),
  );
  expect(majorChange(state, ctx, foreign).parts).toContainEqual(
    expect.objectContaining({ label: 'BD_LOY_RELIGION', value: 30 }),
  );
  for (const [from, to] of [
    [0, 1],
    [1, 0],
  ] as const)
    expect(attitude(state, ctx.rules, from, to)?.lines).toContainEqual(
      expect.objectContaining({ key: 'attitude.shared_faith' }),
    );
  pressure(city.id, { [islam]: 100 });
  expect(cityHousing(state, ctx, city)).toBe(originalHousing);
  pressure(foreign.id, { [islam]: 100 });
  expect(majorChange(state, ctx, foreign).parts).toContainEqual(
    expect.objectContaining({ label: 'BD_LOY_RELIGION', value: -30 }),
  );
  const before = religiousPrice(state, ctx, city, 'unitReligious');
  cultureOf(state, 0).policies.push('pol.piety_theocracy');
  expect(religiousPrice(state, ctx, city, 'unitReligious')).toBe(
    Math.floor((before / 10) * 0.75) * 10,
  );
});

test('WP-133-AC4 WP-133-AC6 REL-930 REL-940 REL-950 REL-960: conversion counts the former state religion, and breaking a promise uses the same spread event', () => {
  const simulate = () => {
    const { state, ctx, city, foreign, units, run, pressure, religion } = fixture();
    religion(buddhism, 0, city.id, ['bel.tithe']);
    pressure(foreign.id, { [islam]: 100 });
    const unit = state.units[units.M!]!;
    unit.charges = 2;
    state.religion.missionaries[unit.id] = { religion: buddhism, strength: 100 };
    const cmd = { type: 'SpreadReligion', civ: 0, city: foreign.id, unit: unit.id } as const;
    expect(applyCommand(state, cmd, ctx).ok).toBe(true);
    const view = viewOf(state, 1, 0)!;
    expect(view.modifiers).toContainEqual(
      expect.objectContaining({ key: 'attitude.converted_our_cities', value: -20, expires: 90 }),
    );
    view.promises.push({ kind: 'promise.stop_converting', made: 60, until: 90, state: 'active' });
    unit.moves = unit.maxMoves;
    expect(promiseBreaks(state, ctx.rules, cmd)).toEqual([
      { asker: 1, promise: 'promise.stop_converting' },
    ]);
    const result = applyCommand(state, cmd, ctx);
    expect(result).toMatchObject({
      ok: true,
      events: expect.arrayContaining([
        expect.objectContaining({ type: 'PromiseBroken', by: 0, to: 1 }),
      ]),
    });
    const record = structuredClone(state.religion.cities[foreign.id]);
    run((tx) => transferCity(state, tx, foreign, 0, 'ceded'));
    expect(state.religion.cities[foreign.id]).toEqual(record);
    expect(state.religion.religions[buddhism]?.holyCity).toBe(city.id);
    state.civs[0]!.alive = false;
    run((tx) =>
      tx.emit({ type: 'CivEliminated', civ: 0, by: 1 }, { tiles: [], civs: [0, 1], global: false }),
    );
    expect(state.religion.religions[buddhism]?.founder).toBe(0);
    expect(
      ctx
        .providedEffects?.(state, ctx, { kind: 'civ', civ: 0 })
        .some(({ source }) => source.kind === 'belief'),
    ).toBe(false);
    return { result, hash: hashState(state) };
  };
  expect(simulate()).toEqual(simulate());
});

test('WP-133-AC3 REL-420: Crusade adds strength when attacking a foreign following city only', () => {
  const { state, ctx, city, foreign, units, tiles, pressure, religion } = fixture();
  const pair = addPair(state, pairKey(0, 1));
  pair.status = 'war';
  state.units[units.W!]!.tile = tiles.W!;
  religion(buddhism, 0, city.id, ['bel.crusade']);
  pressure(foreign.id, { [buddhism]: 100 });
  const attack = { type: 'MeleeAttack', civ: 0, unit: units.W!, target: foreign.tile } as const;
  expect(validateCommand(state, attack, ctx)).toMatchObject({ ok: true });
  const strength = () => predict(state, ctx, attack)?.strength.attacker.parts;
  expect(strength()).toContainEqual(expect.objectContaining({ label: 'bel.crusade', value: 5 }));
  pressure(foreign.id, { [islam]: 100 });
  expect(strength()).not.toContainEqual(expect.objectContaining({ label: 'bel.crusade' }));
});

test('WP-133-AC5 REL-970 REL-980 REL-990: razing clears pressure, non-majors cannot purge, and founding triggers Theology', () => {
  const { state, ctx, city, foreign, run, religion, pressure } = fixture();
  religion(buddhism, 0, city.id, []);
  pressure(foreign.id, { [buddhism]: 100 });
  const free = state.civs.find(({ kind }) => kind === 'freeCities')!;
  run((tx) => transferCity(state, tx, foreign, free.id, 'revolted'));
  state.meta.activeCiv = free.id;
  expect(
    validateCommand(state, { type: 'LaunchInquisition', civ: free.id, city: foreign.id }, ctx),
  ).toMatchObject({ ok: false });
  const scope = { tiles: [], civs: [0], global: false };
  run((tx) => {
    tx.emit(
      { type: 'ReligionFounded', religion: buddhism, civ: 0, holyCity: city.id, beliefs: [] },
      scope,
    );
    tx.emit({ type: 'CityRazed', city: foreign.id, civ: 0, tile: foreign.tile }, scope);
  });
  expect(state.religion.cities[foreign.id]).toBeUndefined();
  expect(state.religion.religions[buddhism]?.holyCity).toBe(city.id);
  expect(state.tech.civs[0]?.boosted['tech.theology']).toBeTruthy();
});
