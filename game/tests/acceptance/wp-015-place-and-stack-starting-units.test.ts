import { expect, test } from 'vitest';
import { hashState } from '#rules/api.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { addStartingUnits, createUnit, hasStackSlot } from '#rules/units/placement.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-015-AC1 WP-015-AC2 WP-015-AC4 WP-015-AC6 UNIT-010 UNIT-090 UNIT-120 VIC-110: starting units stack by layer and have full movement', () => {
  function run() {
    const { state, ctx, tiles } = makeState(['g.g.g.g.g.g.', ' g.gAg.g.gBg.', 'g.g.g.g.g.g.']);
    state.map.starts = [tiles.A!, tiles.B!];
    const events = transact(state, ctx, SYSTEMS, (active) => addStartingUnits(state, active), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
    expect(events.filter(({ type }) => type === 'UnitCreated')).toHaveLength(6);
    for (const owner of [0, 1]) {
      const owned = Object.values(state.units).filter((unit) => unit.owner === owner);
      expect(owned.map(({ type, moves, maxMoves }) => [type, moves, maxMoves])).toEqual([
        ['unit.settler', 8, 8],
        ['unit.warrior', 8, 8],
        ['unit.scout', 12, 12],
      ]);
      const start = state.map.starts[owner]!;
      expect(owned.map(({ tile }) => tile)).toEqual([start, start, start + 1]);
    }
    expectInvariants(state, ctx);
    return hashState(state);
  }
  expect(run()).toBe(run());
});

test('WP-015-AC1 WP-015-AC5 UNIT-120 UNIT-130: a full or foreign slot refuses without consuming an ID or RNG', () => {
  const { state, ctx } = makeState(['gA'], { units: { A: { owner: 0, type: 'unit.warrior' } } });
  const hash = hashState(state);
  expect(hasStackSlot(state, ctx.rules, 0, 'unit.settler', 0)).toBe(true);
  expect(hasStackSlot(state, ctx.rules, 1, 'unit.settler', 0)).toBe(false);
  expect(
    createUnit(state, ctx, {
      owner: 0,
      type: 'unit.scout',
      tile: 0,
      cause: 'start',
      charges: 0,
      xpBonusPct: 0,
      movesBonus: 0,
      homeCity: null,
    }),
  ).toBeNull();
  expect(hashState(state)).toBe(hash);
  expectInvariants(state, ctx);
});
