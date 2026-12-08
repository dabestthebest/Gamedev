import { expect, test } from 'vitest';
import { MinHeap } from '#core/heap.ts';
import { compareNumber } from '#core/sort.ts';

test('ARCH-090: min heap pops values in comparator order', () => {
  const heap = new MinHeap(compareNumber);
  for (const item of [4, 5, 2, 3, 1, 0, 2]) heap.push(item);
  expect(heap.size).toBe(7);
  expect(Array.from({ length: 8 }, () => heap.pop())).toEqual([0, 1, 2, 2, 3, 4, 5, undefined]);
});
