import { expect, test } from 'vitest';
import { advisorWarnings } from '#client/state/advisor.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';
import type { GameState } from '#rules/api.ts';

test('WP-160 UI-940: visible reachable hostiles contribute cumulative lethal damage', () => {
  const { state, ctx, units, tiles } = makeState(['gBg.gAgC'], {
    units: {
      A: { owner: 0, type: 'unit.warrior', hp: 40 },
      B: { owner: 1, type: 'unit.warrior' },
      C: { owner: 2, type: 'unit.warrior' },
    },
  });
  const pair = addPair(state, pairKey(0, 1));
  const warnings = () =>
    advisorWarnings(state, ctx, 0, true).filter(({ id }) => id === 'unitInDanger');
  ctx.cache.visible.set(0, new Set([tiles.A!, 1, tiles.B!, tiles.C!]));
  expect(warnings()).toEqual([]);
  pair.status = 'war';
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}`, important: true }]);
  ctx.cache.visible.get(0)?.delete(tiles.C!);
  expect(warnings()).toEqual([]);
  state.units[units.A!]!.hp = 20;
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
  ctx.cache.visible.get(0)?.delete(1);
  expect(warnings()).toEqual([]);
});

test('WP-160: threats can cross last-seen terrain without revealing hidden changes', () => {
  const { state, ctx, units, tiles } = makeState(['gBgwgA'], {
    units: {
      A: { owner: 0, type: 'unit.warrior', hp: 20 },
      B: { owner: 1, type: 'unit.warrior' },
    },
  });
  addPair(state, pairKey(0, 1)).status = 'war';
  const warnings = () =>
    advisorWarnings(state, ctx, 0, true).filter(({ id }) => id === 'unitInDanger');
  ctx.cache.visible.set(0, new Set([tiles.A!, tiles.B!]));
  expect(warnings()).toEqual([]);
  remember(state, 1);
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
  state.units[units.B! + 10] = { ...state.units[units.B!]!, id: units.B! + 10, tile: 1 };
  state.world.villages.push(1);
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
});

function remember(state: GameState, tile: number) {
  return (state.civs[0]!.seen[tile] = {
    turn: 1,
    feature: null,
    resource: null,
    improvement: null,
    pillaged: false,
    road: false,
    owner: null,
    city: null,
    cityNameKey: null,
    cityCustomName: null,
    cityPopulation: null,
    cityCapital: false,
    cityWalls: false,
    cityIndustrial: false,
    district: null,
    districtComplete: false,
    wonder: null,
    wonderComplete: false,
    camp: false,
    village: false,
  });
}

test('WP-160: a visible spotter enables a ranged shot from a fogged tile', () => {
  const { state, ctx, units, tiles } = makeState(['~B~F~.~.gA', ' m.m.m.gSg.'], {
    units: {
      A: { owner: 0, type: 'unit.warrior', hp: 20 },
      B: { owner: 1, type: 'unit.battleship', moves: 8 },
      S: { owner: 1, type: 'unit.settler' },
    },
  });
  addPair(state, pairKey(0, 1)).status = 'war';
  const warnings = () =>
    advisorWarnings(state, ctx, 0, true).filter(({ id }) => id === 'unitInDanger');
  ctx.cache.visible.set(0, new Set([tiles.A!, tiles.B!, tiles.S!, 2, 3]));
  ctx.cache.visible.set(1, new Set([tiles.A!]));
  remember(state, tiles.F!);
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
  ctx.cache.visible.get(0)!.delete(tiles.S!);
  expect(warnings()).toEqual([]);
});

test('WP-160: a remembered enemy border can reveal a ranged target', () => {
  const { state, ctx, units, tiles } = makeState(['~B~F~.~.gA', ' m.m.m.gTg.'], {
    units: {
      A: { owner: 0, type: 'unit.warrior', hp: 20 },
      B: { owner: 1, type: 'unit.battleship', moves: 8 },
    },
  });
  addPair(state, pairKey(0, 1)).status = 'war';
  const warnings = () =>
    advisorWarnings(state, ctx, 0, true).filter(({ id }) => id === 'unitInDanger');
  ctx.cache.visible.set(0, new Set([tiles.A!, tiles.B!, 2, 3]));
  ctx.cache.visible.set(1, new Set([tiles.A!]));
  remember(state, tiles.F!);
  state.map.tiles[tiles.T!]!.owner = 1;
  expect(warnings()).toEqual([]);
  state.civs[0]!.seen[tiles.T!] = { ...remember(state, tiles.T!), owner: 1 };
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
  state.map.tiles[tiles.T!]!.owner = null;
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
  ctx.cache.visible.get(0)!.add(tiles.T!);
  expect(warnings()).toEqual([]);
  state.map.tiles[tiles.T!]!.owner = 1;
  delete state.civs[0]!.seen[tiles.T!];
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
});

test.each(['dist.city_center', 'dist.encampment'] as const)(
  'WP-160: a threat can cross its own last-seen %s',
  (district) => {
    const { state, ctx, units, tiles } = makeState(['gBgFgA'], {
      units: {
        A: { owner: 0, type: 'unit.warrior', hp: 20 },
        B: { owner: 1, type: 'unit.warrior' },
      },
    });
    addPair(state, pairKey(0, 1)).status = 'war';
    const warnings = () =>
      advisorWarnings(state, ctx, 0, true).filter(({ id }) => id === 'unitInDanger');
    ctx.cache.visible.set(0, new Set([tiles.A!, tiles.B!]));
    const seen = remember(state, tiles.F!);
    Object.assign(seen, {
      owner: 0,
      district,
      cityPopulation: district === 'dist.city_center' ? 1 : null,
    });
    expect(warnings()).toEqual([]);
    state.civs[0]!.seen[tiles.F!] = { ...seen, owner: 1 };
    expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
  },
);
