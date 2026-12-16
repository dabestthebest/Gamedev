import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import schema from '#data-schema/ai-profiles.schema.json' with { type: 'json' };
import { buildRuleset } from '#data/ruleset.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-124m-AC1 WP-124m-AC3 VIC-200: authored and frozen profiles carry all four difficulty rows', () => {
  const authored = loadRuleset();
  const frozen = testRuleset();
  expect(Object.keys(frozen.aiProfiles!.difficulties)).toEqual([
    'diff.chieftain',
    'diff.prince',
    'diff.king',
    'diff.emperor',
  ]);
  expect(authored.aiProfiles!.difficulties).toMatchObject({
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
  const profiles = JSON.parse(
    readFileSync(new URL('../../data/rules/ai-profiles.json', import.meta.url), 'utf8'),
  );
  const prince = profiles.difficulties['diff.prince'];
  const build = () =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: ['ai-profiles.json'] },
        'ai-profiles.json': profiles,
      },
      { 'ai-profiles.schema.json': schema },
    );
  delete prince[field];
  expect(build).toThrow(new RegExp(`required property '${field}'`));
  for (const value of [invalid, 1.5]) {
    prince[field] = value;
    expect(build).toThrow(new RegExp(`/${field}`));
  }
});
