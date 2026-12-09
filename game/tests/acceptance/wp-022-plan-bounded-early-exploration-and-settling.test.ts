import { expect, test } from 'vitest';
import { planCivTurn } from '#ai/plan.ts';
import { hashState } from '#rules/api.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-022-AC1 AI-010 AI-030 AI-230 AI-250 AI-280 AI-410: the bounded scout and capital turn is repeatable', () => {
  function run() {
    const { state, ctx } = makeState(['gSg.g.g.gUg.g.g.g.'], {
      civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea' }],
      units: { S: { owner: 0, type: 'unit.settler' }, U: { owner: 0, type: 'unit.scout' } },
    });
    state.tech.civs[0] = {
      known: [],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    const commands = planCivTurn(state, 0, ctx);
    expect(commands.map(({ type }) => type)).toEqual([
      'FoundCity',
      'SetResearch',
      'SetQueue',
      'MoveUnit',
      'SetAIMemory',
      'EndTurn',
    ]);
    expect(state.meta.activeCiv).toBe(1);
    expect(state.tech.civs[0]!.queue).toHaveLength(1);
    expect(state.ai[0]?.researchTarget).toBe(state.tech.civs[0]!.queue[0]);
    expect(Object.values(state.cities)[0]!.queue).toHaveLength(1);
    expectInvariants(state, ctx);
    return { commands, hash: hashState(state) };
  }
  expect(run()).toEqual(run());
});
