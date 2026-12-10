import { expect, test } from 'vitest';
import {
  applyCommand,
  attitudeHistory,
  closeToVictoryStage,
  cooldowns,
  hashState,
  isUntrustworthy,
  massingWarned,
  militaryPower,
  treaties,
  warRecord,
  wouldAccept,
} from '#rules/api.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-110b-AC1 DIP-965: public queries read directional state and symmetric treaty records', () => {
  const { state, ctx } = makeState(['g.g.'], { turn: 50 });
  const pair = addPair(state, '0:1');
  pair.met = 50;
  settleContact(state, ctx);
  pair.friendship = { since: 35, until: 55, noticeBy: 0 };
  expect(treaties(state, 1, 0)).toEqual({
    friendship: pair.friendship,
    defensivePact: null,
    alliance: null,
    peaceTreatyUntil: null,
  });
  const view = state.diplomacy.views['1>0']!;
  view.attitudeHistory = [-10, -20];
  view.cooldowns.demand = 60;
  view.massingWarned = 49;
  view.untrustworthyUntil = 51;
  expect(attitudeHistory(state, 1, 0)).toEqual([-10, -20]);
  expect(cooldowns(state, 1, 0)).toEqual({ demand: 60 });
  expect(massingWarned(state, 1, 0)).toBe(49);
  expect(isUntrustworthy(state, 1, 0)).toBe(true);
  expect(isUntrustworthy(state, 0, 1)).toBe(false);
  expect(warRecord(state, 0, 1)).toBeNull();
  pair.friendship = null;
  expect(applyCommand(state, { type: 'DeclareWar', civ: 0, target: 1 }, ctx).ok).toBe(true);
  expect(warRecord(state, 1, 0)).toMatchObject({ since: 50, aggressor: 0 });
});

test('WP-110b-AC2 DIP-965: public predictions are pure and ignore disabled victory warnings', () => {
  const { state, ctx } = makeState(['g.g.']);
  state.victory.warnings.push('0:science:tree', '1:culture:policies');
  state.meta.setup.victories.culture = false;
  const before = hashState(state);
  expect(closeToVictoryStage(state, ctx.rules, 0)).toBe('imminent');
  expect(closeToVictoryStage(state, ctx.rules, 1)).toBe('none');
  expect(wouldAccept(state, ctx, 1, 0, { kind: 'friendship' })).toEqual({
    accept: false,
    reason: 'DIP_REJECT_ATTITUDE',
  });
  expect(hashState(state)).toBe(before);
});

test('WP-110b-AC3 DIP-850 DIP-960: public military power floors per unit and excludes civilians', () => {
  const { state, ctx } = makeState(['gAgBgCgD'], {
    units: {
      A: { owner: 0, type: 'unit.warrior', hp: 50 },
      B: { owner: 0, type: 'unit.warrior', hp: 50 },
      C: { owner: 0, type: 'unit.settler' },
      D: { owner: 1, type: 'unit.warrior' },
    },
  });
  expect(militaryPower(state, ctx.rules, 0)).toBe(494);
  expect(militaryPower(state, ctx.rules, 1)).toBe(495);
});
