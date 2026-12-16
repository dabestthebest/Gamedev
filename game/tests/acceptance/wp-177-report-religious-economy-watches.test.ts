import { expect, test } from 'vitest';
import { ROUND_STEPS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record as GameRecord } from '#tools/sim/collectors.ts';
import { row } from '#tools/sim/measure.ts';
import collector from '#tools/sim/metrics/rel.ts';
import { religionWatch } from '#tools/sim/religion-watch.ts';
import { loadRuleset } from '#tools/validate-data.ts';

function fixture(turn: number) {
  const result = makeState(['gSgHg.g.g.g.gY'], {
    turn,
    units: { S: { owner: 0, type: 'unit.settler' }, Y: { owner: 1, type: 'unit.settler' } },
  });
  const { state, ctx, units } = result;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.Y! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  const city = state.civs[0]!.capital!;
  const tile = result.tiles.H!;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    cost: 540,
    progress: 540,
    hp: 100,
    strikeTurn: null,
    pillaged: false,
    buildings: [{ id: 'bld.shrine', builtAs: 'bld.shrine', turn, pillaged: false }],
  };
  return { ...result, city };
}

test('WP-177-AC1 WP-177-AC2 TEST-490 REL-020 CITY-550: report recurring faith from the round yield step by Holy Site buildout', () => {
  const { state, ctx } = fixture(25);
  const watch = religionWatch(ctx);
  const rules = loadRuleset();
  for (const turn of [25, 26, 60, 120]) {
    state.meta.turn = turn;
    const scratch: { faith?: Partial<Record<number, number>> } = {};
    ROUND_STEPS.yields(state, ctx, scratch);
    if (turn !== 26)
      expect(watch.faithIncome.filter((sample) => sample.turn === turn)).toEqual([
        { civ: 0, turn, income: scratch.faith![0], holySite: true },
        { civ: 1, turn, income: scratch.faith![1], holySite: false },
      ]);
  }
  expect(watch.faithIncome).toHaveLength(6);
  const amount = (turn: number, civ: number) =>
    watch.faithIncome.find((sample) => sample.turn === turn && sample.civ === civ)!.income / 10;
  expect(collector.collect(watch as GameRecord, [], [], rules)).toEqual(
    expect.arrayContaining([
      row('T25 seat 0: faith income (Holy Site, reference 5)', amount(25, 0)),
      row('T60 seat 0: faith income (Holy Site)', amount(60, 0), 12, 15),
      row('T120 seat 0: faith income (Holy Site)', amount(120, 0), 30, 45),
      row('T60 seat 1: faith income (no Holy Site)', amount(60, 1), 1, 4),
    ]),
  );
});

test('WP-177-AC1 WP-177-AC3 TEST-490 REL-610 REL-700 REL-810: count only executed purchases priced at or beyond the discount floor', () => {
  const { state, ctx, city } = fixture(60);
  const watch = religionWatch(ctx);
  const rules = loadRuleset();
  const religion = 'religion.buddhism';
  state.religion.religions[religion] = {
    id: religion,
    founder: 0,
    holyCity: city,
    customName: null,
    beliefs: [],
    enhanced: false,
    founded: 1,
  };
  Object.assign(state.religion.cities[city]!, {
    pressure: { [religion]: 100, 'religion.islam': 10 },
    followers: { [religion]: 1 },
    majority: religion,
  });
  const provided = ctx.providedEffects!;
  let missionaryDiscount = -45;
  ctx.providedEffects = (current, active, target) => [
    ...provided(current, active, target),
    ...(target.kind === 'civ' && target.civ === 0
      ? (['unitReligious', 'inquisition'] as const).map((kind) => ({
          effect: {
            kind: 'cost.pct' as const,
            scope: 'civ' as const,
            params: {
              class: kind,
              currency: 'faith',
              pct: kind === 'inquisition' ? -70 : missionaryDiscount,
            },
            when: [],
          },
          source: { kind: 'policy' as const, id: 'pol.piety_theocracy', civ: 0, city: null },
        }))
      : []),
  ];
  const buy = {
    type: 'PurchaseItem',
    civ: 0,
    city,
    item: { kind: 'unit', id: 'unit.missionary' },
    currency: 'faith',
  } as const;
  expect(applyCommand(state, buy, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_NOT_ENOUGH_FAITH',
  });
  expect(collector.collect(watch as GameRecord, [], [], rules)).toContainEqual(
    row('Religious purchases at discount floor (%)', null, undefined, 30),
  );
  state.civs[0]!.faith = 2500;
  expect(applyCommand(state, buy, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([expect.objectContaining({ type: 'ItemPurchased', cost: 660 })]),
  });
  missionaryDiscount = -50;
  expect(applyCommand(state, buy, ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([expect.objectContaining({ type: 'ItemPurchased', cost: 600 })]),
  });
  expect(applyCommand(state, { type: 'LaunchInquisition', civ: 0, city }, ctx).ok).toBe(true);
  expect(state.civs[0]!.faith).toBe(640);
  expect(collector.collect(watch as GameRecord, [], [], rules)).toEqual(
    expect.arrayContaining([
      row('Missionary purchases at religious discount floor (%)', 50),
      row('Inquisitions at religious discount floor (%)', 100),
      row('Religious purchases at discount floor (%)', 200 / 3, undefined, 30),
    ]),
  );
});
