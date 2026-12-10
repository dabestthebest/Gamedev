import { expect, test } from 'vitest';
import { applyCommand, hashState, promiseBreaks } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-110a-AC1 WP-110a-AC3 DIP-835: public preview reads active promises in CivId order without dispatch', () => {
  const { state, ctx, units } = makeState(['gAg.g.g.gSg.g.g.gB'], {
    turn: 35,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
    ],
    units: {
      A: { owner: 1, type: 'unit.settler' },
      B: { owner: 2, type: 'unit.settler' },
      S: { owner: 0, type: 'unit.settler' },
    },
  });
  for (const [asker, at] of [
    [2, 'B'],
    [1, 'A'],
  ] as const) {
    state.meta.activeCiv = asker;
    expect(applyCommand(state, { type: 'FoundCity', civ: asker, unit: units[at]! }, ctx).ok).toBe(
      true,
    );
    state.diplomacy.views[`${asker}>0`]!.promises.push({
      kind: 'promise.no_settling',
      made: 30,
      until: 50,
      state: 'active',
    });
  }
  state.meta.activeCiv = 0;
  state.diplomacy.views['2>0']!.promises.push({
    kind: 'promise.no_war',
    made: 30,
    until: 50,
    state: 'active',
  });
  const proposal = state.meta.nextId++;
  state.diplomacy.proposals[proposal] = {
    id: proposal,
    from: 1,
    to: 0,
    turn: 35,
    terms: { kind: 'jointWar', target: 2, give: [] },
  };
  const before = hashState(state);
  expect(promiseBreaks(state, ctx.rules, { type: 'FoundCity', civ: 0, unit: units.S! })).toEqual([
    { asker: 1, promise: 'promise.no_settling' },
    { asker: 2, promise: 'promise.no_settling' },
  ]);
  const respond = { type: 'RespondProposal', civ: 0, proposal } as const;
  expect(promiseBreaks(state, ctx.rules, { ...respond, accept: true })).toEqual([
    { asker: 2, promise: 'promise.no_war' },
  ]);
  expect(promiseBreaks(state, ctx.rules, { ...respond, accept: false })).toEqual([]);
  expect(hashState(state)).toBe(before);
  state.diplomacy.views['2>0']!.promises[1]!.state = 'broken';
  expect(promiseBreaks(state, ctx.rules, { type: 'DeclareWar', civ: 0, target: 2 })).toEqual([]);
});

test('WP-110a-AC2 DIP-810 DIP-850 DIP-970: load canonical constants in their defined units', () => {
  const { ctx } = makeState(['g.g.']);
  expect(ctx.rules.constants.DIP).toMatchObject({
    PROMISE_TURNS: 20,
    PROMISE_TRIGGER_TURNS: 10,
    G_PROMISE_REFUSED: 100,
    G_PROMISE_BROKEN: 400,
    DEMAND_GOLD_MAX_PCT: 25,
    DEMAND_MIN_RATIO_PCT: 200,
    DEMAND_YIELD_RATIO_PCT: 250,
    DENOUNCE_HOSTILE: -40,
    DENOUNCE_DROP: 20,
    DENOUNCE_REFLEX_TURNS: 5,
  });
});
