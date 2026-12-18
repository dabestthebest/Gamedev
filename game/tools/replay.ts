import { readFile } from 'node:fs/promises';
import type { Ruleset } from '#data/ruleset.ts';
import { createController } from '#host/controller.ts';
import { createSave } from '#host/persistence/save.ts';
import {
  applyCommand,
  createContext,
  createGame,
  hashState,
  rebuildVisibility,
} from '#rules/api.ts';
import { applyOverrides } from './sim/overrides.ts';
import { loadRuleset } from './validate-data.ts';

type Log = ReturnType<ReturnType<typeof createController>['commandLog']> & {
  overrides?: unknown[];
};

export async function replay(log: Log, rules: Ruleset) {
  if (log.rulesetHash !== rules.hash) throw new Error('Replay ruleset hash does not match');
  if (!log.setup.players.some(({ human }) => human)) {
    const ctx = createContext(rules, { checkInvariants: false, allowDebug: false });
    const state = log.base ? structuredClone(log.base) : createGame(log.setup, ctx).state;
    rebuildVisibility(state, ctx);
    return replayCommands(
      log,
      () => state,
      (command) => applyCommand(state, command, ctx),
    );
  }
  const controller = createController(
    log.setup,
    rules,
    undefined,
    undefined,
    !!log.autoplayTurns?.length,
  );
  if (log.base) {
    const record = await createSave(
      log.base,
      { name: 'Replay', buildId: log.buildId, gameId: '', playSeconds: 0 },
      'named',
    );
    await controller.load(new Uint8Array(await record.data.arrayBuffer()));
  }
  return replayCommands(
    log,
    () => controller.state,
    controller.dispatch,
    () => controller.autoplay(1),
  );
}

async function replayCommands(
  log: Log,
  state: () => ReturnType<typeof createController>['state'],
  dispatch: ReturnType<typeof createController>['dispatch'],
  autoplay?: () => Promise<unknown>,
) {
  const checkpoints = new Map(log.checkpoints.map((entry) => [entry.command, entry]));
  let turnIndex = 0;
  const turns = log.autoplayTurns ?? [];
  async function playAt(at: number) {
    while (turns[turnIndex]?.at === at) {
      if (!autoplay) throw new Error('Replay has no human autoplay seat');
      await autoplay();
      if (hashState(state()) !== turns[turnIndex]!.hash)
        throw new Error(`Replay autoplay divergence at Turn ${state().meta.turn}`);
      turnIndex++;
    }
  }
  await playAt(0);
  for (const [index, command] of log.commands.entries()) {
    const result = dispatch(command);
    if (!result.ok) throw new Error(`Command ${index + 1}: ${result.reason}`);
    const expected = checkpoints.get(index + 1);
    if (expected && (state().meta.turn !== expected.turn || hashState(state()) !== expected.hash))
      throw new Error(`Replay divergence at Turn ${expected.turn}`);
    await playAt(index + 1);
  }
  if (turnIndex !== turns.length) throw new Error('Invalid replay autoplay position');
  return { turn: state().meta.turn, hash: hashState(state()) };
}

if (import.meta.main) {
  try {
    const path = process.argv[2];
    if (!path) throw new Error('Usage: npm run replay -- <file>');
    const log = JSON.parse(await readFile(path, 'utf8')) as Log;
    if (!log.setup) throw new Error('Replay has no initialized setup');
    const rules = loadRuleset((raw) =>
      log.overrides?.forEach((patch) => applyOverrides(raw, patch)),
    );
    const { turn, hash } = await replay(log, rules);
    console.log(`Turn ${turn}: ${hash}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
