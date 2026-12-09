import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const file = 'village-rewards.json';
const read = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
const rows = JSON.parse(read('../../data/rules/' + file));
const schema = JSON.parse(read('../../data/schema/village-rewards.schema.json'));
const manifest = JSON.parse(read('../../data/rules/manifest.json')) as { files: string[] };

test('WP-053g-AC1 ARCH-170 ARCH-770: canonical rewards are loaded in file order and frozen', () => {
  expect(manifest.files.filter((entry) => entry === file)).toEqual([file]);
  for (const entry of [file, 'manifest.json'])
    expect(read('../fixtures/ruleset/' + entry)).toBe(read('../../data/rules/' + entry));
  const rules = loadRuleset();
  expect(rules.order.reward).toEqual([
    'reward.gold',
    'reward.faith',
    'reward.culture',
    'reward.eureka',
    'reward.map',
    'reward.population',
    'reward.builder',
    'reward.trader',
    'reward.scout',
    'reward.experience',
  ]);
  expect(rules.records['reward.trader']).toEqual({
    id: 'reward.trader',
    weight: 5,
    kind: 'unit',
    unitType: 'unit.trader',
    placement: 'nearestCity',
    conditions: [{ kind: 'ownsCity' }, { kind: 'knowsTech', tech: 'tech.the_wheel' }],
  });
});

test('WP-053g-AC3 ARCH-730: a unit reward requires a unit type and placement', () => {
  expect(() =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: [file] },
        [file]: [{ ...rows[0], kind: 'unit' }],
      },
      { 'village-rewards.schema.json': schema },
    ),
  ).toThrow(/village-rewards.json .*placement|village-rewards.json .*unitType/);
});

test('WP-053g-AC2 ARCH-730: missing unit and nested tech references are rejected', () => {
  const trader = rows.find(({ id }: { id: string }) => id === 'reward.trader');
  expect(() =>
    buildRuleset(
      { 'manifest.json': { version: '0.1.0', files: [file] }, [file]: [trader] },
      { 'village-rewards.schema.json': schema },
    ),
  ).toThrow(/unknown reference (unit\.trader|tech\.the_wheel)/);
  expect(() =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: [file] },
        [file]: [
          {
            ...rows[0],
            conditions: [{ kind: 'knowsTech', tech: 'tech.missing' }],
          },
        ],
      },
      { 'village-rewards.schema.json': schema },
    ),
  ).toThrow(/unknown reference tech\.missing/);
});
