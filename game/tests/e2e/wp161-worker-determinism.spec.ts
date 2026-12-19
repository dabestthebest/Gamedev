import { execFileSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';

test('WP-161-AC2 ARCH-640 ARCH-520 T12: ten browser worker rounds match synchronous replay', async ({
  page,
}) => {
  const workers: string[] = [];
  page.on('worker', (worker) => workers.push(worker.url()));
  await page.goto('/?seed=42&debug=1&noaudio=1');
  await page.waitForFunction(() => '__game' in window);
  const result = await page.evaluate(async () => {
    const { __game } = window as typeof window & {
      __game: {
        autoplay(rounds: number): Promise<void>;
        exportCommandLog(): string;
        hash(): string;
        errors: string[];
      };
    };
    await __game.autoplay(10);
    return { log: __game.exportCommandLog(), hash: __game.hash(), errors: __game.errors };
  });
  expect(workers.some((url) => url.includes('/ai.worker-'))).toBe(true);
  expect(result.errors).toEqual([]);
  expect(JSON.parse(result.log).autoplayTurns).toHaveLength(10);
  const dir = await mkdtemp(join(tmpdir(), 'wp161-replay-'));
  try {
    const log = join(dir, 'worker.json');
    await writeFile(log, result.log);
    const output = execFileSync(process.execPath, ['tools/replay.ts', log], { encoding: 'utf8' });
    expect(output.trim()).toBe(`Turn 11: ${result.hash}`);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
