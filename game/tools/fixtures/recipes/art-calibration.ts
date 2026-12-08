import { loadMapFixture } from '#tests/support/makeState.ts';

type Fixture = ReturnType<typeof loadMapFixture>;
const probes = new Map([
  [8, 'ter.grassland'],
  [10, 'ter.plains'],
  [12, 'ter.desert'],
  [23, 'ter.tundra'],
  [25, 'ter.snow'],
]);

export const artCalibration = {
  name: 'art-calibration',
  make: () => loadMapFixture('art-calibration'),
  facts: [
    {
      text: 'probe tiles',
      holds: ({ state }: Fixture) =>
        state.map.width === 7 &&
        state.map.height === 5 &&
        state.map.tiles.every(
          (tile, i) =>
            tile.terrain === (probes.get(i) ?? 'ter.ocean') &&
            tile.relief === 'flat' &&
            tile.feature === null,
        ),
    },
    {
      text: 'all visible',
      holds: ({ state, ctx }: Fixture) => ctx.cache.visible.get(0)?.size === state.map.tiles.length,
    },
  ],
};
