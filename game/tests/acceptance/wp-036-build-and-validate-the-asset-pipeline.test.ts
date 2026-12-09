import { expect, test } from 'vitest';
import { artOutputs } from '#tools/build-art.ts';
import { softwareAllowed } from '#tools/licence-check.ts';

test('WP-036-AC1 ART-570 ART-580: rebuilding the packed map frames gives the same bytes', async () => {
  const first = await artOutputs();
  const second = await artOutputs();
  expect(first.length).toBeGreaterThan(0);
  expect(second.map(({ name }) => name)).toEqual(first.map(({ name }) => name));
  expect(second.every(({ bytes }, index) => bytes.equals(first[index]!.bytes))).toBe(true);
}, 15000);

test('WP-036-AC3 ART-645 ART-650: runtime SPDX expressions reject forbidden requirements', () => {
  expect(softwareAllowed('(MIT OR GPL-3.0-only) AND ISC')).toBe(true);
  expect(softwareAllowed('MIT AND (CC-BY-NC-4.0 OR GPL-3.0-only)')).toBe(false);
  expect(softwareAllowed('MIT OR')).toBe(false);
  expect(softwareAllowed(undefined)).toBe(false);
});
