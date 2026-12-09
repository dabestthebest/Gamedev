import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState, legalCommands } from '#rules/api.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-074-AC2 DIST-660: a captured Encampment and its buildings are pillaged without changing ownership', () => {
  const { state, ctx, units, tiles } = makeState(['gSg.gE'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const tile = tiles.E!;
  state.map.tiles[tile]!.owner = 0;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.encampment',
    builtAs: 'dist.encampment',
    complete: true,
    progress: 750,
    cost: 750,
    hp: 0,
    pillaged: false,
    strikeTurn: null,
    buildings: [{ id: 'bld.barracks', builtAs: 'bld.barracks', pillaged: false, turn: 1 }],
  };
  processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_state, active) =>
        active.emit(
          { type: 'DistrictCaptured', tile, by: 3 },
          { tiles: [tile], civs: [0, 3], global: false },
        ),
    },
    {},
  );
  expect(state.districts.byTile[tile]).toMatchObject({
    city,
    hp: 0,
    pillaged: true,
    buildings: [{ id: 'bld.barracks', pillaged: true }],
  });
  expect(state.cities[city]!.owner).toBe(0);
  expect(state.map.tiles[tile]!.owner).toBe(0);
});

test('WP-074-AC2 DIST-630 UNIT-970 TILE-900 TILE-920: improvement pillage requires war, heals, and leaves the road', () => {
  const { state, ctx, units, tiles } = makeState(['gWgS'], {
    units: { W: { owner: 0, type: 'unit.warrior' }, S: { owner: 1, type: 'unit.settler' } },
  });
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  const tile = state.map.tiles[tiles.W!]!;
  Object.assign(tile, { improvement: 'imp.farm', road: true });
  const unit = state.units[units.W!]!;
  Object.assign(unit, { hp: 60, moves: 8, fortifyTurns: 1 });
  const cmd = { type: 'Pillage', unit: unit.id, tile: unit.tile, civ: 0 } as const;
  const before = hashState(state);
  expect(applyCommand(state, cmd, ctx)).toMatchObject({ ok: false, reason: 'ERR_DIST_NOT_AT_WAR' });
  expect(hashState(state)).toBe(before);
  state.diplomacy.pairs['0:1'] = {
    met: 1,
    status: 'war',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  };
  expect(legalCommands(state, 0, ctx)).toContainEqual(cmd);
  const gold = state.civs[0]!.gold;
  const result = applyCommand(state, cmd, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.find(({ type }) => type === 'Pillaged')).toMatchObject({
    target: 'improvement',
    id: 'imp.farm',
    healed: 25,
    loot: { gold: 200 },
  });
  expect(unit).toMatchObject({ hp: 85, moves: 0, fortifyTurns: 0, pillagedTurn: state.meta.turn });
  expect(state.civs[0]!.gold).toBe(gold + 200);
  expect(tile).toMatchObject({ improvement: 'imp.farm', road: true, pillaged: true });
  unit.moves = 8;
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_NOTHING_TO_PILLAGE',
  });
});
