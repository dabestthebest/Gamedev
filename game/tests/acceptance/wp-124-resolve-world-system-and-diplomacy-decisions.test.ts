import { expect, test } from 'vitest';
import { planCivTurn } from '#ai/plan.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-124-AC7 AI-890 AI-900: the raider attacks a vulnerable enemy while the guard stays put', () => {
  const { state, ctx, tiles, units } = makeState(['gGgAg.gRgB'], {
    activeCiv: 3,
    turn: 22,
    units: {
      G: { owner: 3, type: 'unit.warrior' },
      A: { owner: 0, type: 'unit.warrior', hp: 10 },
      R: { owner: 3, type: 'unit.swordsman' },
      B: { owner: 0, type: 'unit.warrior', hp: 25 },
    },
  });
  const tile = tiles.G!;
  state.world.camps[tile] = { tile, created: 18, guard: units.G!, nextSpawnTurn: 30, spawns: 1 };
  state.world.homes[units.R!] = { kind: 'camp', tile };
  const commands = planCivTurn(state, 3, ctx);
  expect(commands.filter(({ type }) => type === 'MeleeAttack')).toEqual([
    { type: 'MeleeAttack', civ: 3, unit: units.R, target: tiles.B },
  ]);
  expect(commands.some((cmd) => 'unit' in cmd && cmd.unit === units.G)).toBe(false);
  expect(state.units[units.B!]).toBeUndefined();
  expect(state.units[units.G!]?.tile).toBe(tile);
  expect(commands.at(-1)?.type).toBe('EndTurn');
  expect(state.meta).toMatchObject({ turn: 23, activeCiv: 0 });
});
