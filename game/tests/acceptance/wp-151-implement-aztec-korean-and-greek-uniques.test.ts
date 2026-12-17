import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-151-AC1 WP-151-AC2 WP-151-AC5 CIV-100 CIV-110 CIV-410 CIV-420: Greece gets one free policy at Classical', () => {
  const { state, ctx } = makeState(['g.'], {
    rules: loadRuleset(),
    civs: [{ civType: 'civ.greece', human: true }, { civType: 'civ.rome' }],
  });
  function enter() {
    return transact(
      state,
      ctx,
      SYSTEMS,
      (active) => {
        active.emit(
          { type: 'CivEraEntered', civ: 0, era: 'era.classical' },
          { tiles: [], civs: [0], global: false },
        );
      },
      { logged: new Set(), depthMax: 8, deliver: true },
    );
  }
  expect(enter()).toContainEqual(
    expect.objectContaining({
      type: 'EffectGranted',
      source: expect.objectContaining({ kind: 'civAbility', id: 'civ.greece' }),
      effect: { kind: 'grant', scope: 'civ', params: { freePolicy: 1 }, when: [] },
    }),
  );
  expect(enter().some(({ type }) => type === 'EffectGranted')).toBe(false);
  expect(state.culture.civs[0]?.freePolicies).toBe(1);
});

test('WP-151-AC3 WP-151-AC4 CIV-200 CIV-210 CIV-220 CIV-300 CIV-310: roster effects have the authored sources', () => {
  const { state, ctx, units } = makeState(['gSgR'], {
    rules: loadRuleset(),
    civs: [{ civType: 'civ.aztec', human: true }, { civType: 'civ.korea' }],
    units: { S: { owner: 0, type: 'unit.settler' }, R: { owner: 1, type: 'unit.settler' } },
  });
  expect(ctx.providedEffects?.(state, ctx, { kind: 'civ', civ: 0 })).toContainEqual(
    expect.objectContaining({
      source: { kind: 'civAbility', id: 'civ.aztec', civ: 0, city: null },
      effect: { kind: 'luxury.reach', scope: 'civ', params: { amount: 1 }, when: [] },
    }),
  );
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  expect(Object.values(state.cities)[0]?.nameKey).toBe('CITY_AZTEC_01');
  expect(ctx.rules.records['dist.seowon']?.adjacency).toEqual([
    { match: 'ownFlat', ownTile: true, value: 40 },
    { match: 'district', value: -10 },
  ]);
});
