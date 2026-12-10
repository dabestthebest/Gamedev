import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { adjacency } from '#rules/districts/selectors.ts';
import { completeDistrict } from '#rules/districts/sites.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-102a-AC1 WP-102a-AC2 WP-102a-AC3 ERA-210 DIST-300 DIST-370: completion snapshots adjacency only for districts with adjacency yields and retains the event identity', () => {
  const { state, ctx, units, tiles } = makeState(['gBgSgCmM'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.C!;
  const district = 'dist.campus';
  state.districts.byTile[tile] = {
    ...state.districts.byTile[tiles.S!]!,
    tile,
    type: district,
    builtAs: district,
    complete: false,
  };
  const entertainment = 'dist.entertainment_complex';
  const otherTile = tiles.B!;
  state.districts.byTile[otherTile] = {
    ...state.districts.byTile[tile],
    tile: otherTile,
    type: entertainment,
    builtAs: entertainment,
  };
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      completeDistrict(state, active, tile);
      state.map.tiles[tiles.M!]!.relief = 'flat';
      completeDistrict(state, active, otherTile);
    },
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  const completions = events.filter(({ type }) => type === 'DistrictCompleted');
  expect(completions).toMatchObject([
    { city, district, tile, adjacency: 15 },
    { city, district: entertainment, tile: otherTile },
  ]);
  expect(completions[1]).not.toHaveProperty('adjacency');
  expect(adjacency(state, ctx, 0, district, tile).total).toBe(5);
});
