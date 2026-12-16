import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { testRuleset } from '#tests/support/ruleset.ts';
import { rulesetSnapshot, rulesetSnapshotFile } from '#tools/golden.ts';
import { loadRuleset, readJson } from '#tools/validate-data.ts';

test('WP-172-AC1 TEST-140: shipped ruleset matches the approved balance snapshot', () => {
  expect(rulesetSnapshot()).toEqual(JSON.parse(readFileSync(rulesetSnapshotFile, 'utf8')));
});

test('WP-172-AC2 TEST-140: file hashes ignore object key order and track fractional values', () => {
  const raw = {
    'manifest.json': { version: '0.1.0' },
    'constants/example.json': { FRACTION: { kind: 'amount', value: 1.5 } },
  };
  const snapshot = rulesetSnapshot(raw);
  expect(snapshot.constants).toEqual({ EXAMPLE: { FRACTION: 1.5 } });
  expect(
    rulesetSnapshot({
      ...raw,
      'constants/example.json': { FRACTION: { value: 1.5, kind: 'amount' } },
    }),
  ).toEqual(snapshot);
  expect(
    rulesetSnapshot({
      ...raw,
      'constants/example.json': { FRACTION: { kind: 'amount', value: 1.6 } },
    }).files['constants/example.json'],
  ).not.toBe(snapshot.files['constants/example.json']);
});

test('WP-172-AC3 TEST-100 TEST-130 TEST-140: shipped tuning leaves the calibration ruleset pinned', () => {
  const frozen = testRuleset();
  const calibration = JSON.parse(
    readFileSync(new URL('../fixtures/states/art-calibration.json', import.meta.url), 'utf8'),
  );
  const edited = loadRuleset((raw) => {
    const trade = raw['constants/trade.json'] as Record<string, { value: number }>;
    trade.TRADER_COST_STEP!.value += 0.5;
    expect(rulesetSnapshot(raw)).not.toEqual(rulesetSnapshot());
  });
  expect(edited.hash).not.toBe(loadRuleset().hash);
  expect(calibration.meta.rulesetHash).toBe(frozen.hash);
});

test('WP-172-AC2 TEST-140 CS-620: reordering the shipped quest records makes the snapshot stale', () => {
  const approved = JSON.parse(readFileSync(rulesetSnapshotFile, 'utf8'));
  const raw = readJson(new URL('../../data/rules/', import.meta.url));
  const cityStates = raw['city-states.json'] as { quests: Record<string, unknown> };
  cityStates.quests = Object.fromEntries(Object.entries(cityStates.quests).reverse());
  expect(rulesetSnapshot(raw).files['city-states.json']).not.toBe(
    approved.files['city-states.json'],
  );
});
