import { readFileSync } from 'node:fs';
import { ESLint } from 'eslint';
import { expect, test } from 'vitest';
import { checkImports } from '#tools/check-imports.ts';
import { testTitles, validatePackage } from '#tools/guard.ts';

test('WP-002-AC1 WP-002-AC2 ARCH-090 ARCH-100 ARCH-110 ARCH-120 ARCH-T6: rules only import allowed modules and earlier systems', () => {
  expect(
    checkImports('src/rules/cities/yields.ts', "import { t } from '#client/ui/i18n/t.ts';"),
  ).toEqual(['ERROR src/rules/cities/yields.ts: rules may not import client/ui']);
  expect(
    checkImports(
      'src/rules/districts/adjacency.ts',
      "import { growth } from '#rules/cities/growth.ts';",
    ),
  ).toEqual([
    'ERROR src/rules/districts/adjacency.ts: rules/districts (90) may not import rules/cities (110)',
  ]);
  expect(
    checkImports(
      'src/rules/districts/adjacency.ts',
      "import type { City } from '#rules/cities/slice.ts';",
    ),
  ).toEqual([]);
  expect(checkImports('src/data/build.ts', "import { floor } from '../core/fixed.ts';")).toEqual([
    'ERROR src/data/build.ts: relative import leaves data: ../core/fixed.ts',
  ]);
});

test('WP-002-AC3 ARCH-110 ARCH-580 ARCH-T6: ESLint rejects nondeterministic math', async () => {
  const result = await new ESLint().lintText('export const root = Math.sqrt(2);', {
    filePath: 'src/ai/maps/danger.ts',
  });
  expect(result.flatMap((entry) => entry.messages.map((message) => message.ruleId))).toContain(
    'no-restricted-properties',
  );
});

test('WP-002-AC1 WP-002-AC3 WP-002-AC4 WP-002-AC5 WP-002-AC6 ARCH-200 TEST-250 TEST-260 TEST-270 TEST-910: guard rejects invalid changes with repeatable diagnostics', () => {
  const pkg = {
    id: 'WP-777',
    slug: 'example',
    type: 'rules',
    owns: ['src/rules/map/**', 'tests/acceptance/**'],
  };
  const changes = [
    { path: 'game/src/rules/cities/city.ts', addedFile: true, addedLines: [], lineCount: 10 },
    { path: 'game/src/rules/map/slice.ts', addedFile: false, addedLines: [], lineCount: 10 },
    {
      path: 'game/tests/acceptance/example.test.ts',
      addedFile: false,
      addedLines: [],
      lineCount: 3,
    },
  ];
  const criteria = ['WP-777-AC1', 'WP-777-AC2'];
  const titles = testTitles(
    'tests/acceptance/example.test.ts',
    "test('WP-777-AC1 MAP-010 MAP-T1: example', () => {});",
  );
  const expected = [
    'ERROR guard: src/rules/cities/city.ts is not owned by WP-777',
    'ERROR guard: src/rules/map/slice.ts is a contract hotspot',
    'ERROR guard: tests/acceptance/example.test.ts requires test-change-approved',
    'ERROR guard: no test title for WP-777-AC2',
  ];
  expect(validatePackage(pkg, changes, criteria, titles, false)).toEqual(expected);
  expect(validatePackage(pkg, changes, criteria, titles, false)).toEqual(expected);
  expect(validatePackage(pkg, changes.slice(2), criteria.slice(0, 1), titles, true)).toEqual([]);
});

test('WP-002-AC4 ARCH-200: WP-042 owns its checkout-root workflow only', () => {
  const catalog = new URL('../../../plan/repo/docs/workpackages/index.json', import.meta.url);
  const { wps } = JSON.parse(readFileSync(catalog, 'utf8')) as {
    wps: Parameters<typeof validatePackage>[0][];
  };
  const pkg = wps.find(({ id }) => id === 'WP-042')!;
  const change = { addedFile: false, addedLines: [], lineCount: 1 };
  expect(
    validatePackage(pkg, [{ ...change, path: '.github/workflows/ci.yml' }], [], [], false),
  ).toEqual([]);
  expect(
    validatePackage(pkg, [{ ...change, path: '.github/workflows/nightly.yml' }], [], [], false),
  ).toEqual(['ERROR guard: .github/workflows/nightly.yml is not owned by WP-042']);
});

test('WP-002-AC4 ARCH-200: CI scopes the single-package guard to work-package pull requests', () => {
  const workflow = readFileSync(
    new URL('../../../.github/workflows/ci.yml', import.meta.url),
    'utf8',
  );
  expect(workflow.match(/^  guard:\n    if: (.+)$/m)?.[1]).toBe(
    "github.event_name == 'pull_request' && startsWith(github.head_ref, 'wp/WP-')",
  );
});
