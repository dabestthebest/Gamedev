import { expect, test } from 'vitest';
import { applyCommand, fogState, hashState, reachable } from '#rules/api.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-033-AC2 UNIT-160 UNIT-170 scenario 8: a full-movement warrior can cross a river, a tired warrior cannot', () => {
  const { state, ctx, tiles } = makeState(['gAgB'], {
    units: { A: { owner: 0, type: 'unit.warrior', moves: 4 } },
  });
  const unit = Object.values(state.units)[0]!;
  state.map.tiles[tiles.A!]!.rivers = 1;
  state.map.tiles[tiles.B!]!.rivers = 8;
  const cmd = { type: 'MoveUnit', civ: 0, unit: unit.id, path: [tiles.B!] } as const;
  const move = () => applyCommand(state, { ...cmd, path: [...cmd.path] }, ctx);
  const before = hashState(state);
  expect(move()).toMatchObject({ ok: false, reason: 'ERR_MOVEMENT_NOT_ENOUGH_MOVES' });
  expect(hashState(state)).toBe(before);
  unit.moves = unit.maxMoves;
  expect(reachable(state, ctx, unit.id).get(tiles.B!)).toBe(0);
  expect(move().ok).toBe(true);
  expect(unit).toMatchObject({ tile: tiles.B, moves: 0, movedTurn: 1 });
  expectInvariants(state, ctx);
});

test('WP-033-AC1 UNIT-210 UNIT-220 UNIT-230 UNIT-140 MAP-960: pass through own stack and refresh fog', () => {
  const { state, ctx, tiles } = makeState(['gAgBgCg.gDg.'], {
    units: { A: { owner: 0, type: 'unit.warrior' }, B: { owner: 0, type: 'unit.warrior' } },
  });
  const unit = Object.values(state.units)[0]!;
  expect(fogState(state, ctx, 0, tiles.D!)).toBe('unexplored');
  expect([...reachable(state, ctx, unit.id)]).toEqual([[tiles.C!, 0]]);
  const result = applyCommand(
    state,
    {
      type: 'MoveUnit',
      civ: 0,
      unit: unit.id,
      path: [tiles.B!, tiles.C!],
    },
    ctx,
  );
  expect(result.ok && result.events).toContainEqual(
    expect.objectContaining({
      type: 'UnitMoved',
      path: [tiles.B, tiles.C],
    }),
  );
  expect(fogState(state, ctx, 0, tiles.D!)).toBe('visible');
  expectInvariants(state, ctx);
});
