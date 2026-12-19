import fc from 'fast-check';
import { expect, test } from 'vitest';
import { tileNeighbour } from '#core/hex.ts';
import type { Dir } from '#core/types.ts';
import { referenceUnitRoute } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

const width = 5;
const height = 5;
const goal = width * height - 1;

function shortestDistance(blocked: boolean[]) {
  const best = blocked.map(() => Infinity);
  best[0] = 0;
  const pending = new Set(best.keys());
  while (pending.size) {
    const current = [...pending].reduce((a, b) => (best[a]! <= best[b]! ? a : b));
    const distance = best[current]!;
    if (current === goal || !Number.isFinite(distance)) return distance;
    pending.delete(current);
    for (let dir = 0; dir < 6; dir++) {
      const next = tileNeighbour(current, dir as Dir, width, height);
      if (next !== null && !blocked[next]) best[next] = Math.min(best[next]!, distance + 1);
    }
  }
  return Infinity;
}

test('WP-161-AC2 ARCH-960 TEST-280: A* route cost matches a linear-scan Dijkstra on random maps', () => {
  const { state, ctx } = makeState([
    'g.g.g.g.g.',
    ' g.g.g.g.g.',
    'g.g.g.g.g.',
    ' g.g.g.g.g.',
    'g.g.g.g.g.',
  ]);
  fc.assert(
    fc.property(fc.array(fc.boolean(), { minLength: goal - 1, maxLength: goal - 1 }), (cells) => {
      const blocked = [false, ...cells, false];
      const route = referenceUnitRoute(state, ctx, 0, 'unit.warrior', 0, [goal], {
        maxTurns: goal,
        canEnter: (tile) => !blocked[tile],
      });
      expect(route?.path.length ?? Infinity).toBe(shortestDistance(blocked));
    }),
    { seed: 20261130 },
  );
});
