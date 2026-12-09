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

test('WP-033-AC4 UNIT-180 UNIT-270 UNIT-280 UNIT-290: a standing Encampment locks movement; its defeated tile can be occupied', () => {
  const { state, ctx, tiles, units } = makeState(['gSg.gEgAgW'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      W: { owner: 3, type: 'unit.warrior' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.E!;
  state.map.tiles[tile]!.owner = 0;
  const district = (state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.encampment',
    builtAs: 'dist.encampment',
    complete: true,
    progress: 750,
    cost: 750,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    buildings: [],
  });
  state.meta.activeCiv = 3;
  const unit = state.units[units.W!]!;
  const move = (...path: number[]) =>
    applyCommand(state, { type: 'MoveUnit', civ: 3, unit: unit.id, path }, ctx);
  expect(move(tiles.A!, tile).ok).toBe(true);
  expect(unit).toMatchObject({ tile: tiles.A, moves: 4, movementLocked: true });
  expect(move(tile)).toMatchObject({ ok: false, reason: 'ERR_MOVEMENT_LOCKED' });
  unit.movementLocked = false;
  expect(move(tile)).toMatchObject({ ok: false, reason: 'ERR_MOVEMENT_OCCUPIED' });
  district.hp = 0;
  const result = move(tile);
  expect(result.ok && result.events).toContainEqual(
    expect.objectContaining({ type: 'DistrictCaptured', tile, by: 3 }),
  );
  expect(unit.tile).toBe(tile);
  expect(district.pillaged).toBe(true);
  expect(state.map.tiles[tile]!.owner).toBe(0);
});

test('WP-033-AC2 UNIT-220 UNIT-760: military movement captures lone enemy civilians without stopping', () => {
  const { state, ctx, tiles, units } = makeState(['gWgBgD'], {
    units: {
      W: { owner: 0, type: 'unit.warrior' },
      B: { owner: 3, type: 'unit.builder' },
    },
  });
  const builder = state.units[units.B!]!;
  builder.order = { kind: 'sleep', turn: 1 };
  builder.charges = 2;
  const path = [tiles.B!, tiles.D!];
  expect(reachable(state, ctx, units.W!).get(tiles.D!)).toBe(0);
  const result = applyCommand(state, { type: 'MoveUnit', civ: 0, unit: units.W!, path }, ctx);
  expect(result.ok && result.events).toEqual(
    expect.arrayContaining([
      expect.objectContaining({
        type: 'UnitCaptured',
        unit: units.B,
        from: 3,
        to: 0,
        tile: tiles.B,
      }),
      expect.objectContaining({ type: 'UnitMoved', unit: units.W, path }),
    ]),
  );
  expect(builder).toMatchObject({ owner: 0, tile: tiles.B, moves: 0, order: null, charges: 2 });
  expect(state.units[units.W!]!.tile).toBe(tiles.D);
  expectInvariants(state, ctx);
});
