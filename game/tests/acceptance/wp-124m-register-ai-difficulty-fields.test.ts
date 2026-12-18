import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-124m-AC1 WP-124m-AC3 VIC-200: authored and frozen profiles carry all four difficulty rows', () => {
  const authored = loadRuleset();
  const frozen = testRuleset();
  expect(Object.keys(frozen.difficulties)).toEqual([
    'diff.chieftain',
    'diff.prince',
    'diff.king',
    'diff.emperor',
  ]);
  expect(authored.difficulties).toMatchObject({
    'diff.chieftain': { victoryDenialMax: 1, aiEnvoyKeep: 0 },
    'diff.prince': { victoryDenialMax: 1, aiEnvoyKeep: 0 },
    'diff.king': { victoryDenialMax: 3, aiEnvoyKeep: 1 },
    'diff.emperor': { victoryDenialMax: 3, aiEnvoyKeep: 1 },
  });
});

test.each([
  ['victoryDenialMax', 0],
  ['aiEnvoyKeep', -1],
] as const)('WP-124m-AC2 VIC-200: %s must be explicitly authored and valid', (field, invalid) => {
  const build = (edit: (row: Record<string, unknown>) => void) =>
    loadRuleset((raw) => edit((raw['difficulties.json'] as Record<string, unknown>[])[1]!));
  expect(() => build((row) => delete row[field])).toThrow(
    new RegExp(`required property '${field}'`),
  );
  for (const value of [invalid, 1.5]) {
    expect(() => build((row) => (row[field] = value))).toThrow(new RegExp(`/${field}`));
  }
});
