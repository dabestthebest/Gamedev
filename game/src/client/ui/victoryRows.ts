import type { victoryProgress } from '#rules/api.ts';

export function victoryRows(progress: ReturnType<typeof victoryProgress>) {
  return progress.rows.toSorted(
    (a, b) => (b.score ?? -Infinity) - (a.score ?? -Infinity) || a.civ - b.civ,
  );
}
