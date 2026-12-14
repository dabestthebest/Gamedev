import { expect, test } from 'vitest';
import { initialMemory, planPosture } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand } from '#rules/api.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

test.each(['captured', 'razed'] as const)(
  'WP-122 AI-450: defend after a city was %s across a round boundary',
  (loss) => {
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
    const city = state.cities[state.map.tiles[tiles.B!]!.city!]!;
    const memory = { ...initialMemory(58), cityPlans: { [city.id]: {} } };
    state.ai[1] = memory;
    expect(aiView(state, 1, ctx).strategy().defense.active).toBe(false);
    city.owner = 0;
    city.acquired = { ...city.acquired, from: 1, turn: 60 };
    if (loss === 'razed') delete state.cities[city.id];
    state.meta.turn = 61;
    planPosture(aiView(state, 1, ctx).strategy(), memory);
    expect(memory.posture).toBe('defend');
  },
);
