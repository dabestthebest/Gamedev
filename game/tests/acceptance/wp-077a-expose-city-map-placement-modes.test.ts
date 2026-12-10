import { expect, test } from 'vitest';
import { applyCommand, districtPlacements, tilePrice, validateCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-077a-AC2 WP-077a-AC3 WP-077a-AC4 WP-077a-AC5 UI-480 UI-490: preview a purchasable tile and then buy and queue through the public contract', () => {
  const { state, ctx, units, tiles } = makeState(['gCgAgBg.'], {
    units: { C: { owner: 0, type: 'unit.settler' } },
    gold: { 0: 100 },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.tech.civs[0] = {
    known: ['tech.writing'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const tile = tiles.B!;
  const read = () => districtPlacements(state, ctx, city, 'dist.campus', { assumeOwned: true });
  expect(read()).toEqual(read());
  expect(read()).toContainEqual({ tile, valid: true });
  expect(tilePrice(state, ctx, city, tile)).toBe(200);
  const queue = {
    type: 'SetQueue',
    civ: 0,
    city: city.id,
    repeat: false,
    items: [{ kind: 'district', id: 'dist.campus', tile }],
  } as const;
  const command = { ...queue, items: [...queue.items] };
  expect(validateCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_NOT_OWNED',
  });
  expect(applyCommand(state, { type: 'PurchaseTile', civ: 0, city: city.id, tile }, ctx).ok).toBe(
    true,
  );
  expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(state.districts.byTile[tile]).toMatchObject({ type: 'dist.campus', complete: false });
});
