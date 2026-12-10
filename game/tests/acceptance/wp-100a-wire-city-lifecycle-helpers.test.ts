import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { removeCity, transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const { state, ctx, units } = makeState(['gSg.g.g.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const run = (fn: (tx: typeof ctx) => void) =>
    transact(state, ctx, SYSTEMS, fn, { logged: new Set(), depthMax: 8, deliver: true });
  return { state, city, run };
}

test('WP-100a-AC1 WP-100a-AC2 ARCH-450: transfer moves territory and keeps other city fields intact', () => {
  const { state, city, run } = fixture();
  const territory = state.map.tiles.filter((tile) => tile.city === city.id);
  expect(territory.length).toBeGreaterThan(1);
  const before = structuredClone(city);
  const events = run((tx) => {
    transferCity(state, tx, city, 1, 'ceded');
    expect(city).toEqual({ ...before, owner: 1 });
  });
  expect(territory.every(({ owner }) => owner === 1)).toBe(true);
  expect(events[0]).toMatchObject({
    type: 'CityTransferred',
    city: city.id,
    from: 0,
    to: 1,
    how: 'ceded',
    originalCapital: true,
  });
  expect(state.districts.byTile[city.tile]?.city).toBe(city.id);
});

test('WP-100a-AC3 ARCH-450: removal dispatches CityRemoved to the district reaction', () => {
  const { state, city, run } = fixture();
  const events = run((tx) => {
    for (const tile of state.map.tiles) {
      if (tile.city !== city.id) continue;
      tile.city = tile.owner = null;
    }
    removeCity(state, tx, city);
  });
  expect(state.cities[city.id]).toBeUndefined();
  expect(state.districts.byTile[city.tile]).toBeUndefined();
  expect(events[0]).toMatchObject({
    type: 'CityRemoved',
    city: city.id,
    owner: 0,
    tile: city.tile,
  });
  expect(events[1]).toMatchObject({
    type: 'TileChanged',
    tile: city.tile,
    fields: ['district'],
  });
});
