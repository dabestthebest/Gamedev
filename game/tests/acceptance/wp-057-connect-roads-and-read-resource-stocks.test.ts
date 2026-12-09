import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, legalCommands, stepCost, tileYield } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { TechId } from '#rules/state/ids.ts';
import { repairImprovementAt } from '#rules/tiles/infrastructure.ts';
import { pillageImprovement } from '#rules/tiles/pillage.ts';
import { availableCopies, isSource, resourcesOf } from '#rules/tiles/resources.ts';
import { addRoad } from '#rules/tiles/roads.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function research(...known: TechId[]) {
  return {
    known,
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
}

test('WP-057-AC2 TILE-400 TILE-410 TILE-420 TILE-430: Horses on a City Center count only after reveal', () => {
  const { state, ctx, units, tiles } = makeState(['gSg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
    tiles: { S: { resource: 'res.horses' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  expect(state.map.tiles[tiles.S!]!.improvement).toBeNull();
  expect(resourcesOf(state, ctx, 0)['res.horses']).toBe(0);
  state.tech.civs[0] = research('tech.animal_husbandry');
  expect(isSource(state, ctx, tiles.S!, 0)).toBe(true);
  expect(resourcesOf(state, ctx, 0)['res.horses']).toBe(1);
  expect(resourcesOf(state, ctx, 1)['res.horses']).toBe(0);
  expectInvariants(state, ctx);
});

test('WP-057-AC1 WP-057-AC3 WP-057-AC7 TILE-440 TILE-450 TILE-460 TILE-470 TILE-945: providers adjust current sources and repairs restore yields', () => {
  const { state, ctx, units, tiles } = makeState(['gSgTgN'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const at = tiles.T!;
  const tile = state.map.tiles[at]!;
  Object.assign(tile, {
    resource: 'res.silk',
    improvement: 'imp.plantation',
    feature: 'feat.woods',
  });
  const copies = (resource: string, count: number) => ({
    effect: { kind: 'resource.copy', scope: 'civ' as const, params: { resource, count }, when: [] },
    source: { kind: 'system' as const, id: 'test-provider', civ: null, city: null },
  });
  ctx.providedEffects = (s, c, target) => {
    if (target.kind !== 'civ') return [];
    if (target.civ === 0) return [copies('res.silk', -1), copies('res.cinnamon', 1)];
    return isSource(s, c, at, 0) ? [copies('res.silk', 1)] : [];
  };
  expect(resourcesOf(state, ctx, 0)['res.silk']).toBe(1);
  expect(availableCopies(state, ctx, 0)).toMatchObject({ 'res.silk': 0, 'res.cinnamon': 1 });
  expect(availableCopies(state, ctx, 1)['res.silk']).toBe(1);
  tile.pillaged = true;
  expect(resourcesOf(state, ctx, 0)['res.silk']).toBe(0);
  expect(availableCopies(state, ctx, 0)['res.silk']).toBe(0);
  expect(availableCopies(state, ctx, 1)['res.silk']).toBe(0);
  expect(tileYield(state, ctx, at, 0)).toMatchObject({
    food: { total: 20 },
    production: { total: 10 },
    gold: { total: 0 },
    culture: { total: 10 },
  });
  const repair = (target: number, expected: boolean) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => {
        expect(repairImprovementAt(state, tx, target)).toBe(expected);
      },
      { logged: new Set(), depthMax: 4, deliver: true },
    );
  expect(repair(at, true)).toMatchObject([
    { type: 'ImprovementRepaired', tile: at, improvement: 'imp.plantation' },
    { type: 'TileChanged', tile: at, fields: ['pillaged'] },
  ]);
  expect(repair(at, false)).toEqual([]);
  expect(repair(tiles.N!, false)).toEqual([]);
  expect(tileYield(state, ctx, at, 0)).toMatchObject({ gold: { total: 20 } });
  expect(availableCopies(state, ctx, 1)['res.silk']).toBe(1);
  expectInvariants(state, ctx);
});

test('WP-057-AC4 WP-057-AC5 TILE-480 TILE-800 TILE-810 TILE-820 TILE-830 TILE-840 TILE-850: the Wheel connects roads without charges and the helper ignores water', () => {
  const { state, ctx, units, tiles } = makeState(['gSgBgH~C'], {
    units: { S: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.builder' } },
    tiles: { B: { relief: 'hills' }, H: { relief: 'hills' } },
  });
  const founded = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!founded.ok) throw new Error(founded.reason);
  expect(founded.events.map(({ type }) => type).slice(1, 4)).toEqual([
    'RoadBuilt',
    'TileChanged',
    'CityFounded',
  ]);
  const unit = state.units[units.B!]!;
  unit.charges = 3;
  const cmd = { type: 'BuildRoad', civ: 0, unit: unit.id } as const;
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TILES_TECH_REQUIRED',
  });
  state.tech.civs[0] = research('tech.the_wheel');
  expect(legalCommands(state, 0, ctx)).toContainEqual(cmd);
  const gold = state.civs[0]!.gold;
  expect(stepCost(state, ctx, unit.id, tiles.S!, tiles.B!)?.total).toBe(8);
  const result = applyCommand(state, cmd, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.slice(0, 2)).toMatchObject([
    { type: 'RoadBuilt', tile: tiles.B!, by: 'builder' },
    { type: 'TileChanged', tile: tiles.B!, fields: ['road'] },
  ]);
  expect(stepCost(state, ctx, unit.id, tiles.S!, tiles.B!)?.total).toBe(4);
  expect(stepCost(state, ctx, unit.id, tiles.B!, tiles.H!)?.total).toBe(8);
  expect(state.civs[0]!.gold).toBe(gold);
  expect(unit).toMatchObject({ charges: 3, moves: 0 });
  unit.moves = 8;
  expect(applyCommand(state, cmd, ctx)).toMatchObject({ ok: false, reason: 'ERR_TILES_HAS_ROAD' });
  unit.tile = tiles.S!;
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TILES_TILE_UNAVAILABLE',
  });
  unit.tile = tiles.B!;
  const events = transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      expect(addRoad(state, tx, tiles.C!, 'city')).toBe(false);
      expect(addRoad(state, tx, tiles.B!, 'city')).toBe(false);
    },
    { logged: new Set(), depthMax: 4, deliver: true },
  );
  expect(events).toEqual([]);
  expectInvariants(state, ctx);
});

test('WP-057-AC6 WP-057-AC7 TILE-900 TILE-910 TILE-920 TILE-930 TILE-940 TILE-950: Forts and non-major pillagers yield no loot, and work resumes after repair', () => {
  const { state, ctx, units, tiles } = makeState(['gSgBgCgD'], {
    civs: [{ civType: 'civ.rome', human: true }, { civType: 'civ.korea' }, { kind: 'cityState' }],
    units: { S: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.builder' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  const unit = state.units[units.B!]!;
  unit.charges = 2;
  const at = unit.tile;
  const fort = {
    type: 'BuildImprovement',
    civ: 0,
    unit: unit.id,
    improvement: 'imp.fort',
  } as const;
  state.tech.civs[0] = research('tech.machinery');
  state.tech.civs[1] = research('tech.machinery');
  const tile = state.map.tiles[at]!;
  Object.assign(tile, {
    feature: 'feat.woods',
    resource: 'res.silk',
    improvement: 'imp.plantation',
  });
  expect(applyCommand(state, fort, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TILES_RESOURCE_NEEDS',
  });
  tile.resource = null;
  expect(applyCommand(state, fort, ctx).ok).toBe(true);
  expect(tile).toMatchObject({ feature: 'feat.woods', improvement: 'imp.fort' });
  transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      expect(pillageImprovement(state, tx, at, 1)?.gold).toBe(0);
      expect(pillageImprovement(state, tx, at, 1)).toBeNull();
      for (const [target, civ] of [
        [tiles.C!, 2],
        [tiles.D!, state.civs.length - 1],
      ] as const) {
        Object.assign(state.map.tiles[target]!, { owner: 0, city, improvement: 'imp.farm' });
        expect(pillageImprovement(state, tx, target, civ)?.gold).toBe(0);
      }
    },
    { logged: new Set(), depthMax: 4, deliver: true },
  );
  unit.moves = 8;
  const result = applyCommand(state, { type: 'RepairImprovement', civ: 0, unit: unit.id }, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.slice(0, 2)).toMatchObject([
    { type: 'ImprovementRepaired', tile: at, improvement: 'imp.fort' },
    { type: 'TileChanged', tile: at, fields: ['pillaged'] },
  ]);
  expect(unit).toMatchObject({ moves: 0, charges: 1 });
  expect(tile.pillaged).toBe(false);
  expectInvariants(state, ctx);
});
