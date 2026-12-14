import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const cli = fileURLToPath(new URL('../../tools/sim.ts', import.meta.url));
export const invoke = (cwd: string, args: string[]) =>
  promisify(execFile)(process.execPath, [cli, ...args], { cwd });

export async function workspace(run: (dir: string) => Promise<void>) {
  const dir = await mkdtemp(join(tmpdir(), 'wp126-review-'));
  try {
    await run(dir);
  } finally {
    await rm(dir, { recursive: true });
  }
}
