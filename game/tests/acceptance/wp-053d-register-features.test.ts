import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { tileYield } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const source = new URL('../../data/rules/', import.meta.url);

test('WP-053d-AC1 ARCH-170 ARCH-730: feature data is registered once and frozen with the manifest', () => {
  const manifest = JSON.parse(readFileSync(new URL('manifest.json', source), 'utf8')) as {
    files: string[];
  };
  expect(manifest.files.filter((path) => path === 'features.json')).toEqual(['features.json']);
  for (const file of ['features.json', 'manifest.json'])
    expect(readFileSync(new URL('../fixtures/ruleset/' + file, import.meta.url))).toEqual(
      readFileSync(new URL(file, source)),
    );
});

test('WP-053d-AC2 TILE-020 TILE-210 TILE-300 TILE-700 TILE-720: the feature roster loads in order with fixed-point values', () => {
  const { order, records } = loadRuleset();
  const rows = [
    ['woods', 0, 10, 0, 4, 3, 'production'],
    ['rainforest', 10, 0, 0, 4, 3, 'half'],
    ['marsh', 10, 0, 0, 4, -2, 'food'],
    ['floodplains', 30, 0, 0, 0, -2, null],
    ['oasis', 30, 0, 10, 0, 0, null],
    ['ice', 0, 0, 0, null, 0, null],
  ] as const;
  const strings = JSON.parse(
    readFileSync(new URL('../../data/i18n/en/features.json', import.meta.url), 'utf8'),
  ) as Record<string, string>;
  expect(order.feat).toEqual(rows.map(([name]) => 'feat.' + name));
  for (const [name, food, production, gold, moveCost, defence, removal] of rows) {
    expect(records['feat.' + name]).toMatchObject({
      yields: { food, production, gold },
      moveCost,
      defence,
      removal,
      removeAbility: removal ? 'abl.remove_' + name : null,
    });
    expect(strings['FEAT_' + name.toUpperCase() + '_NAME']).toBeTruthy();
    expect(strings['FEAT_' + name.toUpperCase() + '_DESC']).toBeTruthy();
  }
  expect(records['feat.rainforest']?.latBelowPermille).toBe(350);
  expect(records['feat.floodplains']?.needsRiver).toBe(true);
  expect(records['feat.oasis']).toMatchObject({
    forbidsRiver: true,
    forbidsWaterOrOasisNeighbour: true,
  });
});

test('WP-053d-AC3 TILE-040 TILE-050 TILE-210: shipped Woods contributes production and Ice permits no tile yield', () => {
  const { state, ctx, tiles } = makeState(['gWgI'], {
    tiles: {
      W: { feature: 'feat.woods' },
      I: { terrain: 'ter.ocean', feature: 'feat.ice' },
    },
  });
  expect(tileYield(state, ctx, tiles.W!, 0)).toMatchObject({
    food: { total: 20 },
    production: { total: 10 },
  });
  expect(Object.values(tileYield(state, ctx, tiles.I!, 0)).map(({ total }) => total)).toEqual([
    0, 0, 0, 0, 0, 0,
  ]);
});
