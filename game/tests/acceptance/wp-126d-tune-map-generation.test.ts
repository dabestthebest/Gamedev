import { expect, test } from 'vitest';
import { configurations, sampleMap } from '#tools/mapcheck.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-126d-AC1 WP-126d-AC2 MAP-880 MAP-890 MAP-900: Small Continents three-major starts pass at full separation', () => {
  const config = configurations.find(
    ({ size, type, civs }) => size === 'small' && type === 'continents' && civs === 3,
  )!;
  const { log, terrain } = sampleMap(loadRuleset(), config, 1);
  expect(log).toMatchObject({ fallback: false, failedChecks: [], relaxedStartDistance: null });
  expect(log.placementAttempts).toBeLessThanOrEqual(20);
  expect(terrain[5]).toBeGreaterThanOrEqual(165);
  expect(terrain[5]).toBeLessThanOrEqual(195);
});

test('WP-126d-AC3 MAP-670 MAP-680 MAP-690 MAP-900: two-major layouts prefer a complete set of fair wonders', () => {
  const config = configurations.find(
    ({ size, type, civs }) => size === 'small' && type === 'continents' && civs === 2,
  )!;
  const { log, unfair } = sampleMap(loadRuleset(), config, 5);
  expect(log).toMatchObject({ fallback: false, failedChecks: [], nwSpacingRelaxed: 0 });
  expect(unfair).toBe(0);
});
