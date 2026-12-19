import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { canonicalJson } from '#rules/api.ts';
import {
  goldenCases,
  goldenDiff,
  goldenDifference,
  goldenName,
  readGolden,
} from '#tools/golden.ts';

test('WP-161-AC3 TEST-320: divergence prints both sides of the two nearby summaries', () => {
  const name = goldenName(goldenCases[2]);
  const expected = readGolden(name);
  const actual = structuredClone(expected);
  actual.hashes[19] = 'different';
  actual.summaries[1]!.civs[0]!.units++;
  const lines = goldenDifference(name, expected, actual).split('\n');
  expect(lines[0]).toBe('ERROR golden 3-medium.json: first divergence at round 20');
  expect(lines).toHaveLength(9);
  for (const [index, round] of [10, 20].entries())
    for (let civ = 0; civ < 4; civ++)
      expect(lines[1 + index * 4 + civ]).toBe(
        `  round ${round} civ ${civ}: expected ${JSON.stringify(expected.summaries[index]!.civs[civ])}; actual ${JSON.stringify(actual.summaries[index]!.civs[civ])}`,
      );
});

test('WP-161-AC3 TEST-330: golden diff lists the hashes and summaries for all changed rounds', () => {
  const name = goldenName(goldenCases[2]);
  const expected = readGolden(name);
  const actual = structuredClone(expected);
  actual.hashes[19] = 'changed-at-20';
  actual.hashes[89] = 'changed-at-90';
  actual.summaries[8]!.civs[0]!.units++;
  expect(goldenDiff(name, expected, actual).split('\n')).toEqual([
    name + ':',
    `  round 20 hash: ${expected.hashes[19]} -> changed-at-20`,
    `  round 90 hash: ${expected.hashes[89]} -> changed-at-90`,
    `  round 90 civ 0 summary: ${canonicalJson(expected.summaries[8]!.civs[0])} -> ${canonicalJson(actual.summaries[8]!.civs[0])}`,
  ]);
  expect(goldenDiff(name, expected, expected)).toBe(name + ': unchanged');
});

test('WP-161-AC6 TEST-330: malformed updater arguments refuse the request without writing', () => {
  const snapshot = () =>
    [...goldenCases.map(goldenName), 'ruleset-snapshot.json'].map((file) =>
      readFileSync(new URL(`../golden/${file}`, import.meta.url), 'utf8'),
    );
  const before = snapshot();
  const result = spawnSync(process.execPath, ['tools/golden.ts', '--update', '--only', 'invalid'], {
    encoding: 'utf8',
  });
  expect(result.status).toBe(1);
  expect(result.stderr.trim()).toBe(
    'Usage: npm run golden:update [-- --only ruleset] | npm run golden:diff',
  );
  expect(snapshot()).toEqual(before);
});
