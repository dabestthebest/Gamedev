import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, cityYields, legalCommands, validateCommand } from '#rules/api.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { recruit } from '#rules/greatpeople/recruitment.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import type { GreatPersonId } from '#rules/state/ids.ts';
import type { Unit } from '#rules/state/types.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gSgPgWg.g.g.g.gT'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      P: { owner: 0, type: 'unit.great_artist' },
      W: { owner: 0, type: 'unit.swordsman' },
      T: { owner: 1, type: 'unit.settler' },
    },
  });
  const { state, ctx, units } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const template = { ...state.units[units.P!]! };
  const put = (person: GreatPersonId, type: Unit['type'] = template.type) => {
    state.units[template.id] = { ...template, type };
    state.greatPeople.units[template.id] = { person };
    state.greatPeople.claimed[person] = { civ: 0, city: city.id, turn: state.meta.turn };
    return state.units[template.id]!;
  };
  const command = { type: 'ActivateGreatPerson', civ: 0, unit: template.id } as const;
  function activate() {
    const result = applyCommand(state, command, ctx);
    if (!result.ok) throw new Error(result.reason);
    expect(state.units[template.id]).toBeUndefined();
    expect(state.greatPeople.units[template.id]).toBeUndefined();
    expectInvariants(state, ctx);
    return result.events;
  }
  return { ...f, city, command, put, activate };
}

test('WP-117-AC1 WP-117-AC3 GP-620 GP-630 GP-700 GP-710 GP-720: refusals leave the unit available; ordered city grants consume it', () => {
  const { state, ctx, units, tiles, city, command, put, activate } = fixture();
  const person = put('person.marcus_crassus', 'unit.great_merchant');
  expect(validateCommand(state, { ...command, unit: units.W! }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_GP_NOT_GREAT_PERSON',
  });
  state.meta.activeCiv = 1;
  expect(validateCommand(state, { ...command, civ: 1 }, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_GP_NOT_GREAT_PERSON',
  });
  expect(validateCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_ENGINE_NOT_YOUR_TURN',
  });
  state.meta.activeCiv = 0;
  person.moves = 0;
  expect(validateCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_GP_NO_MOVES',
  });
  person.moves = person.maxMoves;
  person.tile = tiles.T!;
  expect(validateCommand(state, command, ctx)).toEqual({
    ok: false,
    reason: 'ERR_GP_SITE',
    params: { site: 'ownCity', district: null },
  });
  person.tile = tiles.P!;
  expect(person.tile).not.toBe(city.tile);
  expect(legalCommands(state, 0, ctx)).toContainEqual(command);
  const gold = state.civs[0]!.gold;
  const events = activate();
  expect(events.slice(0, 4)).toMatchObject([
    { type: 'GreatPersonActivated', civ: 0, person: 'person.marcus_crassus', tile: person.tile },
    {
      type: 'EffectGranted',
      target: { kind: 'city', city: city.id },
      effect: { kind: 'gold', params: { amount: 1450 } },
    },
    { type: 'EffectGranted', target: { kind: 'city', city: city.id }, effect: { kind: 'tiles' } },
    { type: 'UnitRemoved', unit: person.id, cause: 'consumed' },
  ]);
  expect(state.civs[0]!.gold - gold).toBe(1450);
  expect(state.greatPeople.claimed['person.marcus_crassus']).toBeDefined();
});

test('WP-117-AC2 GP-600 GP-610 GP-620 GP-630: Artist recruitment prefers a city with a slot, then falls back to the city with the most points', () => {
  for (const room of [true, false]) {
    const { state, ctx, units, tiles } = makeState(['gAgPg.g.g.gBgQg.g.gT'], {
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 0, type: 'unit.settler' },
        T: { owner: 1, type: 'unit.settler' },
      },
    });
    for (const unit of [units.A!, units.B!])
      expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
    const first = state.map.tiles[tiles.A!]!.city!;
    const second = state.map.tiles[tiles.B!]!.city!;
    for (const [city, tile] of [
      [first, tiles.P!],
      [second, tiles.Q!],
    ] as const) {
      const amphitheater = {
        id: 'bld.amphitheater',
        builtAs: 'bld.amphitheater',
        pillaged: false,
        turn: 1,
      } as const;
      state.districts.byTile[tile] = {
        city,
        tile,
        type: 'dist.theater_square',
        builtAs: 'dist.theater_square',
        complete: true,
        progress: 0,
        cost: 1000,
        pillaged: false,
        hp: 100,
        strikeTurn: null,
        buildings:
          city === first
            ? [amphitheater, { ...amphitheater, id: 'bld.art_museum', builtAs: 'bld.art_museum' }]
            : [amphitheater],
      };
      if (room && city === second) continue;
      for (let i = 0; i < (city === first ? 5 : 2); i++) {
        const id = state.meta.nextId++;
        state.culture.greatWorks[id] = {
          id,
          person: 'person.murasaki_shikibu',
          owner: 0,
          city,
          tile,
          created: 1,
          building: i < 2 ? 'bld.amphitheater' : 'bld.art_museum',
        };
      }
    }
    const events = transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => recruit(state, tx, 0, 'person.valmiki', 'free'),
      { logged: new Set(), depthMax: 8, deliver: true },
    );
    const created = events.find(({ type }) => type === 'UnitCreated');
    expect(created).toMatchObject({ type: 'UnitCreated', tile: room ? tiles.B : tiles.A });
    expect(state.greatPeople.claimed['person.valmiki']?.city).toBe(room ? second : first);
    if (created?.type !== 'UnitCreated') throw new Error('No Artist was recruited');
    const artist = state.units[created.unit]!;
    expect(artist.moves).toBe(artist.maxMoves);
    expect(state.greatPeople.units[artist.id]?.person).toBe('person.valmiki');
    expectInvariants(state, ctx);
  }
});

test('WP-117-AC4 WP-117-AC5 WP-117-AC8 GP-740 GP-800 GP-960: activating Hypatia grants a Library, refunds stored production, and transfers only the building', () => {
  const { state, ctx, city, tiles, command, put, activate } = fixture();
  put('person.hypatia', 'unit.great_scientist');
  expect(validateCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_GP_SITE',
    params: { site: 'ownCity', district: 'dist.campus' },
  });
  const tile = tiles.P!;
  state.districts.byTile[tile] = {
    city: city.id,
    tile,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    progress: 0,
    cost: 1000,
    pillaged: false,
    hp: 100,
    strikeTurn: null,
    buildings: [],
  };
  city.progress['building:bld.library'] = 1200;
  const overflow = city.overflow;
  expect(activate()).toContainEqual(
    expect.objectContaining({ type: 'BuildingCompleted', building: 'bld.library', city: city.id }),
  );
  expect(city.overflow).toBe(overflow + 1200);
  expect(cityYields(state, ctx, city).science.parts).toContainEqual(
    expect.objectContaining({
      value: 10,
      source: expect.objectContaining({ id: 'person.hypatia' }),
    }),
  );
  transact(state, ctx, SYSTEMS, (tx) => transferCity(state, tx, city, 1, 'captured'), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  expect(state.districts.byTile[tile]!.buildings.map(({ id }) => id)).toContain('bld.library');
  expect(state.greatPeople.claimed['person.hypatia']?.civ).toBe(0);
  expect(
    cityYields(state, ctx, city).science.parts.some(
      ({ source }) => source?.id === 'person.hypatia',
    ),
  ).toBe(false);
});

test('WP-117-AC6 GP-720 GP-780 GP-870: retiring a General targets the tile and removes the aura', () => {
  const { state, ctx, units, put, activate } = fixture();
  const general = put('person.hannibal_barca', 'unit.great_general');
  const sword = state.units[units.W!]!;
  expect(maxMovement(state, ctx, sword)).toBe(sword.maxMoves + 4);
  expect(activate()).toContainEqual(
    expect.objectContaining({
      type: 'EffectGranted',
      target: { kind: 'tile', tile: general.tile, civ: 0 },
      effect: expect.objectContaining({
        kind: 'grant',
        params: { kind: 'promote', domain: 'land', levels: 1 },
      }),
    }),
  );
  expect(maxMovement(state, ctx, sword)).toBe(sword.maxMoves);
});

test('WP-117-AC7 GP-900 GP-910 GP-920 GP-930: Artists fill active slots in order and grant one-time culture', () => {
  const { state, ctx, city, tiles, command, put, activate } = fixture();
  put('person.valmiki');
  expect(validateCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_GP_SITE',
    params: { site: 'greatWorkSlot', district: null },
  });
  const tile = tiles.P!;
  state.districts.byTile[tile] = {
    city: city.id,
    tile,
    type: 'dist.theater_square',
    builtAs: 'dist.theater_square',
    complete: true,
    progress: 0,
    cost: 1000,
    pillaged: false,
    hp: 100,
    strikeTurn: null,
    buildings: [
      { id: 'bld.amphitheater', builtAs: 'bld.amphitheater', pillaged: false, turn: 1 },
      { id: 'bld.art_museum', builtAs: 'bld.art_museum', pillaged: false, turn: 1 },
    ],
  };
  put('person.murasaki_shikibu');
  activate();
  put('person.valmiki');
  expect(activate().filter(({ type }) => type === 'GreatWorkCreated')).toHaveLength(1);
  const before = state.culture.civs[0]?.culture ?? 0;
  put('person.homer');
  expect(activate().filter(({ type }) => type === 'GreatWorkCreated')).toHaveLength(1);
  expect(state.culture.civs[0]!.culture - before).toBe(400);
  expect(Object.values(state.culture.greatWorks).map(({ building }) => building)).toEqual([
    'bld.amphitheater',
    'bld.amphitheater',
    'bld.art_museum',
  ]);
  expect(
    cityYields(state, ctx, city)
      .culture.parts.filter(({ source }) => source?.kind === 'greatWork')
      .map(({ value }) => value),
  ).toEqual([30, 30, 20]);
});
