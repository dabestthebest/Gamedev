import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { buildRuleset } from '#data/ruleset.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-053e-AC1 ARCH-170 ARCH-730 GP-010: the manifest ships all seven classes in order', () => {
  for (const file of ['manifest.json', 'great-people.json']) {
    expect(readFileSync(new URL('../fixtures/ruleset/' + file, import.meta.url))).toEqual(
      readFileSync(new URL('../../data/rules/' + file, import.meta.url)),
    );
  }
  const { order, records } = loadRuleset();
  expect(order.gp).toEqual([
    'gp.great_scientist',
    'gp.great_engineer',
    'gp.great_merchant',
    'gp.great_general',
    'gp.great_admiral',
    'gp.great_prophet',
    'gp.great_artist',
  ]);
  expect(records['gp.great_admiral']).toEqual({
    id: 'gp.great_admiral',
    unitType: 'unit.great_admiral',
    district: 'dist.harbor',
    aura: 'naval',
    order: 4,
  });
});

test('WP-053e-AC2 ARCH-730: the manifest registers the class file exactly once', () => {
  const { files } = JSON.parse(
    readFileSync(new URL('../../data/rules/manifest.json', import.meta.url), 'utf8'),
  ) as { files: string[] };
  expect(files.filter((file) => file === 'great-people.json')).toEqual(['great-people.json']);
});

test('WP-053e-AC3 ARCH-730: the registry rejects incomplete person rows', () => {
  const file = 'great-people.schema.json';
  const schema = JSON.parse(
    readFileSync(new URL('../../data/schema/' + file, import.meta.url), 'utf8'),
  );
  expect(() =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: ['great-people.json'] },
        'great-people.json': [{ id: 'person.hannibal_barca' }],
      },
      { [file]: schema },
    ),
  ).toThrow(/great-people.json .*pattern/);
});
