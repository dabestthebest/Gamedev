import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, legalCommands } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-075-AC1 WP-075-AC2 POL-400 POL-410 POL-430: grant free policy choices without adopting or spending culture', () => {
  const { state, ctx } = makeState(['g.g.g.']);
  const civ = 0;
  const scope = { tiles: [], civs: [civ], global: false };
  const grant = (freePolicy: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) =>
        tx.emit(
          {
            type: 'EffectGranted',
            target: { kind: 'civ', civ },
            effect: { kind: 'grant', scope: 'civ', params: { freePolicy }, when: [] },
            source: { kind: 'wonder', id: 'won.alhambra', civ, city: null },
          },
          scope,
        ),
      { logged: new Set(), depthMax: 4, deliver: true },
    ).filter(({ type }) => type === 'PolicyAffordable');

  expect(grant(-1)).toEqual([]);
  expect(state.culture.civs[civ]).toBeUndefined();
  expect(grant(1)).toMatchObject([{ type: 'PolicyAffordable', civ }]);
  expect(grant(1)).toEqual([]);
  const pool = state.culture.civs[civ]!;
  expect(pool).toMatchObject({ freePolicies: 2, policies: [], culture: 0, lifetime: 0 });
  expect(legalCommands(state, civ, ctx).filter(({ type }) => type === 'AdoptPolicy')).toEqual([
    { type: 'AdoptPolicy', civ, policy: 'pol.tradition_opener' },
    { type: 'AdoptPolicy', civ, policy: 'pol.liberty_opener' },
  ]);
  expect(
    applyCommand(state, { type: 'AdoptPolicy', civ, policy: 'pol.liberty_opener' }, ctx),
  ).toMatchObject({
    ok: true,
    events: [{ type: 'PolicyAdopted', civ, policy: 'pol.liberty_opener', free: true }],
  });
  expect(pool).toMatchObject({
    freePolicies: 1,
    policies: ['pol.liberty_opener'],
    culture: 0,
    lifetime: 0,
  });
  expectInvariants(state, ctx);
});
