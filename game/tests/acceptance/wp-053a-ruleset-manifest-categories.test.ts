import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { validatePackage } from '#tools/guard.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const path = 'data/rules/manifest.json';
const edits = [{ path: 'game/' + path, addedFile: false, addedLines: [], lineCount: 1 }];
const catalog = new URL('../../../plan/repo/docs/workpackages/index.json', import.meta.url);
const { wps } = JSON.parse(readFileSync(catalog, 'utf8')) as {
  wps: (Parameters<typeof validatePackage>[0] & { deps: string[] })[];
};

test('WP-053a-AC1 ARCH-170: exact ownership never exempts a content package from the manifest hotspot', () => {
  const content = wps.find(({ id }) => id === 'WP-053')!;
  expect(content.owns).not.toContain(path);
  expect(content.deps).toContain('WP-053a');
  for (const pattern of [path, 'data/rules/**']) {
    expect(validatePackage({ ...content, owns: [pattern] }, edits, [], [], true)).toEqual([
      'ERROR guard: data/rules/manifest.json is a contract hotspot',
    ]);
  }
});

test('WP-053a-AC2 ARCH-170: the serial contract package can edit its manifest but ownership is still required', () => {
  const contract = wps.find(({ id }) => id === 'WP-053a')!;
  expect(validatePackage(contract, edits, [], [], false)).toEqual([]);
  expect(validatePackage({ ...contract, owns: [] }, edits, [], [], false)).toEqual([
    'ERROR guard: data/rules/manifest.json is not owned by WP-053a',
  ]);
});

test('WP-053a-AC3 ARCH-730: the manifest appends its owned and loadable tile constants once', () => {
  const contract = wps.find(({ id }) => id === 'WP-053a')!;
  expect(contract.owns).toContain('data/rules/constants/tile.json');
  const { files } = JSON.parse(readFileSync(new URL('../../' + path, import.meta.url), 'utf8')) as {
    files: string[];
  };
  expect(files.filter((file) => file === 'constants/tile.json')).toEqual(['constants/tile.json']);
  const tileConstants = files.indexOf('constants/tile.json');
  expect(loadRuleset().constants.TILE).toMatchObject({
    ROAD_COST_TIER1: 4,
    ROAD_COST_TIER2: 4,
    ROAD_COST_TIER3: 2,
    ROAD_COST_TIER4: 1,
  });
  expect(files.slice(0, tileConstants)).toEqual([
    'terrains.json',
    'features.json',
    'maps.json',
    'unit-classes.json',
    'units.json',
    'eras.json',
    'techs.json',
    'districts.json',
    'buildings.json',
    'projects.json',
    'improvements.json',
    'resources.json',
    'great-people.json',
    'promotions.json',
    'village-rewards.json',
    'policies.json',
    'religions.json',
    'city-states.json',
  ]);
});
