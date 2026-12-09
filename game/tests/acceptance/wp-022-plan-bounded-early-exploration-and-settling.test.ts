import { expect, test } from 'vitest';
import { planCivTurn } from '#ai/plan.ts';
import { hashState } from '#rules/api.ts';
import { dispatch, expectInvariants, makeState } from '#tests/support/makeState.ts';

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

test('WP-022-AC5 AI-210 AI-220 AI-240: a second settler moves toward an explored site outside capital spacing', () => {
  const land = 'g.'.repeat(10);
  const fixture = makeState([land, ' ' + land, 'gAg.g.gBg.g.g.g.g.g.', ' ' + land, land], {
    civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea' }],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
    },
  });
  const { state, ctx, tiles, units } = fixture;
  dispatch(fixture, { type: 'FoundCity', civ: 0, unit: units.A! });
  const commands = planCivTurn(state, 0, ctx);
  const move = commands.find((command) => command.type === 'MoveUnit' && command.unit === units.B);
  expect(move).toBeDefined();
  const target = state.ai[0]?.numbers[`settleTarget.${units.B}`];
  if (target === undefined) {
    expect(commands).toContainEqual({ type: 'FoundCity', civ: 0, unit: units.B });
    expect(Object.values(state.cities)).toHaveLength(2);
  } else {
    expect(state.ai[0]?.settleTargets).toEqual([target]);
    expect(state.units[units.B!]?.tile).not.toBe(tiles.B);
  }
  expectInvariants(state, ctx);
});
