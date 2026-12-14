import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { createContext, createGame } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { playRounds } from '#tools/lib/drive.ts';
import { runGame } from '#tools/sim/game.ts';
import { simulationSetup } from '#tools/sim/setup.ts';

const rules = testRuleset();

test('WP-125b-AC1 TEST-410 TEST-415: nightly setup and preferred focus are reproducible', () => {
  const options = { seed: '1', gate: 'nightly', focus: 'preferred' } as const;
  const setup = simulationSetup(rules, options, 3);
  expect(setup).toEqual(simulationSetup(rules, options, 3));
  expect(setup).toMatchObject({
    seed: 'sim-1-3',
    mapSize: 'mapsize.small',
    mapType: 'maptype.continents',
    cityStateCount: 3,
    flags: { aiFocusPreferred: true },
  });
  expect(
    setup.players.map(({ civType, human }) => [
      Object.values(rules.aiProfiles!.leaders).find(({ civ }) => civ === civType)?.focusPref,
      human,
    ]),
  ).toEqual([
    [expect.objectContaining({ science: expect.any(Number) }), false],
    [expect.objectContaining({ culture: expect.any(Number) }), false],
  ]);
  for (const [seat, focus] of ['science', 'culture'].entries()) {
    const pref = Object.values(rules.aiProfiles!.leaders).find(
      ({ civ }) => civ === setup.players[seat]!.civType,
    )!.focusPref;
    expect(pref[focus as keyof typeof pref]).toBe(Math.max(...Object.values(pref)));
  }
});

test('WP-125b-AC2 TEST-420 TEST-425: the spectator driver ends the first full round at seat zero', async () => {
  const setup = { ...simulationSetup(rules, { seed: '1', size: 'small' }, 0), seed: 'det-1' };
  const ctx = createContext(rules);
  const { state } = createGame(setup, ctx);
  expect(
    Object.values(state.units)
      .filter(({ owner }) => owner === 0)
      .map(({ type }) => type),
  ).toEqual(['unit.settler', 'unit.warrior', 'unit.scout']);
  const commands: string[] = [];
  const rounds: number[] = [];
  await playRounds(state, ctx, {
    rounds: 1,
    checkRound: true,
    onRound: ({ meta }) => {
      rounds.push(meta.turn);
    },
    onCommand: (command) => {
      if (command.civ !== 0) return;
      commands.push(command.type);
      if (command.type === 'EndTurn') expect(command.force).toBe(false);
    },
  });
  expect(commands.slice(-2)).toEqual(['SetAIMemory', 'EndTurn']);
  expect(rounds).toEqual([2]);
  expect(state.meta).toMatchObject({ turn: 2, phase: 'ai', activeCiv: 0 });
});

test('WP-125b-AC3 TEST-430: a failed game records the error and preserves its replay prefix', async () => {
  const path = await mkdtemp(join(tmpdir(), 'wp125-'));
  try {
    const { game } = await runGame(
      rules,
      {
        seed: '1',
        size: 'small',
        civs: 4,
        maxTurns: 1,
        checkInvariants: 'round',
      },
      0,
      'test',
      path,
    );
    expect(game.outcome).toBe('error');
    expect(game.error).toMatchObject({ g: 0, seed: '1', turn: 1, civ: 0 });
    expect(JSON.parse(await readFile(join(path, 'sim-fail-0.json'), 'utf8'))).toMatchObject({
      setup: game.setup,
      rulesetHash: rules.hash,
      commands: [],
    });
  } finally {
    await rm(path, { recursive: true });
  }
});
