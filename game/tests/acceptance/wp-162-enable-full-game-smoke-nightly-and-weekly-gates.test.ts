import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';
import { evaluateSmoke } from '#tools/sim/smoke.ts';

const sim = fileURLToPath(new URL('../../tools/sim.ts', import.meta.url));

test('WP-162-AC1 WP-162-AC2 WP-162-AC4 TEST-510: strict smoke requires ten clean victories and the same timing rows on rerun', () => {
  const indices = Array.from({ length: 10 }, (_, g) => g);
  const games = indices.map((g) => ({ g, outcome: 'victory', turn: 350, error: null }) as const);
  const times = indices.map((g) => ({ g, plans: Array<number>(20).fill(150) }));
  const evaluate = () => evaluateSmoke(games, times, indices);
  const first = evaluate();
  expect(first.map(({ status, value }) => [status, value])).toEqual([
    ['PASS', 0],
    ['PASS', 150],
    ['PASS', 150],
  ]);
  expect(evaluate()).toEqual(first);
  times[3]!.plans[0] = 401;
  const failures = evaluateSmoke(
    games.map((game) => (game.g === 7 ? { ...game, outcome: 'timeout', turn: 101 } : game)),
    times,
    indices,
  );
  expect(failures.map(({ status, value }) => [status, value])).toEqual([
    ['FAIL', 1],
    ['PASS', 150],
    ['FAIL', 401],
  ]);
  expect(failures[0]!.games).toEqual([7]);
  expect(failures[2]!.games).toEqual([3]);
});

test('WP-162-AC5 WP-162-AC6 TEST-400 TEST-510: CLI validates inputs before writing and retains failed smoke results', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wp162-smoke-'));
  const invoke = (...args: string[]) =>
    promisify(execFile)(process.execPath, [sim, ...args], { cwd: dir });
  try {
    await expect(invoke('--gate', 'smoke', '--max-turns', '0')).rejects.toMatchObject({ code: 2 });
    expect(await readdir(dir)).toEqual([]);
    await expect(
      invoke(
        '--gate',
        'smoke',
        '--size',
        'small',
        '--civs',
        '2',
        '--max-turns',
        '1',
        '--json',
        'smoke.json',
        '--report',
        'smoke.md',
      ),
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining('npm run sim -- --only 0 --seed 1'),
    });
    const report = JSON.parse(await readFile(join(dir, 'smoke.json'), 'utf8'));
    expect(report.games[0]).toMatchObject({ g: 0, outcome: 'timeout' });
    expect(report.gates[0]).toMatchObject({ gate: 'TEST-510', status: 'FAIL', games: [0] });
    expect(await readFile(join(dir, 'smoke.md'), 'utf8')).toContain('## Gates');
  } finally {
    await rm(dir, { recursive: true });
  }
}, 30_000);

test('WP-162-AC2 TEST-510 TEST-400: only the merged smoke batch receives a gate verdict', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wp162-smoke-shard-'));
  const invoke = (...args: string[]) =>
    promisify(execFile)(process.execPath, [sim, ...args], { cwd: dir });
  try {
    await invoke(
      '--gate',
      'smoke',
      '--games',
      '1',
      '--size',
      'small',
      '--civs',
      '2',
      '--max-turns',
      '1',
      '--shard',
      '1/1',
      '--json',
      'shard.json',
    );
    const shard = JSON.parse(await readFile(join(dir, 'shard.json'), 'utf8'));
    expect(shard.gates).toBeUndefined();
    expect(shard.games[0]).toMatchObject({ g: 0, outcome: 'timeout' });
    await expect(invoke('--merge', 'shard.json')).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining('ERROR TEST-510 FAIL'),
    });
  } finally {
    await rm(dir, { recursive: true });
  }
}, 30_000);

test('WP-162-AC6 TEST-400 TEST-510: merged smoke timeouts include a usable override patch', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wp162-smoke-patch-'));
  const invoke = (...args: string[]) =>
    promisify(execFile)(process.execPath, [sim, ...args], { cwd: dir });
  try {
    await invoke(
      '--gate',
      'smoke',
      '--size',
      'small',
      '--civs',
      '2',
      '--max-turns',
      '1',
      '--shard',
      '1/1',
      '--set',
      'TEST.IDLE_SETTLER_TURNS=11',
      '--json',
      'shard.json',
    );
    const merged = invoke('--merge', 'shard.json');
    await expect(merged).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringMatching(/--patch artifacts\/sim-repro-patch[\w-]*\.json/),
    });
    const patch = (await merged.catch(
      ({ stderr }: { stderr: string }) =>
        /--patch (artifacts\/sim-repro-patch[\w-]*\.json)/.exec(stderr)![1]!,
    )) as string;
    const original = await readFile(join(dir, patch), 'utf8');
    const result = async (name: string) => JSON.parse(await readFile(join(dir, name), 'utf8'));
    const later = await result('shard.json');
    later.meta.overrides[0].constants.TEST.IDLE_SETTLER_TURNS = 12;
    later.games[0].outcome = 'victory';
    later.timing.games[0].plans = [100];
    await writeFile(join(dir, 'later.json'), JSON.stringify(later));
    await invoke('--merge', 'later.json');
    expect(await readFile(join(dir, patch), 'utf8')).toBe(original);
    await expect(
      invoke(
        '--gate',
        'smoke',
        '--only',
        '0',
        '--size',
        'small',
        '--civs',
        '2',
        '--max-turns',
        '1',
        '--patch',
        patch,
        '--json',
        'repro.json',
      ),
    ).rejects.toMatchObject({ code: 1 });
    expect((await result('repro.json')).games).toEqual((await result('shard.json')).games);
  } finally {
    await rm(dir, { recursive: true });
  }
}, 30_000);

test('WP-162-AC4 TEST-440 TEST-510: changing planning samples changes only the timing block', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wp162-smoke-timing-'));
  const invoke = (...args: string[]) =>
    promisify(execFile)(process.execPath, [sim, ...args], { cwd: dir });
  try {
    await invoke(
      '--gate',
      'smoke',
      '--size',
      'small',
      '--civs',
      '2',
      '--max-turns',
      '1',
      '--shard',
      '1/1',
      '--json',
      'shard.json',
    );
    const load = async (name: string) => JSON.parse(await readFile(join(dir, name), 'utf8'));
    const shard = await load('shard.json');
    for (const ms of [150, 401]) {
      shard.timing.games[0].plans = [ms];
      await writeFile(join(dir, 'shard.json'), JSON.stringify(shard));
      await expect(invoke('--merge', 'shard.json', '--json', ms + '.json')).rejects.toMatchObject({
        code: 1,
      });
    }
    const { timing: fast, ...first } = await load('150.json');
    const { timing: slow, ...second } = await load('401.json');
    expect(second).toEqual(first);
    expect(fast.gates.map(({ status }: { status: string }) => status)).toEqual(['PASS', 'PASS']);
    expect(slow.gates.map(({ status }: { status: string }) => status)).toEqual(['FAIL', 'FAIL']);
  } finally {
    await rm(dir, { recursive: true });
  }
}, 30_000);
