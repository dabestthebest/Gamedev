import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-074-AC2 DIST-660: a captured Encampment and its buildings are pillaged without changing ownership', () => {
  const { state, ctx, units, tiles } = makeState(['gSg.gE'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.E!;
  state.map.tiles[tile]!.owner = 0;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.encampment',
    builtAs: 'dist.encampment',
    complete: true,
    progress: 750,
    cost: 750,
    hp: 0,
    pillaged: false,
    strikeTurn: null,
    buildings: [{ id: 'bld.barracks', builtAs: 'bld.barracks', pillaged: false, turn: 1 }],
  };
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_state, active) =>
        active.emit(
          { type: 'DistrictCaptured', tile, by: 3 },
          { tiles: [tile], civs: [0, 3], global: false },
        ),
    },
    {},
  );
  expect(state.districts.byTile[tile]).toMatchObject({
    city,
    hp: 0,
    pillaged: true,
    buildings: [{ id: 'bld.barracks', pillaged: true }],
  });
  expect(state.cities[city]!.owner).toBe(0);
  expect(state.map.tiles[tile]!.owner).toBe(0);
});
