import { expect, test } from 'vitest';
import { aiView } from '#ai/view.ts';
import { applyCommand } from '#rules/api.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-122 AI-440: a conqueror did not found the recent border city', () => {
  const { state, ctx, units, tiles } = makeState(['gAg.g.g.gB'], {
    turn: 60,
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  state.meta.phase = 'ai';
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.B! }, ctx).ok).toBe(true);
  addPair(state, '0:1').met = 1;
  settleContact(state, ctx);
  ctx.cache.visible.get(1)!.add(tiles.A!);
  const city = state.cities[state.map.tiles[tiles.A!]!.city!]!;
  expect(aiView(state, 1, ctx).strategy().rivals[0]!.forwardSettled).toBe(true);
  city.founder = 1;
  city.acquired = { ...city.acquired, from: 1, turn: 60 };
  expect(aiView(state, 1, ctx).strategy().rivals[0]!.forwardSettled).toBe(false);
});
