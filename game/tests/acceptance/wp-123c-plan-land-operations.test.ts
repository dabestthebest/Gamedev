import { expect, test } from 'vitest';
import { moveLandOperation, planLandOperation } from '#ai/operations.ts';
import { initialMemory, warAction } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand, referenceUnitRoute } from '#rules/api.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

function gathered() {
  const scenario = fixture();
  const { state, ctx, units, city, memory } = scenario;
  city.hp = 8;
  planLandOperation(state, ctx, 1, memory, 0);
  state.meta.turn++;
  state.units[units.E!]!.tile = 20;
  state.units[units.F!]!.tile = 21;
  return scenario;
}

test('WP-123c-AC3 AI-520: an unreachable unit does not freeze reachable units', () => {
  const { state, ctx, units, city, memory } = gathered();
  const pair = addPair(state, '0:1');
  pair.status = 'war';
  pair.war = {
    since: 80,
    aggressor: 1,
    casusBelli: 'casus.surprise',
    points: {},
    cities: {},
    lastCityChangeTurn: 80,
    lastCombatTurn: null,
    lastKillTurn: null,
    jointPartners: {},
    separatePeaceAfter: null,
  };
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory.operation?.stage).toBe('march');
  state.units[units.B!]!.tile = 0;
  for (const tile of [1, 10]) state.map.tiles[tile]!.relief = 'mountain';
  expect(
    referenceUnitRoute(state, ctx, 1, 'unit.warrior', 0, [6, 7, 16, 17, 18, 27, 28, 29], {
      maxTurns: 12,
      landOnly: true,
    }),
  ).toBeNull();
  expect(memory.numbers['operation.tile']).toBe(city.tile);
  const moved: number[] = [];
  moveLandOperation(state, ctx, 1, memory, (cmd) => {
    if (cmd?.type !== 'MoveUnit' || !applyCommand(state, cmd, ctx).ok) return false;
    moved.push(cmd.unit);
    return true;
  });
  expect(moved.length).toBeGreaterThan(0);
  expect(moved).not.toContain(units.B);
});

test('WP-123c-AC2 AI-510: a declaration delayed by diplomacy requires a fresh passing forecast', () => {
  const { state, ctx, city, memory, units } = gathered();
  addPair(state, '0:1').met = 72;
  memory.plannedWar = { target: 0, reason: 'AI_REASON_HOSTILITY', declareTurn: 82 };
  memory.motivation[0] = 100;
  const previous = structuredClone(memory);
  const action = () => {
    const view = aiView(state, 1, ctx).strategy();
    const rival = view.rivals.find(({ id }) => id === 0)!;
    expect(rival.reachable).toBe(true);
    return warAction(
      {
        ...view,
        rivals: [{ ...rival, warned: 72, band: 'hostile' }],
      },
      memory,
      previous,
    );
  };
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory.operation?.stage).toBe('march');
  expect(action()).toBeUndefined();
  state.meta.turn = 82;
  city.hp = 200;
  city.wallHp = 75;
  state.districts.byTile[city.tile]!.buildings.push({
    id: 'bld.ancient_walls',
    builtAs: 'bld.ancient_walls',
    pillaged: false,
    turn: 82,
  });
  for (const label of ['B', 'C', 'D', 'E', 'F'] as const) state.units[units[label]!]!.hp = 1;
  planLandOperation(state, ctx, 1, memory, 0);
  expect(action()).toBeUndefined();
  expect(memory.operation?.stage).toBe('gather');
});

function fixture() {
  const { state, ctx, units } = makeState(
    ['gAg.g.g.g.g.g.g.g.gH', ' gBgCgDg.g.gEgFgGg.g.', 'g.g.g.g.g.g.g.g.g.g.'],
    {
      activeCiv: 1,
      turn: 80,
      units: {
        A: { owner: 1, type: 'unit.settler' },
        B: { owner: 1, type: 'unit.warrior' },
        C: { owner: 1, type: 'unit.warrior' },
        D: { owner: 1, type: 'unit.warrior' },
        E: { owner: 1, type: 'unit.archer' },
        F: { owner: 1, type: 'unit.archer' },
        G: { owner: 1, type: 'unit.warrior' },
        H: { owner: 0, type: 'unit.settler' },
      },
    },
  );
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.A! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.H! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  ctx.cache.visible.set(1, new Set(state.map.tiles.map((_, i) => i)));
  state.tech.civs[1] = {
    known: ['tech.archery'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const city = state.cities[state.civs[0]!.capital!]!;
  const memory = initialMemory(72);
  memory.posture = 'buildup';
  memory.warTarget = 0;
  return { state, ctx, units, city, memory };
}

test('WP-123c-AC1 AI-490: picks the own City Center as the rally for a reachable target', () => {
  const { state, ctx, city, memory } = fixture();
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory.operation).toMatchObject({ stage: 'gather', rally: 0, targetCity: city.id });
});

test('WP-123c-AC2 AI-500 AI-510: a gathered army launches against a vulnerable city', () => {
  const { state, ctx, units, city, memory } = fixture();
  city.hp = 8;
  planLandOperation(state, ctx, 1, memory, 0);
  state.meta.turn++;
  for (const [label, tile] of [
    ['E', 20],
    ['F', 21],
  ] as const)
    state.units[units[label]!]!.tile = tile;
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory.operation).toMatchObject({
    stage: 'march',
    units: [units.B, units.C, units.D, units.E, units.F],
  });
  expect(memory.operation!.startPower).toBeGreaterThan(0);
});

test('WP-123c-AC3 AI-520 AI-530 AI-540: waits for joint war to be established and ends stalled support', () => {
  const { state, ctx, city, memory } = fixture();
  const pair = addPair(state, '0:1');
  pair.status = 'war';
  pair.war = {
    since: 80,
    aggressor: 1,
    casusBelli: 'casus.surprise',
    points: {},
    cities: {},
    lastCityChangeTurn: 80,
    lastCombatTurn: null,
    lastKillTurn: null,
    jointPartners: { 1: 2 },
    separatePeaceAfter: null,
  };
  memory.posture = 'peace';
  memory.warTarget = null;
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory.operation).toBeNull();
  state.meta.turn++;
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory.operation).toMatchObject({ kind: 'supportAlly', targetCity: city.id });
  const op = memory.operation!;
  expect(op.units.length).toBeGreaterThanOrEqual(3);
  op.stage = 'march';
  moveLandOperation(
    state,
    ctx,
    1,
    memory,
    (command) => !!command && applyCommand(state, command, ctx).ok,
  );
  state.meta.turn += ctx.rules.constants.AIOPERATIONS!.OP_STALL_TURNS!;
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory).toMatchObject({ operation: null, posture: 'peace' });
});

test('WP-123c-AC3 AI-520: march cohesion counts the path around a mountain barrier', () => {
  const { state, ctx, units, city, memory } = fixture();
  const pair = addPair(state, '0:1');
  pair.status = 'war';
  pair.war = {
    since: 80,
    aggressor: 1,
    casusBelli: 'casus.surprise',
    points: {},
    cities: {},
    lastCityChangeTurn: 80,
    lastCombatTurn: null,
    lastKillTurn: null,
    jointPartners: {},
    separatePeaceAfter: null,
  };
  const slow = state.units[units.B!]!;
  const lead = state.units[units.C!]!;
  slow.tile = 4;
  lead.tile = 13;
  for (const tile of [5, 14, 15]) state.map.tiles[tile]!.relief = 'mountain';
  const route = (tile: number) =>
    referenceUnitRoute(state, ctx, 1, 'unit.warrior', tile, [6, 7, 16, 17, 18, 27, 28, 29], {
      maxTurns: 12,
      landOnly: true,
    })!.path.length;
  expect(route(slow.tile)).toBeGreaterThan(2);
  memory.operation = {
    kind: 'siege',
    stage: 'march',
    target: 0,
    targetCity: city.id,
    units: [slow.id, lead.id],
    rally: 0,
    started: 80,
    lastProgressTurn: 80,
    startPower: 100,
  };
  memory.numbers['operation.tile'] = city.tile;
  ctx.cache.visible.set(1, new Set(state.map.tiles.map((_, tile) => tile)));
  const moves: number[] = [];
  moveLandOperation(state, ctx, 1, memory, (command) => {
    if (command?.type !== 'MoveUnit') return false;
    moves.push(command.unit);
    return applyCommand(state, command, ctx).ok;
  });
  expect(moves).toContain(slow.id);
  expect(route(lead.tile)).toBeGreaterThanOrEqual(route(slow.tile) - 2);
});

test('WP-123c-AC3 AI-530: an operation leaves a line garrison even when there is no next city', () => {
  const { state, ctx, units, city, memory } = fixture();
  const pair = addPair(state, '0:1');
  pair.status = 'war';
  const warrior = state.units[units.B!]!;
  warrior.tile = 8;
  city.hp = 0;
  memory.numbers['operation.tile'] = city.tile;
  memory.operation = {
    kind: 'siege',
    stage: 'siege',
    target: 0,
    targetCity: city.id,
    units: [warrior.id, units.C!],
    rally: 0,
    started: 80,
    lastProgressTurn: 80,
    startPower: 100,
  };
  expect(
    applyCommand(state, { type: 'MoveUnit', civ: 1, unit: warrior.id, path: [city.tile] }, ctx).ok,
  ).toBe(true);
  expect(city.owner).toBe(1);
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory.operation).toBeNull();
  expect(memory.numbers[`garrison.${city.id}`]).toBe(warrior.id);
  expect(warrior.tile).toBe(city.tile);
});
