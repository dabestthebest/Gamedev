import { readFile } from 'node:fs/promises';
import type { Ruleset } from '#data/ruleset.ts';
import { createController } from '#host/controller.ts';
import { createSave } from '#host/persistence/save.ts';
import { hashState } from '#rules/api.ts';
import { loadRuleset } from './validate-data.ts';

type Log = ReturnType<ReturnType<typeof createController>['commandLog']>;

export async function replay(log: Log, rules: Ruleset) {
  if (log.rulesetHash !== rules.hash) throw new Error('Replay ruleset hash does not match');
  const controller = createController(log.setup, rules);
  if (log.base) {
    const record = await createSave(
      log.base,
      { name: 'Replay', buildId: log.buildId, gameId: '', playSeconds: 0 },
      'named',
    );
    await controller.load(new Uint8Array(await record.data.arrayBuffer()));
  }
  const checkpoints = new Map(log.checkpoints.map((entry) => [entry.command, entry]));
  for (const [index, command] of log.commands.entries()) {
    const result = controller.dispatch(command);
    if (!result.ok) throw new Error(`Command ${index + 1}: ${result.reason}`);
    const expected = checkpoints.get(index + 1);
    if (
      expected &&
      (controller.state.meta.turn !== expected.turn ||
        hashState(controller.state) !== expected.hash)
    )
      throw new Error(`Replay divergence at Turn ${expected.turn}`);
  }
  return { turn: controller.state.meta.turn, hash: hashState(controller.state) };
}

if (import.meta.main) {
  try {
    const path = process.argv[2];
    if (!path) throw new Error('Usage: npm run replay -- <file>');
    const { turn, hash } = await replay(
      JSON.parse(await readFile(path, 'utf8')) as Log,
      loadRuleset(),
    );
    console.log(`Turn ${turn}: ${hash}`);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
