import { expect, test } from 'vitest';
import { validateCommand } from '#rules/api.ts';
import { makeDispatch } from '#rules/engine/dispatch.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-117g-AC1 WP-117g-AC2 GP-700: activation rejects stale and foreign units using the Great Person refusal', () => {
  const { state, ctx, units } = makeState(['gAgB'], {
    units: {
      A: { owner: 0, type: 'unit.great_general' },
      B: { owner: 1, type: 'unit.great_general' },
    },
  });
  for (const unit of [units.B!, state.meta.nextId + 1]) {
    const refusal = { ok: false, reason: 'ERR_GP_NOT_GREAT_PERSON', params: {} };
    expect(validateCommand(state, { type: 'ActivateGreatPerson', civ: 0, unit }, ctx)).toEqual(
      refusal,
    );
    expect(validateCommand(state, { type: 'DisbandUnit', civ: 0, unit }, ctx)).toEqual({
      ok: false,
      reason: unit === units.B ? 'ERR_ENGINE_NOT_OWNER' : 'ERR_ENGINE_NO_ENTITY',
      params: {},
    });
  }
});

test('WP-117g-AC3 GP-700: validation and application both preserve a nullable district', () => {
  const { state, ctx, units } = makeState(['gA'], {
    units: { A: { owner: 0, type: 'unit.great_artist' } },
  });
  const refusal = {
    ok: false,
    reason: 'ERR_GP_SITE',
    params: { site: 'greatWorkSlot', district: null },
  } as const;
  const dispatch = makeDispatch<typeof ctx.rules>(
    [
      {
        id: 'greatpeople',
        order: 150,
        reactions: {},
        invariants: [],
        settle: null,
        commands: {
          ActivateGreatPerson: {
            validate: () => refusal,
            apply: () => {
              throw new Error('Invalid command reached apply');
            },
            legal: () => [],
          },
        },
      },
    ],
    { logged: new Set(), depthMax: 8 },
  );
  const command = { type: 'ActivateGreatPerson', civ: 0, unit: units.A! } as const;
  expect(dispatch.validateCommand(state, command, ctx)).toEqual(refusal);
  expect(dispatch.applyCommand(state, command, ctx)).toEqual(refusal);
});
