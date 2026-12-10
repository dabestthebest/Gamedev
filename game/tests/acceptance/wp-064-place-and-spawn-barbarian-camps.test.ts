import { expect, test } from 'vitest';
import { int } from '#core/rng.ts';
import { applyCommand, predict } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { isLegalCampSite } from '#rules/visibility/selectors.ts';
import world from '#rules/world/system.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-064-AC1 WORLD-010: Barbarians have a registered non-civilization owner', () => {
  const rules = testRuleset();
  expect(rules.order.faction).toEqual(['faction.barbarian']);
  expect(rules.records['faction.barbarian']).toEqual({ id: 'faction.barbarian' });
});

test('WP-064-AC4 WORLD-130 UNIT-490 UNIT-990: a camp guard fortifies after a full turn', () => {
  const { state, ctx, tiles, units } = makeState(['gAgBg.'], {
    turn: 10,
    activeCiv: 1,
    units: {
      A: { owner: 0, type: 'unit.warrior' },
      B: { owner: 3, type: 'unit.warrior' },
    },
  });
  const guard = state.units[units.B!]!;
  guard.createdTurn = 10;
  guard.order = { kind: 'fortify' };
  state.world.nextCampTurn = 18;
  state.world.camps[tiles.B!] = {
    tile: tiles.B!,
    created: 10,
    nextSpawnTurn: 14,
    spawns: 0,
    guard: guard.id,
  };
  const end = (civ: number) => {
    expect(applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx).ok).toBe(true);
  };
  const defense = () =>
    predict(state, ctx, {
      type: 'MeleeAttack',
      civ: 0,
      unit: units.A!,
      target: tiles.B!,
    })?.strength.defender.total;
  end(1);
  end(2);
  end(3);
  expect(guard.fortifyTurns).toBe(0);
  expect(defense()).toBe(20);
  end(0);
  end(1);
  end(2);
  end(3);
  expect(defense()).toBe(24);
  expect(guard.fortifyTurns).toBe(1);
});

test('WP-064-AC2 MAP-870: camp sites exclude unseen resources, visible land and active camp blocks', () => {
  const { state, ctx, tiles } = makeState(['gAg.g.g.gBg.g.g.g.gCg.~.~D'], { turn: 10 });
  const at = tiles.A!;
  const candidate = state.map.tiles[at]!;
  const legal = () => isLegalCampSite(state, ctx, at);
  expect(legal()).toBe(true);
  expect(isLegalCampSite(state, ctx, tiles.D!)).toBe(false);
  candidate.resource = 'res.iron';
  expect(legal()).toBe(false);
  candidate.resource = null;
  state.world.campBlocks[tiles.B!] = 10;
  expect(legal()).toBe(false);
  state.world.campBlocks[tiles.B!] = 9;
  state.world.campBlocks[tiles.C!] = 10;
  expect(legal()).toBe(true);
  ctx.cache.visible.set(1, new Set([at]));
  expect(legal()).toBe(false);
  state.civs[1]!.alive = false;
  expect(legal()).toBe(true);
});

test('WP-064-AC1 WP-064-AC4 WP-064-AC5 WORLD-110 WORLD-130 WORLD-200: seeded guard and raider', () => {
  const { state, ctx } = makeState(['g.'.repeat(40)], { seed: 'first-camp', turn: 9 });
  state.world.nextCampTurn = 10;
  const rng = structuredClone(state.meta.rng.barbarians);
  const run = () =>
    transact(state, ctx, [world], (tx) => world.roundSteps.barbarians(state, tx), {
      logged: new Set(),
      depthMax: 8,
      deliver: true,
    });
  expect(run()).toEqual([]);
  expect(state.meta.rng.barbarians).toEqual(rng);
  state.meta.turn = 10;
  const site = int(rng, 0, 39);
  expect(run().map((e) => e.type)).toEqual(['UnitCreated', 'TileChanged', 'CampCreated']);
  const camp = state.world.camps[site]!;
  expect(camp).toMatchObject({ tile: site, created: 10, nextSpawnTurn: 14, spawns: 0 });
  expect(state.units[camp.guard!]).toMatchObject({
    order: { kind: 'fortify' },
    type: 'unit.warrior',
    moves: 0,
  });
  expect(state.map.tiles[site]?.improvement).toBeNull();
  expect(state.world.nextCampTurn).toBe(18);
  expect(state.world.homes).toEqual({});
  state.meta.turn = 14;
  const event = run().find((e) => e.type === 'UnitCreated');
  expect(event).toMatchObject({
    unitType: 'unit.warrior',
    tile: Math.min(...neighbours(state, site)),
    cause: 'spawned',
  });
  expect(state.world.homes[event!.unit]).toEqual({ kind: 'camp', tile: site });
  expect(camp.nextSpawnTurn).toBe(24 + int(rng, 0, 2));
  expect(state.meta.rng.barbarians).toEqual(rng);
  expect(state.world.spawnCount).toBe(1);
});
