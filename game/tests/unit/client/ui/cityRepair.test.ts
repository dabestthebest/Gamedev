import { expect, test } from 'vitest';
import { repairAll } from '#client/ui/cityRepair.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const data = makeState(['gCgAgBgDgEg.g.'], {
    units: { C: { owner: 0, type: 'unit.settler' }, B: { owner: 3, type: 'unit.warrior' } },
    gold: { 0: 100 },
  });
  const { state, ctx, units } = data;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.tech.civs[0] = {
    known: ['tech.writing', 'tech.bronze_working'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  return { ...data, city };
}

test('WP-077-AC2 WP-077-AC4 WP-077-AC6 UI-430 UI-440: district then building repairs precede existing queue and name the dropped item', () => {
  const { state, ctx, city, tiles } = fixture();
  const tile = tiles.A!;
  state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    cost: 750,
    progress: 750,
    hp: 0,
    strikeTurn: null,
    pillaged: true,
    buildings: [{ id: 'bld.library', builtAs: 'bld.library', pillaged: true, turn: 1 }],
  };
  city.queue = Array.from({ length: 4 }, () => ({ kind: 'unit', id: 'unit.warrior' }));
  const { action, message } = repairAll(state, ctx, city)!;
  expect(action.items.map((item) => item.kind)).toEqual([
    'repair',
    'repair',
    'unit',
    'unit',
    'unit',
  ]);
  expect(action.items.slice(0, 2)).toEqual([
    { kind: 'repair', tile, building: null },
    { kind: 'repair', tile, building: 'bld.library' },
  ]);
  expect(message).toBe('Repairs queued. Dropped: Warrior.');
  expect(applyCommand(state, action, ctx).ok).toBe(true);
  const before = hashState(state);
  expect(
    applyCommand(
      state,
      { ...action, items: [action.items[1]!, action.items[0]!, action.items[1]!] },
      ctx,
    ),
  ).toMatchObject({ ok: false });
  expect(hashState(state)).toBe(before);
});

test('WP-077 UI-440 review: Repair all skips occupied districts and their buildings', () => {
  const { state, ctx, city, tiles } = fixture();
  const tile = tiles.B!;
  state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    cost: 750,
    progress: 750,
    hp: 0,
    strikeTurn: null,
    pillaged: true,
    buildings: [{ id: 'bld.library', builtAs: 'bld.library', pillaged: true, turn: 1 }],
  };
  const center = state.districts.byTile[city.tile]!;
  center.pillaged = true;
  const { action } = repairAll(state, ctx, city)!;
  expect(action.items).toEqual([{ kind: 'repair', tile: center.tile, building: null }]);
  expect(applyCommand(state, action, ctx).ok).toBe(true);
});

test('WP-077 UI-440 review: Repair all retains blocked repairs already queued', () => {
  const { state, ctx, city, tiles } = fixture();
  const tile = tiles.B!;
  const center = state.districts.byTile[city.tile]!;
  center.pillaged = true;
  state.districts.byTile[tile] = { ...center, tile, buildings: [] };
  const blocked = { kind: 'repair', tile, building: null } as const;
  city.queue = [blocked, { kind: 'unit', id: 'unit.warrior' }];
  const { action } = repairAll(state, ctx, city)!;
  expect(action.items).toEqual([
    blocked,
    { kind: 'repair', tile: city.tile, building: null },
    { kind: 'unit', id: 'unit.warrior' },
  ]);
  expect(applyCommand(state, action, ctx).ok).toBe(true);
});

test('WP-077 UI-440 review: Repair all moves already-queued repairs to the front', () => {
  const { state, ctx, city } = fixture();
  state.districts.byTile[city.tile]!.pillaged = true;
  const repair = { kind: 'repair', tile: city.tile, building: null } as const;
  const unit = { kind: 'unit', id: 'unit.warrior' } as const;
  city.queue = [unit, repair];
  const { action } = repairAll(state, ctx, city)!;
  expect(action.items).toEqual([repair, unit]);
  expect(applyCommand(state, action, ctx).ok).toBe(true);
  expect(city.queue).toEqual([repair, unit]);
});

test('WP-077 UI-440 review c9bf_0001: Repair all puts an already-queued district repair before its already-queued building repair', () => {
  const { state, ctx, city, tiles } = fixture();
  const tile = tiles.A!;
  state.districts.byTile[tile] = {
    ...state.districts.byTile[city.tile]!,
    tile,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    pillaged: true,
    buildings: [{ id: 'bld.library', builtAs: 'bld.library', pillaged: true, turn: 1 }],
  };
  const district = { kind: 'repair', tile, building: null } as const;
  const building = { kind: 'repair', tile, building: 'bld.library' } as const;
  const unit = { kind: 'unit', id: 'unit.warrior' } as const;
  city.queue = [unit, building, unit, district, unit];
  const { action } = repairAll(state, ctx, city)!;
  expect(applyCommand(state, action, ctx).ok).toBe(true);
  expect(city.queue).toEqual([district, building, unit, unit, unit]);
});
