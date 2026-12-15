import { readdir } from 'node:fs/promises';
import type { GameEvent } from '#rules/api.ts';
import type { Ruleset } from '#data/ruleset.ts';
import type { runGame } from './game.ts';

export type Record = Awaited<ReturnType<typeof runGame>>['game'];
export type Snapshots = Record['majors'][number]['samples'][number][];
export type Row = { metric: string; value: number | null; band: string; warning: boolean };
export type Collector = {
  id: string;
  doc: string;
  collect(
    record: Record,
    events: readonly GameEvent[],
    snapshots: Snapshots,
    rules?: Ruleset,
  ): Row[];
};

export async function loadCollectors(directory = new URL('./metrics/', import.meta.url)) {
  const files = (await readdir(directory)).filter((name) => name.endsWith('.ts')).sort();
  return Promise.all(
    files.map(async (name) => (await import(new URL(name, directory).href)).default as Collector),
  );
}
