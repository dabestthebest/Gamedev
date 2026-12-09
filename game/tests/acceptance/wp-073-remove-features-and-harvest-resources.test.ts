import { expect, test } from 'vitest';
import { applyCommand, chopAmount, hashState, legalCommands, tileYield } from '#rules/api.ts';
import type { TechId } from '#rules/state/ids.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function setup(water = false, ...known: TechId[]) {
  const { state, ctx, units, tiles } = makeState(['gSgB'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.builder', embarked: water },
    },
    tiles: { B: { terrain: water ? 'ter.coast' : 'ter.plains' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const at = tiles.B!;
  const tile = state.map.tiles[at]!;
  const unit = state.units[units.B!]!;
  Object.assign(tile, { owner: city.owner, city: city.id });
  state.tech.civs[0] = {
    known,
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  return { state, ctx, city, at, tile, unit };
}

test('WP-073-AC1 WP-073-AC2 WP-073-AC3 WP-073-AC4 WP-073-AC6 TILE-700 TILE-710 TILE-720 TILE-730 TILE-740: Woods feeds the current project and clears its Lumber Mill', () => {
  function run() {
    const { state, ctx, city, at, tile, unit } = setup(false, 'tech.mining', 'tech.iron_working');
    tile.feature = 'feat.woods';
    tile.improvement = 'imp.lumber_mill';
    unit.charges = 2;
    city.queue = [{ kind: 'project', id: 'proj.utopia' }];
    city.progress['project:proj.utopia'] = 1000;
    expect(tileYield(state, ctx, at, 0)).toMatchObject({
      food: { total: 10 },
      production: { total: 40 },
    });
    expect(chopAmount(state, ctx, 0, at).production).toBe(350);
    const cmd = { type: 'RemoveFeature', civ: 0, unit: unit.id } as const;
    expect(legalCommands(state, 0, ctx)).toContainEqual(cmd);
    const result = applyCommand(state, cmd, ctx);
    if (!result.ok) throw new Error(result.reason);
    expect(result.events.slice(0, 2)).toMatchObject([
      { type: 'FeatureRemoved', tile: at, city: city.id, gained: { production: 350 } },
      { type: 'TileChanged', tile: at, fields: ['feature', 'improvement'] },
    ]);
    expect(city.progress['project:proj.utopia']).toBe(1350);
    expect(city.overflow).toBe(0);
    expect(tile).toMatchObject({ feature: null, improvement: null });
    expect(tileYield(state, ctx, at, 0)).toMatchObject({
      food: { total: 10 },
      production: { total: 10 },
    });
    expect(unit).toMatchObject({ moves: 0, charges: 1 });
    expectInvariants(state, ctx);
    return hashState(state);
  }
  expect(run()).toBe(run());
});

test('WP-073-AC2 TILE-710 TILE-730 CITY-680: a Medieval chop adds exactly 450 to the current project', () => {
  const { state, ctx, city, tile, unit } = setup(false, 'tech.mining', 'tech.machinery');
  tile.feature = 'feat.woods';
  city.queue = [{ kind: 'project', id: 'proj.utopia' }];
  city.progress['project:proj.utopia'] = 1000;
  expect(applyCommand(state, { type: 'RemoveFeature', civ: 0, unit: unit.id }, ctx).ok).toBe(true);
  expect(city.progress['project:proj.utopia']).toBe(1450);
  expect(city.overflow).toBe(0);
  expectInvariants(state, ctx);
});

test('WP-073-AC3 WP-073-AC5 TILE-630 TILE-750 TILE-760 TILE-770: embarked Fish harvest pays lump food, not Pearls', () => {
  const { state, ctx, city, tile, unit } = setup(true, 'tech.sailing', 'tech.iron_working');
  const cmd = { type: 'HarvestResource', civ: 0, unit: unit.id } as const;
  tile.resource = 'res.pearls';
  const before = hashState(state);
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TILES_NOT_HARVESTABLE',
  });
  expect(hashState(state)).toBe(before);
  tile.resource = 'res.fish';
  tile.improvement = 'imp.fishing_boats';
  unit.charges = 3;
  const food = city.food;
  const result = applyCommand(state, cmd, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.slice(0, 2)).toMatchObject([
    { type: 'ResourceHarvested', resource: 'res.fish', city: city.id, gained: { food: 350 } },
    { type: 'TileChanged', fields: ['resource', 'improvement'] },
  ]);
  expect(tile).toMatchObject({ resource: null, improvement: null, pillaged: false });
  expect(city).toMatchObject({ food: food + 350, population: 1 });
  expect(unit).toMatchObject({ moves: 0, charges: 2 });
  expectInvariants(state, ctx);
});

test('WP-073-AC2 WP-073-AC5 TILE-660 TILE-700 TILE-720: rainforest requires Bronze Working and splits tenths exactly', () => {
  const { state, ctx, city, tile, unit } = setup(false, 'tech.iron_working');
  tile.feature = 'feat.rainforest';
  unit.charges = 1;
  const cmd = { type: 'RemoveFeature', civ: 0, unit: unit.id } as const;
  expect(applyCommand(state, cmd, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_TILES_TECH_REQUIRED',
    params: { tech: 'tech.bronze_working' },
  });
  state.tech.civs[0]!.known.push('tech.bronze_working');
  const result = applyCommand(state, cmd, ctx);
  if (!result.ok) throw new Error(result.reason);
  expect(result.events.slice(0, 3)).toMatchObject([
    { type: 'FeatureRemoved', gained: { food: 175, production: 175 } },
    { type: 'TileChanged', fields: ['feature'] },
    { type: 'UnitRemoved', unit: unit.id, cause: 'consumed' },
  ]);
  expect(city).toMatchObject({ food: 175, overflow: 175 });
  expectInvariants(state, ctx);
});
