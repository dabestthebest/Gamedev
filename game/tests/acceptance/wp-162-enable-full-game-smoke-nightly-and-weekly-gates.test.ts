import { execFile } from 'node:child_process';
import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { expect, test } from 'vitest';
import { evaluateDifficulty, evaluateNightly, gateRow } from '#tools/sim/gates.ts';
import { parseOptions } from '#tools/sim/options.ts';
import { difficultyGamesPerLevel, simulationSetup } from '#tools/sim/setup.ts';
import { evaluateSmoke } from '#tools/sim/smoke.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

const sim = fileURLToPath(new URL('../../tools/sim.ts', import.meta.url));

test('WP-162-AC2 TEST-500 TEST-520 TEST-530: sparse and two-major cohorts have separate dispositions', () => {
  const sample = (g: number, turn: number, n: number) =>
    ({
      g,
      turn,
      outcome: 'victory',
      type: 'domination',
      victoryFocus: 'domination',
      error: null,
      captures: [],
      sieges: [],
      idleSettlers: 0,
      firstNavigation: null,
      mainlandBCity: null,
      watch: [],
      setup: null,
      winner: 0,
      firstWar: null,
      firstVillage: null,
      majors: Array.from({ length: n }, (_, civ) => ({
        civ,
        civilization: String(civ),
        focus: [],
        probes: [],
        samples: {},
        eliminatedTurn: null,
        metrics: {
          eras: [],
          policy20: null,
          landOut: null,
          shortfalls: [],
          debtDisbands: 0,
          turns: 1,
          emptyTurns: 0,
          emptyStreak: 0,
          cadenceTurns: 0,
        },
      })),
    }) as unknown as Parameters<typeof evaluateNightly>[0][number];
  const games = [sample(0, 118, 2), sample(1, 170, 3)];
  for (let i = 0; i < 2; i++)
    games[1]!.majors[0]!.probes.push({
      id: 'P4',
      era: 'era.ancient',
      scheduled: 1,
      cost: 300,
      turn: 1,
      nominalTurns: 18,
    });
  const run = (twoMajorActive: boolean, minSample = 1) =>
    evaluateNightly(games, [0, 1], { minSample, twoMajorActive, landOutActive: false });
  const pace = (rows: ReturnType<typeof run>) =>
    rows.filter(({ gate }) => gate === 'N02' || gate === 'N02/2M');
  expect(pace(run(false)).map(({ value, status }) => [value, status])).toEqual([
    [170, 'PASS'],
    [118, 'WARN'],
  ]);
  expect(pace(run(true))[1]!.status).toBe('FAIL');
  expect(pace(run(true, 20))[1]).toMatchObject({ value: null, status: 'WARN' });
  expect(run(false, 2).find(({ metric }) => metric === 'P4/era.ancient')).toMatchObject({
    population: 1,
    value: null,
    status: 'WARN',
  });
  expect(gateRow('N12', 'Ancient', 46, [40, 45], [38, 47]).status).toBe('WARN');
  expect(gateRow('N12', 'Ancient', 48, [40, 45], [38, 47]).status).toBe('FAIL');
});

test('WP-162-AC3 TEST-550: difficulty uses sixty spectator games per level and only the specified thresholds', () => {
  const rules = testRuleset();
  const defaults = parseOptions(['--gate', 'difficulty']).game;
  expect(defaults).toMatchObject({ games: 120, seed: '9000' });
  expect(simulationSetup(rules, defaults, 0)).toMatchObject({
    mapSize: 'mapsize.medium',
    mapType: 'maptype.continents',
    players: Array.from({ length: 4 }, () => expect.objectContaining({ human: false })),
  });
  const small = parseOptions(['--gate', 'difficulty', '--size', 'small']).game;
  expect(simulationSetup(rules, small, 0)).toMatchObject({
    mapSize: 'mapsize.small',
    players: Array.from({ length: 3 }, () => expect.objectContaining({ human: false })),
    cityStateCount: 5,
  });
  const options = {
    seed: '9000',
    size: 'medium',
    type: 'continents',
    civs: 4,
    gate: 'difficulty',
  } as const;
  const indices = Array.from({ length: difficultyGamesPerLevel * 2 }, (_, g) => g);
  const games = indices.map((g) => {
    const setup = simulationSetup(rules, options, g);
    expect(setup.players.every(({ human }) => !human)).toBe(true);
    return {
      g,
      setup,
      turn: setup.difficulty === 'diff.emperor' ? 139 : 230,
      outcome: 'victory',
      error: null,
    };
  }) as Parameters<typeof evaluateDifficulty>[0];
  expect(games.filter(({ setup }) => setup?.difficulty === 'diff.emperor')).toHaveLength(60);
  expect(games.filter(({ setup }) => setup?.difficulty === 'diff.chieftain')).toHaveLength(60);
  expect(evaluateDifficulty(games, indices, 140, 230).map(({ status }) => status)).toEqual([
    'PASS',
    'FAIL',
    'PASS',
  ]);
});

test('WP-162-AC2 WP-162-AC4 WP-162-AC6 TEST-520: evaluate the complete population after merging shards', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'wp162-shards-'));
  const invoke = (...args: string[]) =>
    promisify(execFile)(process.execPath, [sim, ...args], { cwd: dir });
  try {
    const options = ['--gate', 'nightly', '--games', '2', '--max-turns', '1', '--seed', '1000'];
    for (const i of [1, 2]) await invoke(...options, '--shard', `${i}/2`, '--json', `${i}.json`);
    const load = async (file: string) => JSON.parse(await readFile(join(dir, file), 'utf8'));
    expect((await load('1.json')).gates).toBeUndefined();
    for (const [first, second] of [
      [1, 2],
      [2, 1],
    ])
      await expect(
        invoke('--merge', `${first}.json`, `${second}.json`, '--json', `m${first}.json`),
      ).rejects.toMatchObject({ code: 1 });
    const { timing, ...merged } = await load('m1.json');
    const { timing: reversedTiming, ...reversed } = await load('m2.json');
    expect(timing.games).toHaveLength(2);
    expect(reversedTiming.games).toHaveLength(2);
    expect(merged).toEqual(reversed);
    expect(merged.gates[0]).toMatchObject({ gate: 'N01', games: [0, 1], population: 2 });
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}, 30_000);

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
    expect(report.gates).toHaveLength(1);
    expect(report.timing.gates).toHaveLength(2);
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
