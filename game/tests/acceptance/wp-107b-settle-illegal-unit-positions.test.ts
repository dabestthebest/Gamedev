import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import { makeState } from '#tests/support/makeState.ts';

const options = { logged: new Set<never>(), depthMax: 8, deliver: true };

test('WP-107b-AC1 UNIT-200: a border claim expels to the lowest-index equidistant tile', () => {
  const { state, ctx, tiles, units } = makeState(['gAgBgC'], {
    units: { B: { owner: 0, type: 'unit.warrior' } },
  });
  const unit = state.units[units.B!]!;
  const moves = unit.moves;
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      state.map.tiles[tiles.B!]!.owner = 1;
      active.requestRelocation([0]);
    },
    options,
  );
  expect(unit).toMatchObject({ tile: tiles.A, moves });
  expect(events).toContainEqual(
    expect.objectContaining({
      type: 'UnitMoved',
      unit: unit.id,
      path: [tiles.A],
      cause: 'expelled',
    }),
  );
});

test('WP-107b-AC2 UNIT-200 UNIT-030: an expelled embarked unit updates its land movement', () => {
  const { state, ctx, tiles, units } = makeState(['gAgB'], {
    units: { B: { owner: 0, type: 'unit.warrior', embarked: true } },
    tiles: { B: { terrain: 'ter.coast' } },
  });
  const unit = state.units[units.B!]!;
  unit.moves = 20;
  state.map.tiles[tiles.B!]!.owner = 1;
  transact(state, ctx, SYSTEMS, (active) => active.requestRelocation([0]), options);
  const cap = maxMovement(state, ctx, unit);
  expect(unit).toMatchObject({ tile: tiles.A, embarked: false, maxMoves: cap, moves: cap });
});

test('WP-107b-AC3 UNIT-200 TRADE-350: movement does not expel a Trader', () => {
  const { state, ctx, tiles, units } = makeState(['gAgB'], {
    units: { B: { owner: 0, type: 'unit.trader' } },
  });
  state.map.tiles[tiles.B!]!.owner = 1;
  const events = transact(state, ctx, SYSTEMS, (active) => active.requestRelocation([0]), options);
  expect(state.units[units.B!]!.tile).toBe(tiles.B);
  expect(events.filter((event) => event.type === 'UnitMoved')).toEqual([]);
});
