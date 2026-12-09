import { expect, test } from 'vitest';
import { applyCommand, hashState } from '#rules/api.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-035-AC3 UNIT-580 UNIT-760: a barbarian melee advance removes the enemy civilian it reaches', () => {
  const { state, ctx, units, tiles } = makeState(['gWgD'], {
    activeCiv: 3,
    units: {
      W: { owner: 3, type: 'unit.warrior' },
      D: [
        { owner: 0, type: 'unit.warrior', hp: 1 },
        { owner: 0, type: 'unit.settler' },
      ],
    },
  });
  const civilian = Object.values(state.units).find(({ type }) => type === 'unit.settler')!;
  const result = applyCommand(
    state,
    { type: 'MeleeAttack', civ: 3, unit: units.W!, target: tiles.D! },
    ctx,
  );
  expect(result.ok && result.events).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ type: 'UnitRemoved', unit: civilian.id, cause: 'killed', by: 3 }),
      expect.objectContaining({
        type: 'UnitMoved',
        unit: units.W,
        path: [tiles.D],
        cause: 'advance',
      }),
    ]),
  );
  expect(state.units[civilian.id]).toBeUndefined();
  expect(state.units[units.W!]!.tile).toBe(tiles.D);
  expectInvariants(state, ctx);
});

test('WP-035-AC4 WP-035-AC5 UNIT-780 UNIT-790: healing is capped, ordered and skips units that acted', () => {
  function play() {
    const { state, ctx, units } = makeState(['gAgBgCgD'], {
      units: {
        A: { owner: 1, type: 'unit.warrior', hp: 70 },
        B: { owner: 0, type: 'unit.warrior', hp: 95 },
        C: { owner: 0, type: 'unit.warrior', hp: 30 },
        D: { owner: 3, type: 'unit.warrior', hp: 40 },
      },
    });
    state.units[units.C!]!.movedTurn = state.meta.turn;
    expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
    for (const civ of [1, 2])
      expect(applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx)).toMatchObject({
        ok: true,
      });
    const result = applyCommand(state, { type: 'EndTurn', civ: 3, force: true }, ctx);
    if (!result.ok) throw new Error(result.reason);
    expect(result.events.filter(({ type }) => type === 'UnitHealed')).toMatchObject([
      { unit: units.B, amount: 5 },
      { unit: units.A, amount: 10 },
    ]);
    expect(state.units[units.C!]!.hp).toBe(30);
    expect(state.units[units.D!]!.hp).toBe(40);
    expectInvariants(state, ctx);
    return hashState(state);
  }
  expect(play()).toBe(play());
});
