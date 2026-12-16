import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record } from '#tools/sim/collectors.ts';
import dist from '#tools/sim/metrics/dist.ts';
import { siteProgressWatch } from '#tools/sim/site-progress.ts';

test('WP-126q-AC1 WP-126q-AC2 WP-126q-AC3 TEST-490 DIST-910: attribute direct tile grants only to progress within site cost', () => {
  const { state, ctx, units } = makeState(['gAg.g.g.'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  const district = 'dist.campus';
  const wonder = 'won.stonehenge';
  const tile = city.tile + 1;
  const watch = siteProgressWatch();
  ctx.observeSiteProgress = (_civ, ...sample) => watch.record('science', ...sample);
  const grant = (type: 'FeatureRemoved' | 'ResourceHarvested', production: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (active) => {
        const fields = {
          tile,
          city: city.id,
          gained: { production, food: 0, gold: 0, culture: 0, science: 0, faith: 0 },
        };
        active.emit(
          type === 'FeatureRemoved'
            ? { type, ...fields, feature: 'feat.forest' }
            : { type, ...fields, resource: 'res.stone' },
          { tiles: [tile], civs: [0], global: false },
        );
      },
      { logged: new Set(), depthMax: 16, deliver: true },
    );
  grant('FeatureRemoved', 30);
  expect(watch.results()).toEqual([]);
  state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: district,
    builtAs: district,
    complete: false,
    progress: 950,
    cost: 1000,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  city.queue = [{ kind: 'district', id: district, tile }];
  grant('FeatureRemoved', 60);
  expect(state.districts.byTile[tile]!.progress).toBe(1010);
  const wonderTile = tile + 1;
  city.queue = [{ kind: 'wonder', id: wonder, tile: wonderTile }];
  state.wonders.sites[wonderTile] = { city: city.id, wonder, progress: 0, placed: 1 };
  grant('ResourceHarvested', 40);
  expect(watch.results()).toEqual([
    { focus: 'science', kind: 'district', total: 50, chop: 50, harvest: 0 },
    { focus: 'science', kind: 'wonder', total: 40, chop: 0, harvest: 40 },
  ]);
  const game = { majors: [], siteProgress: watch.results() } as unknown as Record;
  expect(dist.collect(game, [], [], ctx.rules)).toContainEqual({
    metric: 'science: wonder progress from direct harvests (%)',
    value: 100,
    band: 'informational',
    warning: false,
  });
});
