import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, legalCommands } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { canSupplyUnit, shortages } from '#rules/units/supply.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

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

test('WP-059-AC5 UNIT-920 UNIT-930 UNIT-940 UNIT-950: highest-ID holders lose supply and one shortage is emitted', () => {
  const rules = withRules(testRuleset(), {
    'units.json': { 'unit.warrior': { resource: 'res.iron' } },
  });
  const { state, ctx, units, tiles } = makeState(['gAgBgCgDgI'], {
    rules,
    units: Object.fromEntries(
      ['A', 'B', 'C', 'D'].map((at) => [at, { owner: 0, type: 'unit.warrior' }]),
    ),
    tiles: { I: { resource: 'res.iron', improvement: 'imp.mine', relief: 'hills' } },
  });
  state.map.tiles[tiles.I!]!.owner = 0;
  state.tech.civs[0] = {
    known: ['tech.bronze_working', 'tech.iron_working'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  state.meta.strategicSlotsPerSource = 3;
  expect(canSupplyUnit(state, ctx, 0, 'unit.warrior')).toBe(false);
  expect(shortages(state, ctx, 0)).toEqual([{ resource: 'res.iron', unsupplied: [units.D] }]);
  const events = transact(state, ctx, SYSTEMS, (tx) => ROUND_STEPS.units(state, tx), {
    logged: new Set(),
    depthMax: 4,
    deliver: true,
  });
  expect(events.filter(({ type }) => type === 'ResourceShortage')).toMatchObject([
    { civ: 0, resource: 'res.iron', missingSlots: 1, seenBy: [0] },
  ]);
});
