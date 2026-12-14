import { expect, test } from 'vitest';
import { planBarbarians } from '#ai/barbarians.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand, referenceUnitRoute } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function raid(fixture: ReturnType<typeof makeState>, civ: number) {
  const { state, ctx } = fixture;
  const commands: Command[] = [];
  planBarbarians(
    civ,
    () => aiView(state, civ, ctx),
    (command) => {
      if (!applyCommand(state, command, ctx).ok) return false;
      commands.push(command);
      return true;
    },
  );
  expectInvariants(state, ctx);
  return commands;
}

test('WP-124l-AC1 WP-124l-AC2 AI-890 AI-900 scenario 35: the raider attacks while the camp guard holds', () => {
  const civ = 3;
  const fixture = makeState(['gGgWgRg.'], {
    turn: 80,
    activeCiv: civ,
    units: {
      G: { owner: civ, type: 'unit.warrior' },
      R: { owner: civ, type: 'unit.archer' },
      W: { owner: 0, type: 'unit.warrior', hp: 10 },
    },
  });
  const { state, units, tiles } = fixture;
  const camp = tiles.G!;
  state.world.camps[camp] = {
    tile: camp,
    created: 70,
    guard: units.G!,
    nextSpawnTurn: 84,
    spawns: 0,
  };
  state.world.homes[units.R!] = { kind: 'camp', tile: camp };
  expect(raid(fixture, civ)).toEqual([
    { type: 'RangedAttack', civ, unit: units.R, target: tiles.W },
  ]);
});

test('WP-124l-AC2 AI-900 scenario 17: a wounded raider pillages instead of attacking', () => {
  const civ = 3;
  const fixture = makeState(['gCg.g.gRgWg.g.'], {
    turn: 80,
    units: {
      C: { owner: 0, type: 'unit.settler' },
      W: { owner: 0, type: 'unit.warrior', hp: 10 },
      R: { owner: civ, type: 'unit.warrior', hp: 40 },
    },
  });
  const { state, ctx, tiles, units } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const farm = state.map.tiles[tiles.R!]!;
  farm.owner = 0;
  farm.city = state.civs[0]!.capital;
  farm.improvement = 'imp.farm';
  state.meta.activeCiv = civ;
  initialVisibility(state, ctx);
  expect(raid(fixture, civ)).toEqual([{ type: 'Pillage', civ, unit: units.R, tile: tiles.R }]);
  expect(state.units[units.R!]!.hp).toBe(65);
  expect(state.map.tiles[tiles.R!]!.pillaged).toBe(true);
});

test.each([false, true])(
  'WP-124l-AC3 AI-910: a raider with home %s enters an empty camp and takes over as guard',
  (hasHome) => {
    const civ = 3;
    const fixture = makeState(['gCg.gRg.'], {
      turn: 80,
      activeCiv: civ,
      units: { R: { owner: civ, type: 'unit.warrior' } },
    });
    const { state, units, tiles } = fixture;
    const tile = tiles.C!;
    state.world.camps[tile] = { tile, created: 70, guard: null, nextSpawnTurn: 84, spawns: 0 };
    if (hasHome) state.world.homes[units.R!] = { kind: 'camp', tile };
    expect(raid(fixture, civ)).toEqual([{ type: 'MoveUnit', civ, unit: units.R, path: [1, tile] }]);
    expect(state.world.camps[tile]?.guard).toBe(units.R);
    expect(state.world.homes[units.R!]).toBeUndefined();
  },
);

test('WP-124l-AC3 AI-910: a raider ignores a target outside its home leash', () => {
  const civ = 3;
  const fixture = makeState(['gCg.g.g.g.g.gRgW'], {
    turn: 80,
    activeCiv: civ,
    units: {
      R: { owner: civ, type: 'unit.archer' },
      W: { owner: 0, type: 'unit.warrior', hp: 10 },
    },
  });
  const { state, units, tiles } = fixture;
  const tile = tiles.C!;
  state.world.camps[tile] = { tile, created: 70, guard: null, nextSpawnTurn: 84, spawns: 0 };
  state.world.homes[units.R!] = { kind: 'camp', tile };
  expect(raid(fixture, civ)).toEqual([{ type: 'MoveUnit', civ, unit: units.R, path: [5, 4] }]);
});

test('WP-124l-AC3 AI-910: a wounded raider takes the slower route inside its home leash', () => {
  const civ = 3;
  const fixture = makeState(
    ['g.g.g.g.g.g.g.', ' g.m.m.m.m.m.g.', 'gCm.m.m.m.m.gR', ' G.G.G.G.G.G.m.'],
    {
      turn: 80,
      activeCiv: civ,
      units: { R: { owner: civ, type: 'unit.warrior', hp: 40 } },
    },
  );
  const { state, ctx, tiles, units } = fixture;
  const tile = tiles.C!;
  state.world.camps[tile] = { tile, created: 70, guard: null, nextSpawnTurn: 84, spawns: 0 };
  state.world.homes[units.R!] = { kind: 'camp', tile };
  for (const [index] of state.map.tiles.entries()) ctx.cache.visible.get(civ)!.add(index);
  expect(
    referenceUnitRoute(state, ctx, civ, 'unit.warrior', tiles.R!, [tile], {
      maxTurns: 28,
      unitId: units.R!,
      landOnly: true,
    })
      ?.path.filter(({ turn }) => turn === 1)
      .map(({ tile }) => tile),
  ).toEqual([13, 6]);
  expect(raid(fixture, civ)).toEqual([{ type: 'MoveUnit', civ, unit: units.R, path: [26] }]);
});

test('WP-124l-AC3 AI-910: a homeless raider heads toward an empty camp beyond one leash', () => {
  const civ = 3;
  const fixture = makeState(['gRg.g.g.g.g.g.g.gCg.'], {
    turn: 80,
    activeCiv: civ,
    units: { R: { owner: civ, type: 'unit.warrior', hp: 40 } },
  });
  const { state, tiles, units } = fixture;
  const tile = tiles.C!;
  state.world.camps[tile] = { tile, created: 70, guard: null, nextSpawnTurn: 84, spawns: 0 };
  expect(state.world.homes[units.R!]).toBeUndefined();
  expect(raid(fixture, civ)).toEqual([{ type: 'MoveUnit', civ, unit: units.R, path: [1, 2] }]);
});
