import { expect, test } from 'vitest';
import { configurations, main, sampleMap, summarizeMaps } from '#tools/mapcheck.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-126b-AC1 TEST-750 MAP-900 scenario 17: all 16 configurations occur once', () => {
  expect(
    configurations.map(({ size, type, civs, split }) =>
      [size, type, split ? '2+2' : civs].join('/'),
    ),
  ).toEqual([
    'small/continents/2',
    'small/continents/3',
    'small/pangaea/2',
    'small/pangaea/3',
    'medium/continents/2',
    'medium/continents/3',
    'medium/continents/4',
    'medium/continents/2+2',
    'medium/pangaea/2',
    'medium/pangaea/3',
    'medium/pangaea/4',
    'large/continents/3',
    'large/continents/4',
    'large/continents/2+2',
    'large/pangaea/3',
    'large/pangaea/4',
  ]);
});

test('WP-126b-AC2 TEST-750 MAP-900 scenario 34: retain samples above the spacing cap', () => {
  const rules = loadRuleset();
  const config = configurations[0]!;
  const map = sampleMap(rules, config, 0);
  expect({ ...sampleMap(rules, config, 0), ms: 0 }).toEqual({ ...map, ms: 0 });
  expect(map.seed).toBe('mapcheck-0');
  const maps = Array.from({ length: 100 }, (_, i) => ({
    ...map,
    ms: 1,
    seed: `mapcheck-${i}`,
    log: { ...map.log, nwSpacingRelaxed: Number(i === 9) },
  }));
  const spacing = () =>
    summarizeMaps(rules, config, maps).failures.find(
      ({ check }) => check === 'relaxed wonder spacing',
    );
  expect(spacing()).toBeUndefined();
  maps[21]!.log.nwSpacingRelaxed = 1;
  expect(spacing()).toEqual({
    check: 'relaxed wonder spacing',
    seeds: ['mapcheck-9', 'mapcheck-21'],
  });
});

test('WP-126b-AC3 TEST-750: a nonpositive seed count is rejected before generation', () => {
  expect(() => main(['--seeds', '0'])).toThrow('--seeds must be a positive integer');
});
