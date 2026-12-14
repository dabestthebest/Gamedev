import { expect, test } from 'vitest';
import { planCivTurn } from '#ai/plan.ts';
import { initialMemory } from '#ai/posture.ts';
import { attackWithTactics, planCamp, positionWithTactics } from '#ai/tactics.ts';
import { aiView } from '#ai/view.ts';
import {
  applyCommand,
  createContext,
  predict,
  publicAvailableMoments,
  rebuildVisibility,
  validateCommand,
} from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

function siegeFixture(type: 'unit.catapult' | 'unit.warrior', rules = testRuleset()) {
  const { state, ctx, tiles, units } = makeState(['gAg.g.g.gSg.g.g.gTgWg.'], {
    rules,
    activeCiv: 1,
    units: {
      A: { owner: 1, type: 'unit.settler' },
      S: { owner: 0, type: 'unit.settler' },
      T: { owner: 0, type: 'unit.settler' },
      W: { owner: 1, type },
    },
  });
  for (const [label, civ] of [
    ['A', 1],
    ['S', 0],
    ['T', 0],
  ] as const) {
    state.meta.activeCiv = civ;
    const result = applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx);
    if (!result.ok) throw new Error(result.reason);
  }
  state.meta.activeCiv = 1;
  state.meta.phase = 'ai';
  const pair = addPair(state, '0:1');
  pair.met = 1;
  pair.status = 'war';
  pair.war = {
    since: 1,
    aggressor: 1,
    casusBelli: 'casus.surprise',
    points: {},
    cities: {},
    lastCityChangeTurn: 1,
    lastCombatTurn: null,
    lastKillTurn: null,
    jointPartners: {},
    separatePeaceAfter: null,
  };
  initialVisibility(state, ctx);
  const city = state.cities[state.map.tiles[tiles.T!]!.city!]!;
  const attack = () =>
    attackWithTactics(
      state,
      ctx,
      1,
      aiView(state, 1, ctx),
      (command) => !!command && applyCommand(state, command, ctx).ok,
    );
  return { state, ctx, city, unit: state.units[units.W!]!, attack };
}

test('WP-123d-AC1 AI-580: scored attacks bombard a vulnerable city without a kill target', () => {
  const { state, ctx, city, unit, attack } = siegeFixture('unit.catapult');
  const hp = city.hp;
  expect(
    validateCommand(state, { type: 'RangedAttack', civ: 1, unit: unit.id, target: city.tile }, ctx)
      .ok,
  ).toBe(true);
  expect(attack().has(unit.id)).toBe(true);
  expect(city.hp).toBeLessThan(hp);
});

test('WP-123d-AC1 AI-570: a gathering Archer can finish an enemy without leaving the rally', () => {
  const { state, ctx, units, tiles } = makeState(['gRgAgWg.'], {
    units: {
      A: { owner: 0, type: 'unit.archer' },
      W: { owner: 3, type: 'unit.warrior', hp: 1 },
    },
  });
  const memory = initialMemory(state.meta.turn);
  memory.operation = {
    kind: 'siege',
    stage: 'gather',
    target: 1,
    targetCity: null,
    units: [units.A!],
    rally: tiles.R!,
    started: state.meta.turn,
    startPower: 0,
    lastProgressTurn: state.meta.turn,
  };
  const shot = { type: 'RangedAttack', civ: 0, unit: units.A!, target: tiles.W! } as const;
  expect(predict(state, ctx, shot)?.kill).toBe('certain');
  const acted = attackWithTactics(
    state,
    ctx,
    0,
    aiView(state, 0, ctx, memory),
    (command) => !!command && applyCommand(state, command, ctx).ok,
  );
  expect(acted.has(units.A!)).toBe(true);
  expect(state.units[units.W!]).toBeUndefined();
  expect(state.units[units.A!]!.tile).toBe(tiles.A);
});

test('WP-123d-AC1 AI-550: a major AI resolves capture choices', () => {
  const { state, ctx, city, unit } = siegeFixture('unit.warrior');
  city.hp = 0;
  unit.tile = city.tile + 1;
  initialVisibility(state, ctx);
  const check = validateCommand(
    state,
    { type: 'MeleeAttack', civ: 1, unit: unit.id, target: city.tile },
    ctx,
  );
  if (!check.ok) throw new Error(check.reason);
  const queue = {
    type: 'SetQueue',
    civ: 1,
    city: city.id,
    items: [{ kind: 'unit', id: 'unit.warrior' }],
    repeat: false,
  } as const;
  const captured = structuredClone(state);
  const scratch = createContext(ctx.rules);
  rebuildVisibility(captured, scratch);
  expect(
    applyCommand(
      captured,
      { type: 'MeleeAttack', civ: 1, unit: unit.id, target: city.tile },
      scratch,
    ).ok,
  ).toBe(true);
  expect(captured.cities[city.id]!.captureChoice?.options).toEqual(['keep', 'raze']);
  expect(validateCommand(captured, { ...queue, items: [...queue.items] }, scratch)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_CAPTURE_PENDING',
  });
  const commands = planCivTurn(state, 1, ctx);
  expect(commands.map(({ type }) => type)).toContain('MeleeAttack');
  expect(city.owner).toBe(1);
  expect(commands).toContainEqual({
    type: 'ResolveCapture',
    civ: 1,
    city: city.id,
    choice: 'keep',
  });
  expect(city.captureChoice).toBeNull();
});

test('WP-123d-AC1 AI-580: attacks an empty Encampment that blocks movement', () => {
  const { state, ctx, city, unit, attack } = siegeFixture('unit.warrior');
  const tile = city.tile + 2;
  unit.tile = city.tile + 1;
  initialVisibility(state, ctx);
  state.map.tiles[tile]!.owner = 0;
  const district = (state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.encampment',
    builtAs: 'dist.encampment',
    complete: true,
    progress: 0,
    cost: 0,
    hp: 1,
    pillaged: false,
    strikeTurn: null,
    buildings: [],
  });
  expect(
    validateCommand(state, { type: 'MoveUnit', civ: 1, unit: unit.id, path: [tile] }, ctx),
  ).toMatchObject({
    ok: false,
    reason: 'ERR_MOVEMENT_OCCUPIED',
  });
  expect(
    validateCommand(state, { type: 'MeleeAttack', civ: 1, unit: unit.id, target: tile }, ctx).ok,
  ).toBe(true);
  expect(attack().has(unit.id)).toBe(true);
  expect(district.pillaged).toBe(true);
});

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

test('WP-123d-AC2 AI-610: idle pillaging requires loot or denied yield', () => {
  const rules = withRules(testRuleset(), { 'improvements.json': { 'imp.farm': { loot: false } } });
  const { state, ctx, unit, city } = siegeFixture('unit.warrior', rules);
  const ground = state.map.tiles[unit.tile]!;
  const memory = initialMemory(1);
  const pillage: Command = { type: 'Pillage', civ: 1, tile: unit.tile, unit: unit.id };
  ground.city = city.id;
  ground.owner = city.owner;
  const act = () =>
    positionWithTactics(
      state,
      ctx,
      1,
      aiView(state, 1, ctx, memory),
      memory.numbers,
      new Map(),
      new Set(),
      (command) => command?.type === 'Pillage' && applyCommand(state, command, ctx).ok,
    );
  ground.improvement = 'imp.fort';
  expect(validateCommand(state, pillage, ctx).ok).toBe(true);
  act();
  expect(ground.pillaged).toBe(false);
  ground.improvement = 'imp.farm';
  act();
  expect(ground.pillaged).toBe(true);
});

test('WP-123d-AC3 AI-615 scenario 30: a guarded camp prices sequential predictions and commits ranged first', () => {
  const { state, ctx, tiles, units } = makeState(['gCgIg.gAgSgBg.'], {
    turn: 40,
    units: {
      C: { owner: 0, type: 'unit.settler' },
      A: { owner: 0, type: 'unit.archer' },
      S: { owner: 0, type: 'unit.swordsman' },
      B: { owner: 3, type: 'unit.warrior' },
    },
    tiles: { I: { resource: 'res.iron', improvement: 'imp.mine', relief: 'hills' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  state.map.tiles[tiles.I!]!.owner = 0;
  state.tech.civs[0] = {
    known: ['tech.bronze_working', 'tech.iron_working'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const guard = state.units[units.B!]!;
  state.eras.world = 'era.classical';
  state.eras.civs[0] = initialEra(ctx.rules);
  guard.fortifyTurns = 1;
  state.world.camps[guard.tile] = {
    tile: guard.tile,
    created: 1,
    nextSpawnTurn: 50,
    spawns: 0,
    guard: guard.id,
  };
  const shot = predict(state, ctx, {
    type: 'RangedAttack',
    civ: 0,
    unit: units.A!,
    target: guard.tile,
  })!;
  expect(shot.strength.defender.total).toBe(24);
  expect(shot.expected.defender.hpAfter).toBe(69);
  const wounded = { ...state, units: { ...state.units, [guard.id]: { ...guard, hp: 69 } } };
  const hit = predict(wounded, ctx, {
    type: 'MeleeAttack',
    civ: 0,
    unit: units.S!,
    target: guard.tile,
  })!;
  expect(hit.expected.defender.damage).toBe(53);
  expect(hit.expected.attacker.damage).toBe(17);
  expect(Math.floor((70 * 4 * hit.expected.attacker.damage) / 100)).toBe(47);
  const memory = initialMemory(40);
  const view = aiView(state, 0, ctx, memory);
  expect(view.automation.knownCamps()).toEqual([{ tile: guard.tile, guard }]);
  expect(publicAvailableMoments(state, ctx, 0)).toContainEqual(
    expect.objectContaining({ id: 'moment.camp_destroyed', score: 2 }),
  );
  expect([...planCamp(state, ctx, 0, view, memory.numbers)]).toEqual([
    [units.A, guard.tile],
    [units.S, guard.tile],
  ]);
  expect(memory.numbers.campTarget).toBe(guard.tile);
  expect(guard.hp).toBe(100);
});
