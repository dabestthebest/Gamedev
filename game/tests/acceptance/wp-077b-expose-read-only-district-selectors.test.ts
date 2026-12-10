import { expect, test } from 'vitest';
import {
  applyCommand,
  baseDistrictType,
  districtActive,
  districtAvailable,
  hashState,
  repairCost,
  repairItems,
} from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-077b-AC1 WP-077b-AC2 WP-077b-AC3 WP-077b-AC4 WP-077b-AC5 WP-077b-AC6 ARCH-490: district and repair selectors are public and read-only', () => {
  const { state, ctx, units } = makeState(['gSg.g.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const center = state.districts.byTile[city.tile]!;
  const before = hashState(state);
  const read = () => ({
    base: baseDistrictType(ctx.rules, center.type),
    active: districtActive(state, ctx.rules, center),
    available: districtAvailable(state, ctx.rules, city, 'dist.city_center'),
    repairs: repairItems(state, city),
  });
  expect(read()).toEqual({ base: 'dist.city_center', active: true, available: false, repairs: [] });
  expect(read()).toEqual(read());
  expect(hashState(state)).toBe(before);
  center.pillaged = true;
  center.cost = 750;
  const [repair] = repairItems(state, city);
  expect(repair).toEqual({ kind: 'repair', tile: city.tile, building: null });
  expect(repairCost(state, ctx.rules, repair!)).toBe(200);
});
