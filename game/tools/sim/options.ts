import { availableParallelism } from 'node:os';
import { parseArgs } from 'node:util';
import type { GameOptions } from './game.ts';
import { difficultyGamesPerLevel } from './setup.ts';

export type Options = GameOptions & { games: number };

export class InvalidOption extends Error {
  constructor(name: string) {
    super('unknown ' + name);
  }
}

export function parseOptions(args: string[]) {
  const keys = [
    'games',
    'seed',
    'size',
    'type',
    'civs',
    'difficulty',
    'max-turns',
    'gate',
    'report',
    'json',
    'save-every',
    'only',
    'shard',
    'focus',
    'flags',
    'patch',
    'check-invariants',
    'workers',
    'baseline',
  ];
  function parse() {
    try {
      return parseArgs({
        args,
        options: {
          ...Object.fromEntries(keys.map((key) => [key, { type: 'string' }])),
          set: { type: 'string', multiple: true },
          merge: { type: 'string' },
        },
        allowPositionals: true,
      });
    } catch (error) {
      if (!(error instanceof Error)) throw error;
      const name = /'(--?[^'\s]+)/.exec(error.message)?.[1];
      if (name) throw new InvalidOption(name);
      throw error;
    }
  }
  const { values: parsed, positionals } = parse();
  const values: Record<string, string | string[] | undefined> = parsed;
  const unknown = (key: string): never => {
    throw new InvalidOption('--' + key);
  };
  const number = (key: string, min = 1): number | undefined => {
    const raw = values[key];
    if (raw === undefined) return;
    const value = Number(raw);
    return typeof raw === 'string' &&
      /^\d+$/.test(raw) &&
      Number.isSafeInteger(value) &&
      value >= min
      ? value
      : unknown(key);
  };
  const choice = <T extends string>(key: string, allowed: readonly T[]): T | undefined => {
    const value = values[key];
    if (value === undefined) return;
    return allowed.includes(value as T) ? (value as T) : unknown(key);
  };
  const string = (key: string) => values[key] as string | undefined;
  const merge = values.merge === undefined ? [] : [values.merge as string, ...positionals];
  if (!merge.length && positionals.length) throw new InvalidOption(positionals[0]!);
  const shard = string('shard')
    ?.match(/^(\d+)\/(\d+)$/)
    ?.slice(1)
    .map(Number);
  if (
    values.shard &&
    (!shard || !shard.every(Number.isSafeInteger) || shard[0]! < 1 || shard[0]! > shard[1]!)
  )
    unknown('shard');
  const flags: Record<string, boolean> = {};
  for (const entry of string('flags')?.split(',') ?? []) {
    const [key, value] = entry.split('=');
    if (
      !key ||
      !['continentsTwoPlusTwo', 'aiFocusPreferred', 'noVictory'].includes(key) ||
      !/^[^=]+=(true|false)$/.test(entry)
    )
      unknown('flags');
    flags[key!] = value === 'true';
  }
  const civs = number('civs');
  const gate = choice('gate', ['smoke', 'nightly', 'calibration', 'difficulty', 'landing']);
  if (civs !== undefined && (civs < 2 || civs > 4)) unknown('civs');
  return {
    game: {
      seed: string('seed') ?? (gate === 'difficulty' ? '9000' : '1'),
      games: number('games') ?? (gate === 'difficulty' ? difficultyGamesPerLevel * 2 : 1),
      size: choice('size', ['small', 'medium', 'large'] as const),
      type: choice('type', ['continents', 'pangaea'] as const),
      civs: civs as Options['civs'],
      difficulty: choice('difficulty', [
        'diff.chieftain',
        'diff.prince',
        'diff.king',
        'diff.emperor',
      ] as const),
      maxTurns: number('max-turns'),
      gate,
      focus: choice('focus', ['auto', 'preferred'] as const) ?? 'auto',
      flags: Object.fromEntries(Object.entries(flags).sort(([a], [b]) => (a < b ? -1 : 1))),
      saveEvery: number('save-every'),
      checkInvariants: choice('check-invariants', ['off', 'round', 'command'] as const) ?? 'round',
    },
    only: number('only', 0),
    workers: number('workers') ?? availableParallelism(),
    shard,
    json: string('json') ?? 'artifacts/sim-results.json',
    report: string('report'),
    baseline: string('baseline'),
    patch: string('patch'),
    set: values.set as string[] | undefined,
    merge,
  };
}
