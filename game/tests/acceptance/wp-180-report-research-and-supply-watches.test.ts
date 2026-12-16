import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, supplyStatus } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { Record as GameRecord } from '#tools/sim/collectors.ts';
import gp from '#tools/sim/metrics/gp.ts';
import unit from '#tools/sim/metrics/unit.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-180-AC1 WP-180-AC2 TEST-490 GP-770 TECH-470 scenario 18: only named eureka attempts enter the fallback share', () => {
  const { state, ctx, units } = makeState(['gA'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: [],
    boosted: {},
    progress: {},
    queue: [],
    overflow: 0,
    lastScience: 0,
    lifetime: 0,
    futureTechs: 0,
  };
  const decisions: boolean[] = [];
  ctx.observeNamedEureka = (fallback) => decisions.push(fallback);
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      for (const params of [
        { kind: 'eureka', tech: 'tech.mathematics' },
        { kind: 'randomEureka', eras: [], count: 1 },
        { kind: 'eureka', tech: 'tech.mathematics' },
      ])
        active.emit(
          {
            type: 'EffectGranted',
            target: { kind: 'civ', civ: 0 },
            source: { kind: 'greatPerson', id: 'person.euclid', city: null, civ: 0 },
            effect: { kind: 'grant', scope: 'civ', when: [], params },
          },
          { civs: [0], tiles: [], global: false },
        );
    },
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  expect(decisions).toEqual([false, true]);
  const rules = loadRuleset();
  const game = (fallbacks: number, attempts: number) =>
    ({ majors: [], namedEurekas: { fallbacks, attempts } }) as unknown as GameRecord;
  for (const [fallbacks, attempts, value, warning] of [
    [1, 2, 50, true],
    [1, 5, 20, false],
    [0, 0, null, false],
  ] as const)
    expect(gp.collect(game(fallbacks, attempts), [], [], rules)).toContainEqual({
      metric: 'Named Great Person eurekas falling back (%)',
      value,
      warning,
      band: '≤ 20',
    });
});

test('WP-180-AC3 TEST-490 UNIT-950: only actual holders enter the unsupplied share', () => {
  const { state, ctx, units } = makeState(['gAgBgC'], {
    units: {
      A: { owner: 0, type: 'unit.swordsman' },
      B: { owner: 0, type: 'unit.warrior' },
      C: { owner: 0, type: 'unit.swordsman' },
    },
  });
  state.units[units.C!]!.hp = 0;
  expect(supplyStatus(state, ctx, 0)).toEqual({
    gated: 1,
    shortages: [{ resource: 'res.iron', unsupplied: [units.A] }],
  });
  const game = {
    sieges: [],
    supply: [
      { turn: 50, civ: 0, gated: 1, unsupplied: 1 },
      { turn: 50, civ: 1, gated: 0, unsupplied: 0 },
    ],
  } as unknown as GameRecord;
  expect(unit.collect(game, [], [])).toEqual([
    {
      metric: 'T50 seat 0: unsupplied gated units (%)',
      value: 100,
      band: 'informational',
      warning: false,
    },
    {
      metric: 'T50 seat 1: unsupplied gated units (%)',
      value: null,
      band: 'informational',
      warning: false,
    },
  ]);
});
