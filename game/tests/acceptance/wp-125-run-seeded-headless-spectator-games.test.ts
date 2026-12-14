import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';
import { decodeSave } from '#host/persistence/codec.ts';
import { applyOverrides } from '#tools/sim/overrides.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const cli = fileURLToPath(new URL('../../tools/sim.ts', import.meta.url));
const invoke = (cwd: string, args: string[]) =>
  promisify(execFile)(process.execPath, [cli, ...args], { cwd });
async function workspace(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), 'wp125-cli-'));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true });
  }
}

test('WP-125-AC1 WP-125-AC3 WP-125-AC4 TEST-440: worker counts and merged shards preserve the game bytes', async () => {
  await workspace(async (dir) => {
    const common = ['--games', '2', '--seed', '1', '--size', 'small', '--max-turns', '30'];
    await invoke(dir, [...common, '--workers', '1', '--json', 'one.json']);
    await invoke(dir, [...common, '--workers', '2', '--json', 'two.json']);
    await Promise.all(
      ['1', '2'].map((k) =>
        invoke(dir, [...common, '--workers', '1', '--shard', k + '/2', '--json', k + '.json']),
      ),
    );
    await invoke(dir, ['--merge', '2.json', '1.json', '--json', 'joined.json']);
    const stable = async (name: string) => {
      const { timing, ...data } = JSON.parse(await readFile(join(dir, name + '.json'), 'utf8'));
      expect(timing.games).toHaveLength(2);
      expect(
        data.games.map(({ turn, outcome }: { turn: number; outcome: string }) => [turn, outcome]),
      ).toEqual([
        [31, 'timeout'],
        [31, 'timeout'],
      ]);
      return JSON.stringify(data);
    };
    const expected = await stable('one');
    expect(await stable('two')).toBe(expected);
    expect(await stable('joined')).toBe(expected);
  });
}, 180_000);

test('WP-125-AC2 WP-125-AC6 ARCH-970 TEST-400: applied overrides, report and round save use the shipped contracts', async () => {
  await workspace(async (dir) => {
    await writeFile(
      join(dir, 'patch.json'),
      JSON.stringify({
        constants: { TEST: { SIM_MAX_TURNS_DEFAULT: 3 } },
      }),
    );
    await invoke(dir, [
      '--only',
      '3',
      '--size',
      'small',
      '--focus',
      'preferred',
      '--patch',
      'patch.json',
      '--set',
      'TEST.SIM_MAX_TURNS_DEFAULT=1',
      '--save-every',
      '1',
      '--report',
      'report.md',
    ]);
    const result = JSON.parse(await readFile(join(dir, 'artifacts/sim-results.json'), 'utf8'));
    expect(result.games).toHaveLength(1);
    expect(result.games[0]).toMatchObject({
      g: 3,
      turn: 2,
      outcome: 'timeout',
      setup: { seed: 'sim-1-3', flags: { aiFocusPreferred: true } },
    });
    expect(await readFile(join(dir, 'report.md'), 'utf8')).toContain(
      'Games: 1, victories: 0, timeouts: 1, errors: 0',
    );
    const rules = loadRuleset((raw) =>
      applyOverrides(raw, {
        constants: { TEST: { SIM_MAX_TURNS_DEFAULT: 1 } },
      }),
    );
    const save = await decodeSave(
      await readFile(join(dir, 'artifacts/sim-save-3-1.json.gz')),
      rules,
    );
    expect(save.state.meta).toMatchObject({
      turn: 2,
      phase: 'ai',
      rulesetHash: result.meta.rulesetHash,
    });
  });
}, 30_000);

test('WP-125-AC5 TEST-400: invalid CLI values exit 2 before writing output', async () => {
  await workspace(async (dir) => {
    await expect(invoke(dir, ['--size', 'tiny'])).rejects.toMatchObject({
      code: 2,
      stderr: 'ERROR sim: unknown --size\n',
    });
    await expect(readFile(join(dir, 'artifacts/sim-results.json'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
  });
});
