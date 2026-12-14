import { expect, test } from 'vitest';
import { mkdir, readFile } from 'node:fs/promises';
import { invoke, workspace } from './wp-126-review-cli.ts';

test('WP-126-AC6 TEST-430 TEST-450: a failed run reports its original override arguments', async () => {
  await workspace(async (dir) => {
    await mkdir(dir + '/artifacts/sim-save-0-1.json.gz', { recursive: true });
    await expect(
      invoke(dir, [
        '--size',
        'small',
        '--max-turns',
        '1',
        '--save-every',
        '1',
        '--set=TEST.IDLE_SETTLER_TURNS=11',
        '--report',
        'report.md',
      ]),
    ).rejects.toMatchObject({ code: 1, stderr: expect.stringContaining('EEXIST') });
    const markdown = await readFile(dir + '/report.md', 'utf8');
    expect(markdown).toContain(
      'npm run sim -- --only 0 --seed 1 --size small --max-turns 1 --save-every 1 --set=TEST.IDLE_SETTLER_TURNS=11',
    );
    expect(markdown).not.toContain('sim-repro-patch.json');
  });
}, 30_000);
