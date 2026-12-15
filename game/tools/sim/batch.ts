import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { loadRuleset } from '../validate-data.ts';
import { loadCollectors } from './collectors.ts';
import { runGame } from './game.ts';
import type { GameOptions } from './game.ts';
import { applyOverrides } from './overrides.ts';

type Input = {
  options: GameOptions;
  overrides: unknown[];
  indices: number[];
  buildId: string;
  artifacts: string;
};
export type GameResult = Awaited<ReturnType<typeof run>>[number];

async function run(input: Input) {
  const rules = loadRuleset((raw) =>
    input.overrides.forEach((patch) => applyOverrides(raw, patch)),
  );
  const collectors = await loadCollectors();
  const results = [];
  for (const g of input.indices) {
    const { game, timing, events } = await runGame(
      rules,
      input.options,
      g,
      input.buildId,
      input.artifacts,
      input.overrides,
    );
    const snapshots = game.majors.flatMap(({ samples }) => Object.values(samples));
    const rows = collectors.map(({ id, doc, collect }) => ({
      id,
      doc,
      rows: game.outcome === 'error' ? [] : collect(game, events, snapshots, rules),
    }));
    results.push({ game: { ...game, collectors: rows }, timing });
  }
  return results;
}

if (!isMainThread) parentPort!.postMessage(await run(workerData as Input));

export async function runBatch(input: Input, workers: number) {
  const n = Math.min(input.indices.length, workers);
  const batches = Array.from({ length: n }, (_, i) => input.indices.filter((_, j) => j % n === i));
  const completed = await Promise.all(
    batches.map(
      (indices) =>
        new Promise<GameResult[]>((resolve, reject) => {
          const worker = new Worker(new URL(import.meta.url), {
            workerData: { ...input, indices },
          });
          worker.once('message', resolve);
          worker.once('error', reject);
          worker.once('exit', (code) => {
            if (code !== 0) reject(new Error('Simulation worker exited ' + code));
          });
        }),
    ),
  );
  return completed.flat().sort((a, b) => a.game.g - b.game.g);
}
