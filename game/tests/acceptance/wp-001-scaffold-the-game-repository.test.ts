import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import vite from '../../vite.config.ts';
import vitest from '../../vitest.config.ts';
import playwright from '../../playwright.config.ts';

function readJson(path: string) {
  return JSON.parse(readFileSync(new URL(path, import.meta.url), 'utf8'));
}

test('WP-001-AC1 WP-001-AC2 ARCH-010 ARCH-020 ARCH-030 ARCH-040: static build and strict pinned toolchain', () => {
  const manifest = readJson('../../package.json');
  const lock = readJson('../../package-lock.json');
  expect(vite.base).toBe('./');
  expect(manifest.engines.node).toBe('>=24');
  expect(Object.values({ ...manifest.dependencies, ...manifest.devDependencies })).toEqual(
    expect.arrayContaining([expect.stringMatching(/^\d+\.\d+\.\d+$/)]),
  );
  for (const pin of Object.values({ ...manifest.dependencies, ...manifest.devDependencies })) {
    expect(pin).toMatch(/^\d+\.\d+\.\d+$/);
  }
  expect(lock.packages[''].dependencies).toEqual(manifest.dependencies);
  expect(lock.packages[''].devDependencies).toEqual(manifest.devDependencies);
  expect(readJson('../../tsconfig.base.json').compilerOptions).toMatchObject({
    strict: true,
    noUncheckedIndexedAccess: true,
    exactOptionalPropertyTypes: true,
    erasableSyntaxOnly: true,
  });
  expect(readJson('../../tsconfig.pure.json').compilerOptions).toEqual({
    lib: ['ES2023'],
    types: [],
  });
  expect(manifest.imports['#core/*']).toBe('./src/core/*');
});

test('WP-001-AC3 ARCH-050 ARCH-060 ARCH-070 ARCH-160: game-local formatting and commands', () => {
  expect(readJson('../../.prettierrc.json')).toEqual({
    printWidth: 100,
    singleQuote: true,
    trailingComma: 'all',
  });
  expect(readJson('../../package.json').scripts).toMatchObject({
    dev: 'vite',
    build: 'vite build',
    'test:unit': 'vitest run --project unit',
    'test:acceptance': 'vitest run --project acceptance',
  });
});

test('WP-001-AC4 WP-001-AC5 WP-001-AC6 ARCH-170 ARCH-930 ARCH-990 TEST-010 TEST-020 TEST-030: suite routes and deterministic runner settings', () => {
  const projects = vitest.test?.projects;
  expect(projects).toEqual(
    Object.entries({
      unit: 5000,
      property: 60000,
      acceptance: 5000,
      determinism: 120000,
      golden: 120000,
    }).map(([name, testTimeout]) => ({
      test: {
        name,
        environment: 'node',
        include: [`tests/${name}/**/*.test.ts`],
        testTimeout,
        retry: 0,
      },
    })),
  );
  expect(playwright.testDir).toBe('tests/e2e');
});
