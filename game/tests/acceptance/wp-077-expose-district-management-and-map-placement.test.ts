import { expect, test } from 'vitest';
import { applyCommand, hashState, repairItems } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const data = makeState(['gCgAgBgDgEg.g.'], {
    units: { C: { owner: 0, type: 'unit.settler' } },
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

test('WP-077-AC2 WP-077-AC4 WP-077-AC6 UI-430 UI-440: repair queue accepts district-first ordering and refuses invalid ordering without a write', () => {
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
  const items = repairItems(state, city);
  expect(items).toEqual(repairItems(state, city));
  const action = { type: 'SetQueue' as const, civ: 0, city: city.id, repeat: false, items };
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
