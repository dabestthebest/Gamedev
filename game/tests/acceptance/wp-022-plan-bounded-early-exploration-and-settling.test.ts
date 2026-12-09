import { expect, test } from 'vitest';
import { planCivTurn } from '#ai/plan.ts';
import { applyCommand, createContext, createGame, hashState } from '#rules/api.ts';
import { dispatch, expectInvariants, makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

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

test('WP-022-AC5 AI-230: choose the better capital site two legal steps away', () => {
  const base = testRuleset();
  const records = Object.fromEntries(
    Object.entries(base.records).filter(([id]) => !id.startsWith('res.')),
  );
  const ctx = createContext({ ...base, records }, { checkInvariants: true, allowDebug: false });
  const { state } = createGame(
    {
      seed: '138',
      mapSize: 'mapsize.small',
      mapType: 'maptype.continents',
      difficulty: 'diff.prince',
      players: [
        { civType: 'civ.rome', human: true },
        { civType: 'civ.korea', human: false },
      ],
      cityStateCount: 0,
      barbarians: 'off',
      villages: true,
      victories: { domination: true, science: true, culture: true },
      religionLimit: 'standard',
      startQuality: 'balanced',
      flags: {},
    },
    ctx,
  );
  expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
  const settler = Object.values(state.units).find(
    ({ owner, type }) => owner === 1 && type === 'unit.settler',
  )!;
  const commands = planCivTurn(state, 1, ctx);
  expect(state.cities[state.civs[1]!.capital!]?.tile ?? state.units[settler.id]?.tile).toBe(447);
  expect(
    commands.find((command) => command.type === 'MoveUnit' && command.unit === settler.id),
  ).toMatchObject({ path: [expect.any(Number), 447] });
  expectInvariants(state, ctx);
});
