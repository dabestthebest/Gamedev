import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { buildProbes } from '#tools/sim/probes.ts';

test('WP-126c-AC3 TEST-480: a city captured after turn 50 cannot enter the P3b sample', () => {
  const { state, ctx, units } = makeState(['gAg.g.g.g.gBg.'], {
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.settler' } },
  });
  for (const unit of [units.A!, units.B!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const city = Object.values(state.cities).find(({ id }) => id !== state.civs[0]!.capital)!;
  const probes = buildProbes(ctx.rules);
  city.owner = 1;
  probes.sample(state, ctx, 0, 50);
  city.owner = 0;
  probes.sample(state, ctx, 0, 51);
  expect(probes.values).not.toContainEqual(expect.objectContaining({ id: 'P3b' }));
});
