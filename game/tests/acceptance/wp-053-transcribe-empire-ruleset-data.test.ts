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

test('WP-053-AC5: explicit manifest ownership does not remove the protected-test approval gate', () => {
  const catalog = new URL('plan/repo/docs/workpackages/index.json', root);
  const { wps } = JSON.parse(readFileSync(catalog, 'utf8')) as {
    wps: Parameters<typeof validatePackage>[0][];
  };
  const pkg = wps.find(({ id }) => id === 'WP-053')!;
  const testPath =
    'tests/acceptance/wp-007-transcribe-the-vertical-slice-ruleset-and-strings.test.ts';
  const edits = ['data/rules/manifest.json', testPath].map((path) => ({
    path: 'game/' + path,
    addedFile: false,
    addedLines: [],
    lineCount: 1,
  }));
  expect(validatePackage(pkg, edits, [], [], true)).toEqual([]);
  expect(validatePackage(pkg, edits, [], [], false)).toEqual([
    `ERROR guard: ${testPath} requires test-change-approved`,
  ]);
  expect(
    validatePackage({ ...pkg, owns: ['data/rules/**'] }, edits.slice(0, 1), [], [], false),
  ).toEqual(['ERROR guard: data/rules/manifest.json is a contract hotspot']);
});
