import { expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import playwright from '../../playwright.config.ts';
import vitest from '../../vitest.config.ts';
import { gateIssueUpdates } from '#tools/sim/gate-issues.ts';
import { gateRow } from '#tools/sim/gates.ts';

test('WP-162-AC3 TEST-900 TEST-920: schedule on main and keep runner retry policies separate', () => {
  const workflow = (name: string) =>
    readFileSync(new URL(`../../../.github/workflows/${name}.yml`, import.meta.url), 'utf8');
  expect(workflow('ci')).toMatch(/^  pull_request:/m);
  for (const [name, cron] of [
    ['nightly', '0 3 * * *'],
    ['weekly', '0 5 * * 0'],
  ]) {
    expect(workflow(name!)).toContain(`cron: '${cron}'`);
    expect(workflow(name!)).toContain("if: github.ref == 'refs/heads/main'");
  }
  expect(playwright.retries).toBe(1);
  for (const project of vitest.test?.projects ?? []) {
    expect(project).toMatchObject({ test: { retry: 0 } });
  }
});

test('WP-162-AC3 TEST-900: nightly reruns replace artifacts without changing their lookup names', () => {
  const source = readFileSync(
    new URL('../../../.github/workflows/nightly.yml', import.meta.url),
    'utf8',
  );
  expect(source).toMatch(
    /name: sim-nightly-green\n\s+path: game\/artifacts\/sim-results\.json\n\s+overwrite: true/,
  );
  expect(source.match(/overwrite: true/g)).toHaveLength(3);
});

test('WP-162-AC3 TEST-900: Playwright failures retain test results and traces', () => {
  const source = readFileSync(
    new URL('../../../.github/workflows/determinism.yml', import.meta.url),
    'utf8',
  );
  expect(source).toMatch(
    /npm run e2e\n\s+- uses: actions\/upload-artifact@v4\n\s+if: failure\(\)\n\s+with:\n\s+name: playwright-failures-.*\n\s+path: game\/test-results\//,
  );
  expect(playwright.use?.trace).toBe('retain-on-failure');
});

test('WP-162-AC3 TEST-540: update the existing issue and close after two consecutive passes', () => {
  const run = (value: number, id: number, body?: string) =>
    gateIssueUpdates(
      [gateRow('N02', 'Victory turn', value, [160, 185])],
      body ? [{ number: 5, body, user: { login: 'github-actions[bot]' } }] : [],
      'nightly',
      id,
      'https://example.com/run',
    )[0]!;
  const opened = run(158, 1);
  expect(opened.title).toBe('nightly: N02 FAIL (158; fail band 160-185)');
  expect(opened.body).toContain('https://example.com/run');
  const updated = run(157, 2, opened.body);
  expect(updated).toMatchObject({ number: 5, close: false });
  const pass = run(170, 3, updated.body);
  expect(pass.close).toBe(false);
  expect(run(170, 4, pass.body)).toMatchObject({ number: 5, close: true });
  expect(run(170, 5, run(158, 4, pass.body).body).close).toBe(false);
  expect(run(170, 6, pass.body).close).toBe(false);
});

test('WP-162-AC3 TEST-540: ignore issue tracking markers from non-workflow authors', () => {
  const updates = gateIssueUpdates(
    [gateRow('N02', 'Victory turn', 158, [160, 185])],
    [
      {
        number: 123,
        user: { login: 'not-the-workflow' },
        body: '<!-- sim-gate:nightly:N02 -->\n<!-- run:99 -->\n<!-- green:1 -->',
      },
    ],
    'nightly',
    2,
    'https://example.com/run',
  );
  expect(updates).toEqual([expect.objectContaining({ number: undefined, close: false })]);
});
