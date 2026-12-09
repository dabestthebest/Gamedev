import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { validatePackage } from '#tools/guard.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const root = new URL('../../../', import.meta.url);
const book = new URL('plan/repo/docs/design/', root);

test('WP-053-AC1 WP-053-AC2 WP-053-AC3 WP-053-AC4 TECH-010 TECH-020 TECH-030 TECH-050: the complete tree matches the published table and Rocketry requires it', () => {
  const table = readFileSync(new URL('technology.md', book), 'utf8')
    .split('### 3.2 The 40 technologies')[1]!
    .split('### 3.3')[0]!;
  const inline = (cell: string) =>
    Array.from(cell.matchAll(/`([a-z]+\.[a-z0-9_]+)`/g), (match) => match[1]);
  const rules = loadRuleset();
  const ids: string[] = [];
  for (const line of table.split('\n').filter((line) => line.startsWith('| `tech.'))) {
    const [idCell, , era, col, row, prerequisites, cost, unlocks] = line
      .split('|')
      .slice(1)
      .map((cell) => cell.trim());
    const id = inline(idCell!)[0]!;
    expect(rules.records[id]).toEqual({
      id,
      era: 'era.' + era!.toLowerCase(),
      col: Number(col),
      row: Number(row),
      prerequisites: inline(prerequisites!),
      cost: 10 * Number(cost),
      unlocks: inline(unlocks!),
    });
    for (const prerequisite of inline(prerequisites!)) expect(ids).toContain(prerequisite);
    ids.push(id);
  }
  expect(ids).toHaveLength(40);
  expect(rules.order.tech).toEqual(ids);
  const seen = new Set<string>();
  const visit = (id: string) => {
    if (seen.has(id)) return;
    seen.add(id);
    for (const prerequisite of rules.records[id]!.prerequisites as string[]) visit(prerequisite);
  };
  visit('tech.rocketry');
  expect(seen).toEqual(new Set(ids));
});

test('WP-053-AC4 WP-053-AC5 WP-053-AC6: shipped empire records resolve costs, prerequisites and English text', () => {
  const rules = loadRuleset();
  expect(rules.records['bld.medieval_walls']).toMatchObject({
    cost: 1600,
    requires: 'bld.ancient_walls',
    tech: 'tech.castles',
    era: 'era.medieval',
  });
  expect(rules.records['dist.entertainment_complex']).toMatchObject({
    baseCost: 750,
    tech: 'tech.horseback_riding',
  });
  expect(rules.records['bld.arena']).toMatchObject({
    district: 'dist.entertainment_complex',
    cost: 1200,
  });
  expect(rules.constants.TILE).toMatchObject({
    ROAD_COST_TIER1: 4,
    ROAD_COST_TIER2: 4,
    ROAD_COST_TIER3: 2,
    ROAD_COST_TIER4: 1,
  });
  const strings = JSON.parse(
    readFileSync(new URL('game/data/i18n/en/empire.json', root), 'utf8'),
  ) as Record<string, string>;
  for (const [key, value] of Object.entries(strings)) {
    expect(value.trim()).not.toBe('');
    expect(
      rules.records[
        key
          .replace(/_(NAME|DESC)$/, '')
          .toLowerCase()
          .replace('_', '.')
      ],
    ).toBeDefined();
  }
});

test('WP-053-AC4 WP-053-AC5 ARCH-740 TILE-510 DIST-480 DIST-550: loads canonical improvements and entertainment upgrades', () => {
  const { records } = loadRuleset();
  expect(records['imp.farm']).toMatchObject({
    tech: null,
    yields: { food: 10 },
    housing: 5,
    withoutResource: {
      tiles: [
        { terrain: 'ter.grassland', relief: 'flat' },
        { terrain: 'ter.plains', relief: 'flat' },
      ],
      features: ['feat.floodplains'],
    },
  });
  expect(records['imp.mine']).toMatchObject({
    tech: 'tech.mining',
    yields: { production: 10 },
    housing: 0,
  });
  expect(records['imp.offshore_platform']).toMatchObject({
    domain: 'water',
    resources: ['res.oil'],
  });
  expect(records['bld.sewer']).toMatchObject({ requiresDistrict: 'dist.aqueduct', cost: 1600 });
  expect(records['bld.zoo']).toMatchObject({
    requires: 'bld.arena',
    aoe: { range: 6, effects: [{ kind: 'amenity.flat', params: { amount: 1 } }] },
  });
  expect(records['bld.stadium']).toMatchObject({
    requires: 'bld.zoo',
    aoe: { range: 6, effects: [{ kind: 'amenity.flat', params: { amount: 2 } }] },
  });
});

test('WP-053-AC5: roster assertion edits require protected-test approval', () => {
  const catalog = new URL('plan/repo/docs/workpackages/index.json', root);
  const { wps } = JSON.parse(readFileSync(catalog, 'utf8')) as {
    wps: Parameters<typeof validatePackage>[0][];
  };
  const pkg = wps.find(({ id }) => id === 'WP-053')!;
  const testPath =
    'tests/acceptance/wp-007-transcribe-the-vertical-slice-ruleset-and-strings.test.ts';
  const edits = [
    {
      path: 'game/' + testPath,
      addedFile: false,
      addedLines: [],
      lineCount: 1,
    },
  ];
  expect(validatePackage(pkg, edits, [], [], true)).toEqual([]);
  expect(validatePackage(pkg, edits, [], [], false)).toEqual([
    `ERROR guard: ${testPath} requires test-change-approved`,
  ]);
});
