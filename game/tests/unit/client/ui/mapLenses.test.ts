import { expect, test } from 'vitest';
import { lensMarks } from '#client/ui/mapLenses.tsx';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-068-AC1 WP-068-AC2 UI-800 MAP-540: explored previews use remembered tiles and leave unknown tiles blank', () => {
  const { state, ctx, tiles, units } = makeState(['gSgAgBgCg.g.g.gD'], {
    units: { S: { type: 'unit.settler', owner: 0 } },
  });
  state.units[units.S!]!.tile = tiles.D!;
  initialVisibility(state, ctx);
  const fog = (tile: number) => (tile === tiles.A || tile === tiles.B ? 'fogged' : 'unexplored');
  const marks = () =>
    lensMarks(
      state,
      ctx,
      0,
      fog,
      1,
      { yields: true, resources: false, grid: true, strategic: false },
      '',
    );
  const before = marks();
  const site = before.get(tiles.A!);
  expect(site?.title).toContain('Site value: 18');
  expect(site?.title).toContain('unknown (0)');
  expect(site?.yieldLabel).toBe('2f');
  expect(before.get(tiles.C!)).toBeUndefined();
  expect(state.civs[0]!.seen[tiles.A!]).toBeDefined();
  state.map.tiles[tiles.A!]!.owner = 1;
  state.map.tiles[tiles.A!]!.feature = 'feat.woods';
  state.map.tiles[tiles.B!]!.feature = 'feat.woods';
  state.map.tiles[tiles.C!]!.feature = 'feat.woods';
  expect(marks()).toEqual(before);
});

test.each([
  ['l', 'Fresh water', 30, 5],
  ['~', 'Coastal', 15, 3],
])(
  'WP-068-AC2 UI-800: %s only contributes to site value after exploration',
  (terrain, bonus, value, housing) => {
    const { state, ctx, tiles } = makeState([`gA${terrain}W`]);
    const mark = (explored: boolean) =>
      lensMarks(
        state,
        ctx,
        0,
        (tile) => (tile === tiles.A || explored ? 'visible' : 'unexplored'),
        1,
        { yields: false, resources: false, grid: true, strategic: false },
        '',
      ).get(tiles.A!);
    expect(mark(false)?.title).toContain('Water housing: 2');
    expect(mark(false)?.title).not.toContain(`${bonus}: ${value}`);
    expect(mark(true)?.title).toContain(`Water housing: ${housing}`);
    expect(mark(true)?.title).toContain(`${bonus}: ${value}`);
  },
);
