import { expect, test } from 'vitest';
import { sortedKeys } from '#core/sort.ts';

test('ARCH-300: state records can use numeric order without changing string key order', () => {
  const record = { '10': true, '2': true, '1': true, '4294967296': true };
  expect(sortedKeys(record, 'numeric')).toEqual(['1', '2', '10', '4294967296']);
  expect(sortedKeys(record)).toEqual(['1', '10', '2', '4294967296']);
});
