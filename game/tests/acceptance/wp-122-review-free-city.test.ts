import { expect, test } from 'vitest';
import { aiView } from '#ai/view.ts';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-122 AI-460: a reachable Free City is not masked by an overseas former city', () => {
  const { state, ctx, tiles, units } = makeState(['gAg.g.g.gB~.~.~.gC'], {
    units: {
      A: { owner: 1, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      C: { owner: 1, type: 'unit.settler' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  state.meta.phase = 'ai';
  for (const unit of [units.A!, units.C!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit }, ctx).ok).toBe(true);
  const near = state.cities[state.map.tiles[tiles.B!]!.city!]!;
  const overseas = state.cities[state.map.tiles[tiles.C!]!.city!]!;
  near.owner = overseas.owner = 2;
  const visible = ctx.cache.visible.get(1)!;
  visible.add(near.tile);
  visible.add(overseas.tile);
  expect(state.map.tiles[near.tile]!.landmass).not.toBe(state.map.tiles[overseas.tile]!.landmass);
  expect(aiView(state, 1, ctx).strategy().freeCity?.id).toBe(near.id);
});
