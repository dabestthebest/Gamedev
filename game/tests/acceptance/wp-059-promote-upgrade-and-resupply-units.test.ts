import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, legalCommands } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-059-AC2 UNIT-840 UNIT-850 UNIT-995: Helmsman spends moves now and adds one MP at the reset', () => {
  const { state, ctx, units, tiles } = makeState(['~S~.~.~.~.'], {
    units: { S: { owner: 0, type: 'unit.galley' } },
  });
  const galley = state.units[units.S!]!;
  const command = {
    type: 'Promote',
    civ: 0,
    unit: galley.id,
    promotion: 'promo.helmsman',
  } as const;
  const attempt = () => applyCommand(state, command, ctx);
  expect(attempt()).toMatchObject({ ok: false, reason: 'ERR_UNITS_NO_PROMOTION' });
  galley.xp = 10;
  galley.hp = 40;
  galley.order = { kind: 'sleep' };
  galley.moves = 0;
  expect(attempt()).toMatchObject({ ok: false, reason: 'ERR_UNITS_NO_MOVES' });
  galley.moves = 12;
  expect(legalCommands(state, 0, ctx)).toContainEqual(command);
  expect(attempt()).toMatchObject({
    ok: true,
    events: [
      expect.objectContaining({
        type: 'UnitPromoted',
        unit: galley.id,
        promotion: command.promotion,
      }),
    ],
  });
  expect(galley).toMatchObject({
    xp: 10,
    hp: 90,
    moves: 0,
    maxMoves: 12,
    order: null,
    promotions: [command.promotion],
  });
  transact(state, ctx, SYSTEMS, (tx) => ROUND_STEPS.units(state, tx), {
    logged: new Set(),
    depthMax: 4,
    deliver: true,
  });
  expect(galley).toMatchObject({ moves: 16, maxMoves: 16 });
  galley.xp = 30;
  expect(attempt()).toMatchObject({ ok: false, reason: 'ERR_UNITS_PROMOTION_INVALID' });
  expect(
    applyCommand(
      state,
      {
        type: 'MoveUnit',
        civ: 0,
        unit: galley.id,
        path: [1, 2, 3, 4],
      },
      ctx,
    ).ok,
  ).toBe(true);
  expect(galley).toMatchObject({ tile: tiles.S! + 4, moves: 0 });
  expectInvariants(state, ctx);
});
