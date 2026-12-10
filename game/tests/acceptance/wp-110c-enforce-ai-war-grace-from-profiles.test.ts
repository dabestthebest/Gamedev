import { expect, test } from 'vitest';
import { validateCommand } from '#rules/api.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { viewOf } from '#rules/diplomacy/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-110c-AC1 WP-110c-AC2 WP-110c-AC3 DIP-940 VIC-180: command validation uses the selected non-display war grace', () => {
  const base = testRuleset();
  const rules = {
    ...base,
    records: { ...base.records, 'diff.king': { warGraceTurn: 99 } },
  };
  const { state, ctx } = makeState(['g.g.'], { rules, turn: 15, activeCiv: 1 });
  state.meta.setup.difficulty = 'diff.king';
  addPair(state, '0:1').met = 1;
  settleContact(state, ctx);
  state.ai[1] = {
    focus: null,
    focusTurn: 1,
    posture: 'buildup',
    postureSince: 1,
    postureBeforeDefend: null,
    warTarget: 0,
    plannedWar: null,
    operation: null,
    defensiveWars: [],
    motivation: { 0: 30 },
    cityPlans: {},
    settleTargets: [],
    researchTarget: null,
    timers: {},
    numbers: {},
  };
  viewOf(state, 1, 0)!.massingWarned = 12;
  const command = { type: 'DeclareWar', civ: 1, target: 0 } as const;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_GRACE' });
  state.meta.turn = 16;
  expect(validateCommand(state, command, ctx)).toEqual({ ok: true });
  state.meta.setup.difficulty = 'diff.prince';
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_GRACE' });
  const difficulties = { ...rules.aiProfiles!.difficulties };
  delete difficulties['diff.prince'];
  const invalid = {
    ...ctx,
    rules: { ...rules, aiProfiles: { ...rules.aiProfiles!, difficulties } },
  };
  expect(() => validateCommand(state, command, invalid)).toThrow(/diff\.prince/);
});
