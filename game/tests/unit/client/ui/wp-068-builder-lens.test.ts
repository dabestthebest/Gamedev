import { expect, test } from 'vitest';
import { lensMarks } from '#client/ui/mapLenses.tsx';
import { makeState } from '#tests/support/makeState.ts';

test('WP-068-AC1 WP-068-AC5 UI-790: Builder lens considers all owned Builders when none is selected', () => {
  const { state, ctx, tiles } = makeState(['gAgBgC'], {
    units: {
      A: { owner: 0, type: 'unit.builder', moves: 0 },
      B: { owner: 0, type: 'unit.builder' },
    },
  });
  state.map.tiles[tiles.C!]!.owner = 0;
  const toggles = { yields: false, resources: false, grid: true, strategic: false };
  const marks = (unit?: (typeof state.units)[number]) =>
    lensMarks(state, ctx, 0, () => 'visible', 4, toggles, '', unit);
  const [spent, ready] = Object.values(state.units);
  expect(marks(ready).get(tiles.C!)?.label).toBe('⚒');
  expect(marks(spent).get(tiles.C!)).toBeUndefined();
  expect(marks().get(tiles.C!)?.label).toBe('⚒');
});
