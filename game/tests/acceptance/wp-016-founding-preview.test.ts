import { expect, test } from 'vitest';
import { applyCommand, cityYields, foundingPreview, hashState } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-016-AC2 WP-016-AC3 WP-016-AC4 CITY-020 CITY-060 CITY-070 CITY-090: preview matches founding without mutating state', () => {
  const { state, ctx, tiles } = makeState(['gA~BgC', ' l.g.g.'], {
    units: { A: { type: 'unit.settler', owner: 0 } },
  });
  const tile = tiles.A!;
  state.map.tiles[tile]!.feature = 'feat.woods';
  state.map.tiles[tile]!.improvement = 'imp.mine';
  state.map.tiles[tiles.C!]!.owner = 1;
  const before = hashState(state);
  const preview = foundingPreview(state, ctx, 0, tile);
  expect(preview).toMatchObject({
    ok: true,
    coastal: true,
    freshWater: true,
    housing: 5,
    yields: { food: 20, production: 10, gold: 10 },
  });
  expect(foundingPreview(state, ctx, 0, tile)).toEqual(preview);
  expect(foundingPreview(state, ctx, 0, tiles.B!)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_FOUND_TERRAIN',
  });
  expect(hashState(state)).toBe(before);
  if (!preview.ok) throw new Error('Expected valid founding preview');
  const unit = Object.values(state.units)[0]!;
  const result = applyCommand(state, { type: 'FoundCity', civ: 0, unit: unit.id }, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(
    result.events.flatMap((event) => (event.type === 'TileClaimed' ? [event.tile] : [])),
  ).toEqual(preview.claimed);
  const city = Object.values(state.cities)[0]!;
  expect(cityYields(state, ctx, city).production.parts[0]?.value).toBe(preview.yields.production);
  expect(state.map.tiles[tile]).toMatchObject({ feature: null, improvement: null });
});
