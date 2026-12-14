import { expect, test } from 'vitest';
import { aiView } from '#ai/view.ts';
import { AI_POWER_X100 } from '#core/_generated/tables.ts';
import { applyCommand, hashState, rebuildVisibility } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-122b-AC1 WP-122b-AC2 WP-122b-AC3 AI-170 AI-180: power uses base CS and threat excludes hidden units', () => {
  const { state, ctx, units, tiles } = makeState(['gCgBg.g.g.g.g.gZ'], {
    units: {
      C: { owner: 0, type: 'unit.settler' },
      B: { owner: 3, type: 'unit.warrior', hp: 60 },
      Z: { owner: 3, type: 'unit.warrior' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  rebuildVisibility(state, ctx);
  const before = hashState(state);
  const wounded = Math.floor((AI_POWER_X100[20] * 60) / 100);
  expect(aiView(state, 3, ctx).strategy().power).toBe(wounded + AI_POWER_X100[20]);
  const view = aiView(state, 0, ctx).strategy();
  expect(view.influence(tiles.B!, 'hostile')).toBe(wounded);
  expect(view.influence(tiles.Z!, 'hostile')).toBe(0);
  expect(view.threat).toEqual([{ city: state.civs[0]!.capital!, threatened: true }]);
  expect(hashState(state)).toBe(before);
});
