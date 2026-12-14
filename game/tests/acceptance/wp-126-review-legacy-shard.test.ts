import { expect, test } from 'vitest';
import { readFile, writeFile } from 'node:fs/promises';
import { invoke, workspace } from './wp-126-review-cli.ts';

test('WP-126-AC5 TEST-450: reject legacy shards before writing either output', async () => {
  await workspace(async (dir) => {
    await invoke(dir, ['--size', 'small', '--max-turns', '1', '--json', 'shard.json']);
    const path = dir + '/shard.json';
    const shard = JSON.parse(await readFile(path, 'utf8'));
    delete shard.games[0].sieges;
    await writeFile(path, JSON.stringify(shard));
    await expect(
      invoke(dir, ['--merge', 'shard.json', '--json', 'merged.json', '--report', 'report.md']),
    ).rejects.toMatchObject({
      code: 1,
      stderr: expect.stringContaining('Shard game records lack WP-126 metrics; rerun the shards'),
    });
    await expect(readFile(dir + '/merged.json')).rejects.toMatchObject({ code: 'ENOENT' });
    await expect(readFile(dir + '/report.md')).rejects.toMatchObject({ code: 'ENOENT' });
  });
}, 30_000);
