import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { majorChange } from '#rules/loyalty/change.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record } from '#tools/sim/collectors.ts';
import loy from '#tools/sim/metrics/loy.ts';

test('WP-126p-AC1 WP-126p-AC2 WP-126p-AC3 TEST-490 LOY-230: compare actual revolts with the same capped step without religion', () => {
  const { state, ctx, units } = makeState(['gAg.g.g.g.g.gXg.g.g.gBg.g.g.'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      X: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
    },
  });
  for (const [label, civ] of [
    ['A', 0],
    ['X', 0],
    ['B', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = civ ? 'ai' : 'player';
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  const [capital, city, enemy] = Object.values(state.cities);
  enemy!.population = 9;
  const without = majorChange(state, ctx, city!).total;
  expect(without).toBeLessThan(0);
  for (const [id, founder, holyCity] of [
    ['religion.buddhism', 0, capital!.id],
    ['religion.islam', 1, enemy!.id],
  ] as const)
    state.religion.religions[id] = {
      id,
      founder,
      holyCity,
      customName: null,
      beliefs: [],
      enhanced: false,
      founded: 1,
    };
  state.religion.cities[city!.id]!.majority = 'religion.islam';
  const withReligion = majorChange(state, ctx, city!).total;
  expect(withReligion).toBeLessThan(without);
  const religionRevolts: { civ: number; tipped: boolean }[] = [];
  ctx.observeRevolt = (civ, tipped) => religionRevolts.push({ civ, tipped });
  const step = (value: number) => {
    const copy = structuredClone(state);
    copy.loyalty.cities[city!.id]!.value = value;
    return transact(copy, ctx, SYSTEMS, (active) => ROUND_STEPS.loyalty(copy, active), {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    });
  };
  const events = [...step(-withReligion), ...step(-without)];
  expect(events.filter(({ type }) => type === 'CityRevolted')).toHaveLength(2);
  expect(religionRevolts).toEqual([
    { civ: 0, tipped: true },
    { civ: 0, tipped: false },
  ]);
  const record = { majors: [{ civ: 0 }], religionRevolts } as unknown as Record;
  expect(loy.collect(record, events, [], ctx.rules)).toContainEqual({
    metric: 'Revolts tipped by religion (%)',
    value: 50,
    band: '≤ 10',
    warning: true,
  });
  expect(loy.collect({ ...record, religionRevolts: [] }, [], [], ctx.rules)).toContainEqual({
    metric: 'Revolts tipped by religion (%)',
    value: null,
    band: '≤ 10',
    warning: false,
  });
});
