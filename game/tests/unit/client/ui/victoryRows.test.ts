import { expect, test } from 'vitest';
import { victoryRows } from '#client/ui/victoryRows.ts';
import type { victoryProgress } from '#rules/api.ts';

test('WP-158-AC4 UI-580: sort numeric scores, then null scores, using CivId to break ties', () => {
  const row = (
    civ: number,
    score: number | null,
  ): ReturnType<typeof victoryProgress>['rows'][number] => ({
    civ,
    score,
    alive: true,
    met: true,
    eliminatedTurn: null,
    warnings: [],
    domination: null,
    science: null,
    culture: null,
  });
  const rows = [row(7, null), row(6, 10), row(4, 0), row(3, null), row(1, 10)];
  expect(victoryRows({ rows, unmetCount: 0 }).map(({ civ }) => civ)).toEqual([1, 6, 4, 3, 7]);
  expect(rows.map(({ civ }) => civ)).toEqual([7, 6, 4, 3, 1]);
});
