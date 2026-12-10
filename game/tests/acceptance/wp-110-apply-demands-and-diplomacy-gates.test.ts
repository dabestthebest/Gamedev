import { expect, test } from 'vitest';
import { applyCommand, hashState, promiseBreaks, validateCommand } from '#rules/api.ts';
import { updateAttitude } from '#rules/diplomacy/attitude.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { wouldAccept } from '#rules/diplomacy/proposals.ts';
import {
  attitude,
  closeToVictoryStage,
  shouldCancelTreaty,
  viewOf,
} from '#rules/diplomacy/selectors.ts';
import { casusBelli } from '#rules/diplomacy/war.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { Ruleset } from '#data/ruleset.ts';

function meet(state: GameState, ctx: RulesContext<Ruleset>, turn: number) {
  const pair = addPair(state, '0:1');
  pair.met = turn;
  settleContact(state, ctx);
  return pair;
}

test('WP-110-AC1 WP-110-AC2 DIP-810 DIP-820 DIP-830 DIP-835: accepting a settlement promise and then breaking it gives formal cause', () => {
  const { state, ctx, units } = makeState(['gSg.g.g.gAg.g.g.g.gH'], {
    turn: 28,
    units: {
      A: { owner: 1, type: 'unit.settler' },
      H: { owner: 0, type: 'unit.settler' },
      S: { owner: 0, type: 'unit.settler' },
    },
  });
  meet(state, ctx, 28);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.A! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.H! }, ctx).ok).toBe(true);
  state.meta.turn = 30;
  state.meta.activeCiv = 1;
  const ask = applyCommand(
    state,
    {
      type: 'Propose',
      civ: 1,
      to: 0,
      terms: { kind: 'promise', promise: 'promise.no_settling' },
    },
    ctx,
  );
  expect(ask.ok).toBe(true);
  const [pending] = Object.values(state.diplomacy.proposals);
  state.meta.activeCiv = 0;
  expect(
    applyCommand(
      state,
      { type: 'RespondProposal', civ: 0, proposal: pending!.id, accept: true },
      ctx,
    ).ok,
  ).toBe(true);
  const promise = viewOf(state, 1, 0)!.promises[0]!;
  expect(promise).toMatchObject({ made: 30, until: 50, state: 'active' });
  state.meta.turn = 40;
  const found = { type: 'FoundCity', civ: 0, unit: units.S! } as const;
  expect(promiseBreaks(state, ctx.rules, found)).toEqual([
    { asker: 1, promise: 'promise.no_settling' },
  ]);
  const result = applyCommand(state, found, ctx);
  expect(result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'PromiseBroken',
        by: 0,
        to: 1,
        promise: 'promise.no_settling',
      }),
    ]),
  });
  expect(viewOf(state, 1, 0)).toMatchObject({
    grievances: 400,
    promises: [{ state: 'broken', until: 60 }],
    modifiers: expect.arrayContaining([
      expect.objectContaining({ key: 'attitude.broke_promise', value: -100 }),
    ]),
  });
  expect(casusBelli(state, ctx.rules, 1, 0)).toBe('casus.formal');
  state.meta.turn = 60;
  expect(casusBelli(state, ctx.rules, 1, 0)).toBe('casus.surprise');
});

test('WP-110-AC3 WP-110-AC6 DIP-840 DIP-850 DIP-860: cap, yield threshold and cooldown are deterministic', () => {
  function demand(thirdHp: number, amount: number) {
    const { state, ctx } = makeState(['gAgBgCgD'], {
      turn: 80,
      gold: { 1: 200 },
      units: {
        A: { owner: 0, type: 'unit.warrior' },
        B: { owner: 0, type: 'unit.warrior' },
        C: { owner: 0, type: 'unit.warrior', hp: thirdHp },
        D: { owner: 1, type: 'unit.warrior' },
      },
    });
    meet(state, ctx, 80);
    const terms = { kind: 'demand' as const, take: [{ kind: 'gold' as const, amount }] };
    const command = { type: 'Propose' as const, civ: 0, to: 1, terms };
    const result = applyCommand(state, command, ctx);
    return { state, ctx, command, result };
  }
  const cap = demand(60, 510);
  expect(cap.result).toMatchObject({ ok: false, reason: 'ERR_DIP_ITEM_UNAVAILABLE' });
  const rejected = demand(20, 500);
  expect(rejected.result).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'ProposalAnswered',
        accepted: false,
        reason: 'DIP_REJECT_STRENGTH',
      }),
    ]),
  });
  expect(rejected.state.civs[1]!.gold).toBe(2000);
  const accepted = demand(60, 500);
  expect(accepted.result.ok).toBe(true);
  expect(accepted.state.civs.slice(0, 2).map(({ gold }) => gold)).toEqual([500, 1500]);
  expect(hashState(accepted.state)).toEqual(hashState(demand(60, 500).state));
  for (const { state } of [accepted, rejected])
    expect(viewOf(state, 1, 0)?.modifiers).toContainEqual(
      expect.objectContaining({ key: 'attitude.made_demands', value: -100 }),
    );
  rejected.state.meta.turn = 109;
  expect(validateCommand(rejected.state, rejected.command, rejected.ctx)).toMatchObject({
    reason: 'ERR_DIP_COOLDOWN',
  });
  rejected.state.meta.turn = 110;
  expect(validateCommand(rejected.state, rejected.command, rejected.ctx).ok).toBe(true);
});

test('WP-110-AC3 DIP-840: active promises that reach their end reward keeping them', () => {
  const { state, ctx } = makeState(['g.g.'], { turn: 49 });
  meet(state, ctx, 30);
  viewOf(state, 1, 0)!.promises.push({
    kind: 'promise.no_war',
    made: 30,
    until: 50,
    state: 'active',
  });
  const events: unknown[] = [];
  updateAttitude(state, { ...ctx, emit: (event) => events.push(event) });
  expect(viewOf(state, 1, 0)?.promises).toEqual([]);
  expect(events).toContainEqual(expect.objectContaining({ type: 'AttitudeModifierApplied' }));
  expect(viewOf(state, 1, 0)?.modifiers).toContainEqual(
    expect.objectContaining({
      key: 'attitude.kept_promise',
      value: 50,
    }),
  );
});

test('WP-110-AC4 DIP-960 DIP-965 DIP-970: selectors are pure and a neutral AI cannot denounce', () => {
  const { state, ctx } = makeState(['g.g.'], { turn: 50, activeCiv: 1 });
  meet(state, ctx, 50);
  const command = { type: 'Denounce', civ: 1, target: 0 } as const;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_AI_GATE' });
  viewOf(state, 1, 0)!.modifiers.push({
    key: 'attitude.backstabber',
    value: -400,
    since: 50,
    expires: null,
    decayPerTurn: 0,
  });
  expect(validateCommand(state, command, ctx).ok).toBe(true);
  const before = hashState(state);
  expect(wouldAccept(state, ctx, 0, 1, { kind: 'friendship' })).toEqual({
    accept: false,
    reason: 'DIP_REJECT_ATTITUDE',
  });
  expect(hashState(state)).toBe(before);
});

test('WP-110-AC3 WP-110-AC4 DIP-940 DIP-950: AI motivation and massing lead are separate war gates', () => {
  const base = testRuleset();
  const rules = {
    ...base,
    records: { ...base.records, 'diff.prince': { warGraceTurn: 24 } },
  };
  const { state, ctx } = makeState(['g.g.'], { rules, turn: 20, activeCiv: 1 });
  meet(state, ctx, 20);
  state.ai[1] = {
    focus: null,
    focusTurn: 40,
    posture: 'buildup',
    postureSince: 40,
    postureBeforeDefend: null,
    warTarget: 0,
    plannedWar: null,
    operation: null,
    defensiveWars: [],
    motivation: { 0: 18 },
    cityPlans: {},
    settleTargets: [],
    researchTarget: null,
    timers: {},
    numbers: {},
  };
  const view = viewOf(state, 1, 0)!;
  view.massingWarned = 40;
  view.modifiers.push({
    key: 'attitude.backstabber',
    value: -200,
    since: 40,
    expires: null,
    decayPerTurn: 0,
  });
  const command = { type: 'DeclareWar', civ: 1, target: 0 } as const;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_GRACE' });
  state.meta.turn = 24;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_NO_WARNING' });
  state.meta.turn = 42;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_NO_WARNING' });
  state.meta.turn = 43;
  expect(validateCommand(state, command, ctx).ok).toBe(true);
  state.ai[1]!.motivation[0] = 14;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_AI_GATE' });
});

test('WP-110-AC5 DIP-980 DIP-990: victory warning affects AI attitude and treaty upkeep reads its threshold', () => {
  const { state, ctx } = makeState(['g.g.'], { turn: 60 });
  const pair = meet(state, ctx, 60);
  pair.friendship = { since: 60, until: null, noticeBy: null };
  state.victory.warnings.push('0:science:tree');
  expect(closeToVictoryStage(state, ctx.rules, 0)).toBe('imminent');
  expect(attitude(state, ctx.rules, 1, 0)?.lines).toContainEqual(
    expect.objectContaining({
      key: 'attitude.close_to_victory',
      value: -100,
    }),
  );
  viewOf(state, 1, 0)!.modifiers.push({
    key: 'attitude.backstabber',
    value: -400,
    since: 60,
    expires: null,
    decayPerTurn: 0,
  });
  expect(shouldCancelTreaty(state, ctx.rules, 1, 0, 'friendship')).toBe(true);
  state.meta.setup.victories.science = false;
  expect(closeToVictoryStage(state, ctx.rules, 0)).toBe('none');
});
