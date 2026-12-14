import { expect, test } from 'vitest';
import { configurations, sampleMap, summarizeMaps } from '#tools/mapcheck.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-126e-AC1 MAP-600 MAP-900: positive bias share uses appearances, not all maps', () => {
  const rules = loadRuleset();
  const config = configurations[0]!;
  const sample = sampleMap(rules, config, 0);
  const samples = [
    { ...sample, biases: [{ civType: 'civ.england' as const, score: 24 }] },
    { ...sample, biases: [{ civType: 'civ.england' as const, score: 0 }] },
    { ...sample, biases: [] },
  ];
  const summary = summarizeMaps(rules, config, samples);
  expect(summary.startBias).toEqual({ 'civ.england': { maps: 2, positive: 1, pct: 50 } });
  expect(summary.failures).toEqual(
    summarizeMaps(
      rules,
      config,
      samples.map((map) => ({ ...map, biases: [] })),
    ).failures,
  );
});

test('WP-126e-AC2 MAP-600: sampled assignment scores are keyed by the original seats', () => {
  const rules = loadRuleset();
  const config = configurations[0]!;
  const { log, biases, ...sample } = sampleMap(rules, config, 0);
  expect(log.biasScores).toHaveLength(config.civs);
  expect(biases.map(({ score }) => score)).toEqual(
    log.biasScores!.filter((score) => score !== null),
  );
  expect({ ...sampleMap(rules, config, 0), ms: 0 }).toEqual({ ...sample, log, biases, ms: 0 });
});

test('WP-126e-AC3 MAP-900: omit the bias rows when no biased civilization appears', () => {
  const rules = loadRuleset();
  const config = configurations[0]!;
  expect(
    summarizeMaps(rules, config, [{ ...sampleMap(rules, config, 0), biases: [] }]).startBias,
  ).toEqual({});
});
