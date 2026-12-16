import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { addLumpProduction, produceItems } from '#rules/cities/production.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record as GameRecord } from '#tools/sim/collectors.ts';
import { earlyProductionWatch } from '#tools/sim/early-production.ts';
import dist from '#tools/sim/metrics/dist.ts';
import tile from '#tools/sim/metrics/tile.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-181-AC1 WP-181-AC2 TEST-490 CITY-610 CITY-640 TILE-730: pre-T60 production counts generation, not recycled overflow', () => {
  const { state, ctx, units } = makeState(['gA'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  const earlyProduction = earlyProductionWatch(ctx);
  state.meta.turn = 59;
  addLumpProduction(state, ctx, city, 30, 'chop');
  addLumpProduction(state, ctx, city, 10, 'harvest');
  produceItems(state, ctx, { production: { [city.id]: 60 } });
  state.meta.turn = 60;
  addLumpProduction(state, ctx, city, 40, 'chop');
  expect(earlyProduction).toEqual({ chop: 30, total: 100 });
  const game = { majors: [], earlyProduction } as unknown as GameRecord;
  expect(tile.collect(game, [])).toContainEqual({
    metric: 'Share of pre-T60 major production from chops (%)',
    value: 30,
    band: 'informational',
    warning: false,
  });
});

test('WP-181-AC3 TEST-480 TEST-490 scenario 6: use P4 only and grade the per-era median against 15–22', () => {
  const probes = [
    { id: 'P4', era: 'era.medieval', nominalTurns: 17.3 },
    { id: 'P4', era: 'era.medieval', nominalTurns: 20 },
    { id: 'P4', era: 'era.medieval', nominalTurns: 22.7 },
    { id: 'P4', era: 'era.classical', nominalTurns: 14 },
    { id: 'P2', era: 'era.medieval', nominalTurns: 99 },
  ];
  const game = { majors: [{ civ: 0, probes }] } as unknown as GameRecord;
  expect(dist.collect(game, [], [], loadRuleset())).toEqual(
    expect.arrayContaining([
      {
        metric:
          'era.medieval: nominal capital wonder build time at unlock, excluding chops (turns)',
        value: 20,
        band: '15–22',
        warning: false,
      },
      {
        metric:
          'era.classical: nominal capital wonder build time at unlock, excluding chops (turns)',
        value: 14,
        band: '15–22',
        warning: true,
      },
    ]),
  );
});
