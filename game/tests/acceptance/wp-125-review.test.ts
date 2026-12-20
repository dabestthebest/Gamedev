import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';

const invoke = (cwd: string, tool: 'sim' | 'replay', ...args: string[]) =>
  promisify(execFile)(
    process.execPath,
    [fileURLToPath(new URL(`../../tools/${tool}.ts`, import.meta.url)), ...args],
    { cwd },
  );

test('WP-125-AC5 TEST-400: invalid map size and player count are rejected before writing artifacts', async () => {
  await workspace(async (dir) => {
    await expect(
      invoke(dir, 'sim', '--size', 'small', '--civs', '4', '--games', '2'),
    ).rejects.toMatchObject({
      code: 2,
      stderr: 'ERROR sim: invalid setup for game 0: ERR_MAPGEN_SETUP (players)\n',
    });
    expect(await readdir(dir)).toEqual([]);
  });
}, 30_000);

async function workspace(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), 'wp125-review-'));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true });
  }
}

test('WP-125-AC5 TEST-415: nightly skips incompatible rows without dropping valid game indices', async () => {
  await workspace(async (dir) => {
    await expect(
      invoke(dir, 'sim', '--gate', 'nightly', '--civs', '4', '--games', '4', '--max-turns', '1'),
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining(
        'Skipping sim game 3: ERR_MAPGEN_SETUP (players)\nERROR N01 FAIL:',
      ),
    });
    const data = JSON.parse(await readFile(join(dir, 'artifacts/sim-results.json'), 'utf8'));
    expect(
      data.games.map(({ g, outcome }: { g: number; outcome: string }) => [g, outcome]),
    ).toEqual([
      [0, 'timeout'],
      [1, 'timeout'],
      [2, 'timeout'],
    ]);
    expect(await readdir(join(dir, 'artifacts'))).toEqual(['sim-results.json']);
    expect(data.gates[0]).toMatchObject({ gate: 'N01', status: 'FAIL', games: [0, 1, 2, 3] });
  });
}, 30_000);

test('WP-125b-AC3 TEST-430: replay applies a spectator failure prefix once with the embedded rules overrides', async () => {
  await workspace(async (dir) => {
    await mkdir(join(dir, 'artifacts', 'sim-save-0-2.json.gz'), { recursive: true });
    for (const overrides of [[], ['--set', 'TEST.IDLE_SETTLER_TURNS=11']]) {
      await expect(
        invoke(
          dir,
          'sim',
          '--size',
          'small',
          '--max-turns',
          '2',
          '--save-every',
          '1',
          ...overrides,
        ),
      ).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining('EEXIST') });
      const log = 'artifacts/sim-fail-0.json';
      const { checkpoints } = JSON.parse(await readFile(join(dir, log), 'utf8'));
      expect(checkpoints).toHaveLength(2);
      const { stdout } = await invoke(dir, 'replay', log);
      expect(stdout).toBe(`Turn 3: ${checkpoints[1].hash}\n`);
    }
  });
}, 30_000);

test('WP-125-AC2 ARCH-970: two runs keep both snapshots for the same game index and round', async () => {
  await workspace(async (dir) => {
    const args = ['--size', 'small', '--max-turns', '1', '--save-every', '1'];
    await invoke(dir, 'sim', ...args, '--seed', '1');
    const first = join(dir, 'artifacts/sim-save-0-1.json.gz');
    const contents = await readFile(first);
    await invoke(dir, 'sim', ...args, '--seed', '2');
    expect(await readFile(first)).toEqual(contents);
    expect(await readFile(join(dir, 'artifacts/sim-save-0-1-1.json.gz'))).not.toEqual(contents);
  });
}, 30_000);

test('WP-125-AC5 TEST-400: the effective default turn cap must be positive', async () => {
  await workspace(async (dir) => {
    for (const cap of [0, -1]) {
      await expect(
        invoke(dir, 'sim', '--set', `TEST.SIM_MAX_TURNS_DEFAULT=${cap}`),
      ).rejects.toMatchObject({ code: 2, stderr: 'ERROR sim: unknown --max-turns\n' });
    }
    await expect(readFile(join(dir, 'artifacts/sim-results.json'))).rejects.toMatchObject({
      code: 'ENOENT',
    });
    await invoke(
      dir,
      'sim',
      '--set',
      'TEST.SIM_MAX_TURNS_DEFAULT=0',
      '--max-turns',
      '1',
      '--size',
      'small',
    );
    const result = JSON.parse(await readFile(join(dir, 'artifacts/sim-results.json'), 'utf8'));
    expect(result.games[0].turn).toBe(2);
  });
}, 30_000);

test('WP-125-AC1 TEST-440: shards merge when identical flags appear in different orders', async () => {
  await workspace(async (dir) => {
    const args = ['--size', 'small', '--games', '2', '--max-turns', '1'];
    await invoke(
      dir,
      'sim',
      ...args,
      '--shard',
      '1/2',
      '--flags',
      'noVictory=true,aiFocusPreferred=false',
      '--json',
      'one.json',
    );
    await invoke(
      dir,
      'sim',
      ...args,
      '--shard',
      '2/2',
      '--flags',
      'aiFocusPreferred=false,noVictory=true',
      '--json',
      'two.json',
    );
    await invoke(dir, 'sim', '--merge', 'two.json', 'one.json');
    const result = JSON.parse(await readFile(join(dir, 'artifacts/sim-results.json'), 'utf8'));
    expect(result.meta.options.flags).toEqual({ aiFocusPreferred: false, noVictory: true });
    expect(result.games.map(({ g }: { g: number }) => g)).toEqual([0, 1]);
  });
}, 30_000);
