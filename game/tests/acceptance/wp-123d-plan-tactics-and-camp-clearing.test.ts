import { expect, test } from 'vitest';
import { initialMemory } from '#ai/posture.ts';
import { attackWithTactics, planCamp, positionWithTactics } from '#ai/tactics.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-123d-AC1 AI-550 AI-570: ranged finishing attack commits before melee', () => {
  const { state, ctx, tiles, units } = makeState(['gAgBgC'], {
    units: {
      A: { owner: 0, type: 'unit.archer' },
      B: { owner: 0, type: 'unit.warrior' },
      C: { owner: 3, type: 'unit.warrior', hp: 20 },
    },
  });
  ctx.cache.visible.set(0, new Set([0, 1, 2]));
  const commands: Command[] = [];
  attackWithTactics(state, ctx, 0, aiView(state, 0, ctx), (command) => {
    if (!command || !applyCommand(state, command, ctx).ok) return false;
    commands.push(command);
    return true;
  });
  expect(commands).toEqual([{ type: 'RangedAttack', civ: 0, unit: units.A, target: tiles.C }]);
  expect(state.units[units.C!]).toBeUndefined();
});

test('WP-123d-AC2 AI-600: keep a resting unit stationary until healed', () => {
  const { state, ctx, units } = makeState(['gAgBg.g.'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.warrior', hp: 45 },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const memory = initialMemory(1);
  memory.numbers[`retreat.${units.B}`] = 1;
  const commands: Command[] = [];
  const position = () =>
    positionWithTactics(
      state,
      ctx,
      0,
      aiView(state, 0, ctx, memory),
      memory.numbers,
      new Map(),
      new Set(),
      (command) => {
        if (!command || !applyCommand(state, command, ctx).ok) return false;
        commands.push(command);
        return true;
      },
    );
  position();
  expect(commands).toEqual([]);
  state.units[units.B!]!.hp = 100;
  position();
  expect(commands).toEqual([{ type: 'MoveUnit', civ: 0, unit: units.B, path: [0] }]);
  expect(memory.numbers[`retreat.${units.B}`]).toBeUndefined();
});

test('WP-123d-AC3 AI-040 AI-615 scenario 30: known camps use visibility and memory', () => {
  const { state, ctx, tiles, units } = makeState(['gAgBgCgDgEg.'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.swordsman' },
      C: { owner: 0, type: 'unit.archer' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  for (const tile of [tiles.D!, tiles.E!])
    state.world.camps[tile] = { tile, created: 1, nextSpawnTurn: 30, spawns: 0, guard: null };
  const memory = initialMemory(1);
  const plan = () => planCamp(state, ctx, 0, aiView(state, 0, ctx, memory), memory.numbers);
  ctx.cache.visible.set(0, new Set([0, 1, 2, 3]));
  expect([...plan()]).toEqual([
    [units.C, tiles.D],
    [units.B, tiles.D],
  ]);
  expect(memory.numbers.campTarget).toBe(tiles.D);
  state.civs[0]!.seen[tiles.D!] = { ...state.civs[0]!.seen[tiles.D!]!, camp: true };
  ctx.cache.visible.set(0, new Set([0, 1, 2]));
  expect([...plan()]).toEqual([
    [units.C, tiles.D],
    [units.B, tiles.D],
  ]);
  state.civs[0]!.seen[tiles.D!]!.camp = false;
  expect([...plan()]).toEqual([]);
  expect(memory.numbers.campTarget).toBeUndefined();
});
