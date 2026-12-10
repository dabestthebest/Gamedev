import fc from 'fast-check';
import { expect, test } from 'vitest';
import { distributeFollowers, majorityOf } from '#rules/religion/followers.ts';

test('WP-115-AC3 REL-530 REL-540: follower counts conserve population independently of pressure key order', () => {
  const pressure = fc.integer({ min: 0, max: 100_000 });
  fc.assert(
    fc.property(
      fc.integer({ min: 1, max: 100 }),
      pressure,
      pressure,
      pressure,
      (pop, none, buddhism, islam) => {
        const followers = distributeFollowers(
          { none, 'religion.buddhism': buddhism, 'religion.islam': islam },
          pop,
        );
        expect(followers).toEqual(
          distributeFollowers(
            { 'religion.islam': islam, 'religion.buddhism': buddhism, none },
            pop,
          ),
        );
        expect(Object.values(followers).reduce((sum, count) => sum + count, 0)).toBe(pop);
        expect(majorityOf(followers, pop)).toBe(
          Object.entries(followers).find(([id, count]) => id !== 'none' && 2 * count > pop)?.[0] ??
            null,
        );
      },
    ),
    { seed: 20261130, numRuns: 200 },
  );
});
