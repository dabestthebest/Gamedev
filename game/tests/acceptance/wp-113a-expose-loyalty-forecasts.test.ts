import { expect, test } from 'vitest';
import { decodeBitset, encodeBitset, setBit } from '#core/bitset.ts';
import {
  applyCommand,
  captureLoyaltyPreview,
  foundingLoyalty,
  hashState,
  loyaltyLens,
  loyaltyOf,
  pressureDetails,
} from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-113a-AC1 WP-113a-AC2 WP-113a-AC3 LOY-800 LOY-810 LOY-820 LOY-830 LOY-840: public loyalty reads and visibility-aware forecasts are pure', () => {
  const { state, ctx, units } = makeState(['gAg.g.g.g.g.gBg.g.'], {
    seed: 'wp-113a',
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
    },
  });
  for (const [label, civ] of [
    ['A', 0],
    ['B', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ ? 'ai' : 'player';
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  const [own, enemy] = Object.values(state.cities);
  const explored = decodeBitset(state.civs[0]!.explored, state.map.tiles.length);
  setBit(explored, enemy!.tile, false);
  state.civs[0]!.explored = encodeBitset(explored);
  const before = hashState(state);
  expect(loyaltyOf(state, ctx, own!.id)).toMatchObject({ value: 1000, protected: true });
  expect(pressureDetails(state, ctx, own!.id)?.foreign.parts).toHaveLength(1);
  expect(foundingLoyalty(state, ctx, 0, own!.tile + 1)).toMatchObject({ F: 0 });
  expect(loyaltyLens(state, ctx, 0, false).cities.map(({ city }) => city)).toEqual([own!.id]);
  expect(captureLoyaltyPreview(state, ctx, enemy!.id, 0)).toMatchObject({ start: 600 });
  expect(hashState(state)).toBe(before);
});
