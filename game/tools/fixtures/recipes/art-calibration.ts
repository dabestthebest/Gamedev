import type { loadMapFixture } from '#tests/support/makeState.ts';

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
  map: 'art-calibration',
  steps: [],
  facts: [
    {
      text: 'probe tiles',
      holds: (state: Readonly<Fixture['state']>) =>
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
      holds: (state: Readonly<Fixture['state']>, ctx: Fixture['ctx']) =>
        ctx.cache.visible.get(0)?.size === state.map.tiles.length,
    },
  ],
};
