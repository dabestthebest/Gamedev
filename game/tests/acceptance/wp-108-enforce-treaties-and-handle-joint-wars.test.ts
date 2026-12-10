import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState, validateCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { updateAttitude } from '#rules/diplomacy/attitude.ts';
import { settleContact } from '#rules/diplomacy/contact.ts';
import { grantsPassage, pairOf, viewOf } from '#rules/diplomacy/selectors.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const { state, ctx, units, tiles } = makeState(['gAgBgCgDgEgFg.g.'], {
    turn: 60,
    gold: { 0: 100 },
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { civType: 'civ.egypt' },
    ],
    units: {
      A: { owner: 0, type: 'unit.warrior' },
      B: { owner: 2, type: 'unit.warrior' },
      C: { owner: 1, type: 'unit.warrior' },
      D: { owner: 1, type: 'unit.warrior' },
      E: { owner: 1, type: 'unit.warrior' },
      F: { owner: 1, type: 'unit.warrior' },
    },
  });
  const step = (run: typeof settleContact) =>
    transact(state, ctx, SYSTEMS, (active) => run(state, active), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
  step(settleContact);
  for (const { id, kind } of state.civs) {
    if (kind !== 'major') continue;
    state.tech.civs[id] = {
      known: [],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  }
  for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) pairOf(state, a, b)!.met = 1;
  return { state, ctx, units, tiles, step };
}

const pact = { since: 50, until: null, noticeBy: null };
test('WP-108-AC1 DIP-510: rejects duplicate, either-side denunciation, and war with a friend', () => {
  const { state, ctx } = fixture();
  const command = { type: 'Propose', civ: 0, to: 1, terms: { kind: 'friendship' } } as const;
  const pair = pairOf(state, 0, 1)!;
  pair.friendship = { ...pact, until: 62, noticeBy: 0 };
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_ALREADY' });
  pair.friendship = null;
  viewOf(state, 1, 0)!.denounced = 59;
  expect(validateCommand(state, command, ctx)).toMatchObject({ reason: 'ERR_DIP_DENOUNCED' });
  viewOf(state, 1, 0)!.denounced = null;
  pairOf(state, 1, 2)!.friendship = pact;
  pairOf(state, 0, 2)!.status = 'war';
  expect(validateCommand(state, command, ctx)).toMatchObject({
    reason: 'ERR_DIP_AT_WAR_WITH_PARTNER',
  });
});

test('WP-108-AC2 DIP-520 DIP-530 DIP-540 DIP-580: signing and cancelling separate records', () => {
  const { state, ctx, step } = fixture();
  const pair = pairOf(state, 0, 1)!;
  state.meta.activeCiv = 1;
  const offer = (kind: 'friendship' | 'defensivePact' | 'alliance') =>
    applyCommand(state, { type: 'Propose', civ: 1, to: 0, terms: { kind } }, ctx);
  const sign = (kind: 'friendship' | 'defensivePact' | 'alliance') => {
    state.meta.activeCiv = 1;
    expect(offer(kind).ok).toBe(true);
    state.meta.activeCiv = 0;
    const id = Object.values(state.diplomacy.proposals)[0]!.id;
    expect(
      applyCommand(state, { type: 'RespondProposal', civ: 0, proposal: id, accept: true }, ctx).ok,
    ).toBe(true);
  };
  expect(offer('defensivePact')).toMatchObject({ reason: 'ERR_DIP_TECH' });
  sign('friendship');
  expect(pair.friendship).toMatchObject({ since: 60, until: null });
  for (const civ of [0, 1]) state.tech.civs[civ]!.known.push('tech.chivalry', 'tech.education');
  state.meta.turn = 70;
  sign('defensivePact');
  state.meta.turn = 80;
  sign('alliance');
  expect(pair.alliance).toMatchObject({ since: 80, level: 1, points: 0 });
  expect(grantsPassage(state, 0, 1)).toBe(true);
  expect(
    applyCommand(state, { type: 'CancelTreaty', civ: 0, target: 1, kind: 'alliance' }, ctx).ok,
  ).toBe(true);
  expect(pair.alliance?.endsTurn).toBe(100);
  state.meta.turn = 99;
  expect(step(updateAttitude)).toContainEqual(
    expect.objectContaining({ type: 'TreatyEnded', kind: 'alliance', cause: 'cancelled' }),
  );
  expect(pair).toMatchObject({
    alliance: null,
    friendship: { since: 60 },
    defensivePact: { since: 70 },
    treatyEndedBy: 0,
  });
  expect(grantsPassage(state, 0, 1)).toBe(false);
});

function jointWar(embark: boolean) {
  const { state, ctx } = fixture();
  state.tech.civs[0]!.known.push('tech.currency');
  state.tech.civs[1]!.known.push('tech.currency');
  if (embark) state.tech.civs[1]!.known.push('tech.shipbuilding');
  pairOf(state, 0, 1)!.friendship = pact;
  pairOf(state, 0, 1)!.defensivePact = pact;
  viewOf(state, 0, 2)!.denounced = 55;
  const result = applyCommand(
    state,
    {
      type: 'Propose',
      civ: 0,
      to: 1,
      terms: {
        kind: 'jointWar',
        target: 2,
        give: [{ kind: 'gold', amount: 30 }],
      },
    },
    ctx,
  );
  return { state, ctx, result };
}

test('WP-108-AC3 DIP-600 DIP-610 DIP-620: rejects unreachable targets and locks separate peace', () => {
  expect(jointWar(false).result).toMatchObject({
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'ProposalAnswered',
        accepted: false,
        reason: 'DIP_REJECT_NO_PATH',
      }),
    ]),
  });
  const { state, ctx, result } = jointWar(true);
  if (!result.ok) throw Error(result.reason);
  expect(
    result.events.filter(({ type }) => type === 'WarDeclared' || type === 'TreatySigned'),
  ).toMatchObject([
    { type: 'WarDeclared', aggressor: 0, casusBelli: 'casus.formal' },
    { type: 'WarDeclared', aggressor: 1, casusBelli: 'casus.formal' },
    { type: 'TreatySigned', kind: 'jointWar', target: 2 },
  ]);
  expect(state.civs[1]!.gold).toBe(30);
  expect(pairOf(state, 0, 2)!.war).toMatchObject({
    separatePeaceAfter: 70,
    jointPartners: { 0: 1 },
  });
  expect(viewOf(state, 2, 0)!.grievances).toBe(400);
  expect(viewOf(state, 2, 1)!.grievances).toBe(400);
  const peace: Command = {
    type: 'Propose',
    civ: 0,
    to: 2,
    terms: { kind: 'peace', give: [], take: [] },
  };
  state.meta.turn = 66;
  expect(validateCommand(state, peace, ctx)).toMatchObject({ reason: 'ERR_DIP_JOINT_WAR_LOCK' });
  state.meta.turn = 70;
  expect(validateCommand(state, peace, ctx).ok).toBe(true);
});

test('WP-108-AC4 DIP-610: seeded results and state hashes agree', () => {
  const a = jointWar(true);
  const b = jointWar(true);
  expect(a.result).toEqual(b.result);
  expect(hashState(a.state)).toBe(hashState(b.state));
});
