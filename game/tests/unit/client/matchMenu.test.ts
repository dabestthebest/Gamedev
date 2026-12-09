import { expect, test } from 'vitest';
import { matchSeed } from '#client/ui/matchSeed.ts';

test('WP-030-AC6 UI-140: trim a seed without silently starting a blank-seed game', () => {
  expect(matchSeed('  replay 42 ')).toBe('replay 42');
  expect(() => matchSeed('   ')).toThrow('Enter a seed');
});
