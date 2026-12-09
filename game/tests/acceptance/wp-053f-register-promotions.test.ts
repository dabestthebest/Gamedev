import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import schema from '#data-schema/promotions.schema.json';
import unitClasses from '#data-schema/unit-classes.schema.json';
import { buildRuleset } from '#data/ruleset.ts';

test('WP-053f-AC1 ARCH-170 ARCH-730: registers promotions once and freezes the registered sources', () => {
  const manifest = JSON.parse(
    readFileSync(new URL('../../data/rules/manifest.json', import.meta.url), 'utf8'),
  ) as { files: string[] };
  expect(manifest.files.filter((file) => file === 'promotions.json')).toEqual(['promotions.json']);
  for (const file of ['manifest.json', 'promotions.json']) {
    expect(readFileSync(new URL('../fixtures/ruleset/' + file, import.meta.url))).toEqual(
      readFileSync(new URL('../../data/rules/' + file, import.meta.url)),
    );
  }
});

test('WP-053f-AC2 ARCH-730: validates promotion classes and prerequisites as references', () => {
  const row = { id: 'promo.test', class: 'uclass.naval_melee', requires: [], effects: [] };
  const load = (promotion: Omit<typeof row, 'requires'> & { requires: string[] }) =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: ['promotions.json', 'unit-classes.json'] },
        'unit-classes.json': [{ id: 'uclass.naval_melee', military: true }],
        'promotions.json': [promotion],
      },
      { 'promotions.schema.json': schema, 'unit-classes.schema.json': unitClasses },
    );
  expect(load(row).records[row.id]).toEqual(row);
  expect(() => load({ ...row, class: 'uclass.missing' })).toThrow(
    /unknown reference uclass.missing/,
  );
  expect(() => load({ ...row, requires: ['promo.missing'] })).toThrow(
    /unknown reference promo.missing/,
  );
});

test('WP-053f-AC3 ARCH-730: rejects IDs outside the promotion category', () => {
  expect(() =>
    buildRuleset(
      {
        'manifest.json': { version: '0.1.0', files: ['promotions.json'] },
        'promotions.json': [
          { id: 'unit.galley', class: 'uclass.naval_melee', requires: [], effects: [] },
        ],
      },
      { 'promotions.schema.json': schema },
    ),
  ).toThrow(/promotions.json .*pattern/);
});
