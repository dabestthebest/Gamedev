import { expect, test } from 'vitest';
import { applyCommand, hashState } from '#rules/api.ts';
import { clearTileForSite } from '#rules/tiles/sites.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-078-AC1 WP-078-AC2 WP-078-AC3 WP-078-AC4 WP-078-AC6 TILE-780: site clearing preserves protected resources and features, changing only the reported fields', () => {
  function run() {
    const { state, ctx } = makeState(['g.g.g.g.']);
    const active = {
      ...ctx,
      rules: {
        ...ctx.rules,
        records: {
          ...ctx.rules.records,
          'res.wheat': { class: 'bonus' },
          'res.iron': { class: 'strategic' },
          'res.silk': { class: 'luxury' },
        },
      },
    };
    const [bonus, strategic, luxury, empty] = state.map.tiles;
    Object.assign(bonus!, {
      feature: 'feat.woods',
      resource: 'res.wheat',
      improvement: 'imp.farm',
      pillaged: true,
    });
    Object.assign(strategic!, {
      feature: 'feat.floodplains',
      resource: 'res.iron',
      improvement: 'imp.mine',
    });
    Object.assign(luxury!, { feature: 'feat.marsh', resource: 'res.silk' });
    expect(clearTileForSite(state, active, 0, false)).toEqual([
      'feature',
      'resource',
      'improvement',
      'pillaged',
    ]);
    expect(clearTileForSite(state, active, 1, false)).toEqual(['improvement']);
    expect(clearTileForSite(state, active, 2, false)).toEqual(['feature']);
    const unchanged = structuredClone(empty);
    expect(clearTileForSite(state, active, 3, false)).toEqual([]);
    expect(empty).toEqual(unchanged);
    expect(bonus).toMatchObject({
      feature: null,
      resource: null,
      improvement: null,
      pillaged: false,
    });
    expect(strategic).toMatchObject({
      feature: 'feat.floodplains',
      resource: 'res.iron',
      improvement: null,
    });
    expect(luxury).toMatchObject({ feature: null, resource: 'res.silk' });
    expect(state.log.entries).toEqual([]);
    return hashState(state);
  }
  expect(run()).toBe(run());
});

test('WP-078-AC5 CITY-030 TILE-780: founding reports site changes but keeps the resource', () => {
  const { state, ctx, units } = makeState(['gAg.'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  Object.assign(state.map.tiles[0]!, {
    feature: 'feat.rainforest',
    resource: 'res.wheat',
    improvement: 'imp.farm',
    pillaged: true,
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({
        type: 'TileChanged',
        tile: 0,
        fields: ['feature', 'improvement', 'pillaged'],
      }),
    ]),
  });
  expect(state.map.tiles[0]).toMatchObject({
    feature: null,
    resource: 'res.wheat',
    improvement: null,
    pillaged: false,
  });
});
