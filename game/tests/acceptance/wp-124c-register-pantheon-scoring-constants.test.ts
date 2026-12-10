import { expect, test } from 'vitest';
import { planBatch } from '#host/syncAIHost.ts';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-124c-AC1 WP-124c-AC2 ARCH-760 AI-140 AI-710: authored and frozen pantheon scoring values have canonical units', () => {
  const expected = { LUMP_TURNS: 20, AMENITY_VALUE: 6, GPP_VALUE: 5 };
  expect(loadRuleset().constants.AI).toMatchObject(expected);
  expect(testRuleset().constants.AI).toMatchObject(expected);
});

test('WP-124c-AC3 AI-140 AI-710: the configured lump horizon changes the AI pantheon choice', () => {
  for (const [horizon, belief] of [
    [20, 'bel.fertility_rites'],
    [1000, 'bel.god_of_the_sea'],
  ] as const) {
    const base = testRuleset();
    const rules = {
      ...base,
      constants: { ...base.constants, AI: { ...base.constants.AI, LUMP_TURNS: horizon } },
    };
    const { state, ctx, units } = makeState(['~AgS~Bg.g.'], {
      rules,
      activeCiv: 1,
      turn: 20,
      units: { S: { owner: 1, type: 'unit.settler' } },
      tiles: {
        A: { resource: 'res.fish', improvement: 'imp.fishing_boats' },
        B: { resource: 'res.fish', improvement: 'imp.fishing_boats' },
      },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
    state.civs[1]!.faith = 200;
    expect(
      planBatch(state, rules).commands.find(({ type }) => type === 'FoundPantheon'),
    ).toMatchObject({
      belief,
    });
  }
});
