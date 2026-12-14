import { expect, test } from 'vitest';
import { scoutOperation } from '#ai/operationScout.ts';
import { planLandOperation } from '#ai/operations.ts';
import { planCivTurn } from '#ai/plan.ts';
import { initialMemory } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand, isVisible, isWater, siegeCityStrength } from '#rules/api.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-123e-AC2 AI-040: a sideways scouting move reveals a city behind a mountain', () => {
  const { state, ctx, tiles, units } = makeState(
    ['g.g.m.gVgSg.', ' g.g.gLm.gTg.', 'g.g.m.m.g.g.'],
    { units: { S: { owner: 1, type: 'unit.scout' }, T: { owner: 0, type: 'unit.settler' } } },
  );
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.T! }, ctx).ok).toBe(true);
  const target = state.civs[0]!.capital!;
  state.meta.activeCiv = 1;
  initialVisibility(state, ctx);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(true);
  const scout = state.units[units.S!]!;
  scout.tile = tiles.L!;
  scout.moves = 4;
  initialVisibility(state, ctx);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(false);
  const memory = initialMemory(state.meta.turn);
  memory.posture = 'buildup';
  memory.operation = {
    kind: 'siege',
    stage: 'gather',
    target: 0,
    targetCity: target,
    units: [],
    rally: tiles.L!,
    started: state.meta.turn,
    startPower: 0,
    lastProgressTurn: state.meta.turn,
  };
  memory.numbers['operation.tile'] = tiles.T!;
  const view = aiView(state, 1, ctx, memory);
  expect(view.automation.distance(tiles.L!, tiles.T!)).toBe(
    view.automation.distance(tiles.V!, tiles.T!),
  );
  expect(view.automation.reachable(scout.id).has(tiles.V!)).toBe(true);
  const move = scoutOperation(state, ctx, 1, memory, view);
  expect(move).toEqual({ type: 'MoveUnit', civ: 1, unit: scout.id, path: [tiles.V] });
  expect(applyCommand(state, move!, ctx).ok).toBe(true);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(true);
});

test('WP-123e-AC1 WP-123e-AC2 WP-123e-AC3 AI-040 AI-490 AI-510: an observer breaks a stalled gather without advancing its army', () => {
  const { state, ctx, units } = makeState(
    ['gAg.g.g.g.g.g.g.g.gH', ' gBgCgDg.g.g.g.g.gIg.', 'gEgFg.g.g.g.g.g.g.g.'],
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
        H: { owner: 0, type: 'unit.settler' },
        I: { owner: 1, type: 'unit.scout' },
      },
    },
  );
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.A! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.H! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  const city = state.cities[state.civs[0]!.capital!]!;
  city.hp = 8;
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
  addPair(state, '0:1').met = 72;
  const scout = state.units[units.I!]!;
  expect(isVisible(ctx, 1, city.tile)).toBe(true);
  scout.tile = 5;
  initialVisibility(state, ctx);
  expect(state.civs[1]!.seen[city.tile]?.city).toBe(city.id);
  expect(isVisible(ctx, 1, city.tile)).toBe(false);
  expect(siegeCityStrength(state, ctx, 1, city.id)).toBeNull();

  const memory = initialMemory(72);
  memory.posture = 'buildup';
  memory.postureSince = state.meta.turn;
  memory.warTarget = 0;
  memory.motivation[0] = 100;
  planLandOperation(state, ctx, 1, memory, 0);
  expect(memory.operation).toMatchObject({ stage: 'gather', targetCity: city.id });
  const army = memory.operation!.units.map((id) => [id, state.units[id]!.tile] as const);
  expect(army).toHaveLength(5);
  state.ai[1] = memory;
  state.meta.turn++;
  const commands = planCivTurn(state, 1, ctx);
  expect(commands).toContainEqual(expect.objectContaining({ type: 'MoveUnit', unit: scout.id }));
  expect(state.ai[1]?.numbers['operation.scout']).toBe(scout.id);
  expect(state.ai[1]?.operation?.stage).toBe('gather');
  for (const [id, tile] of army) expect(state.units[id]!.tile).toBe(tile);
  expect(isVisible(ctx, 1, city.tile)).toBe(true);
  expect(siegeCityStrength(state, ctx, 1, city.id)).not.toBeNull();
  state.meta.turn++;
  state.meta.activeCiv = 1;
  planCivTurn(state, 1, ctx);
  expect(state.ai[1]?.operation?.stage).toBe('march');
});

test('WP-123e-AC2 AI-040: prefers a revealing Warrior to a Scout circling a ridge', () => {
  const { state, ctx, tiles, units } = makeState(
    ['g.g.g.gVm.gSg.g.', ' g.g.gLm.gTg.g.gW', 'g.g.m.m.g.g.g.g.'],
    {
      units: {
        S: { owner: 1, type: 'unit.scout' },
        W: { owner: 1, type: 'unit.warrior' },
        T: { owner: 0, type: 'unit.settler' },
      },
    },
  );
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.T! }, ctx).ok).toBe(true);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(true);
  state.meta.activeCiv = 1;
  const scout = state.units[units.S!]!;
  scout.tile = tiles.V!;
  initialVisibility(state, ctx);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(false);
  scout.tile = tiles.L!;
  scout.moves = 4;
  initialVisibility(state, ctx);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(false);
  const memory = initialMemory(state.meta.turn);
  memory.posture = 'buildup';
  memory.operation = {
    kind: 'siege',
    stage: 'gather',
    target: 0,
    targetCity: state.civs[0]!.capital,
    units: [],
    rally: tiles.L!,
    started: state.meta.turn,
    startPower: 0,
    lastProgressTurn: state.meta.turn,
  };
  memory.numbers['operation.tile'] = tiles.T!;
  memory.numbers['operation.scout'] = scout.id;
  const view = () => aiView(state, 1, ctx, memory);
  expect(view().automation.reachable(scout.id).has(tiles.V!)).toBe(true);
  expect(view().automation.canObserveFrom(tiles.V!, tiles.T!, 3)).toBe(false);
  const sideways = [...view().automation.reachable(scout.id).keys()].filter(
    (tile) =>
      tile !== scout.tile &&
      view().automation.distance(tile, tiles.T!) ===
        view().automation.distance(scout.tile, tiles.T!),
  );
  expect(sideways).toContain(tiles.V);
  for (const tile of sideways)
    expect(view().automation.canObserveFrom(tile, tiles.T!, 3)).toBe(false);
  const move = scoutOperation(state, ctx, 1, memory, view());
  expect(move).toMatchObject({ type: 'MoveUnit', unit: units.W });
  expect(applyCommand(state, move!, ctx).ok).toBe(true);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(true);
});

test('WP-123e-AC2 AI-040: backtracks to reach a viewpoint around a ridge', () => {
  const { state, ctx, tiles, units } = makeState(
    ['gAg.gBg.gCg.gDgTg.', ' g.m.m.m.m.m.m.m.m.', 'g.gVgLm.m.m.m.m.m.'],
    { units: { A: { owner: 1, type: 'unit.scout' }, T: { owner: 0, type: 'unit.settler' } } },
  );
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.T! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  const scout = state.units[units.A!]!;
  for (const label of ['D', 'C', 'B', 'A', 'V']) {
    scout.tile = tiles[label]!;
    initialVisibility(state, ctx);
  }
  scout.tile = tiles.L!;
  scout.moves = 4;
  initialVisibility(state, ctx);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(false);
  expect(state.civs[1]!.seen[tiles.T!]?.city).toBe(state.civs[0]!.capital);

  const memory = initialMemory(state.meta.turn);
  memory.posture = 'buildup';
  memory.operation = {
    kind: 'siege',
    stage: 'gather',
    target: 0,
    targetCity: state.civs[0]!.capital,
    units: [],
    rally: tiles.L!,
    started: state.meta.turn,
    startPower: 0,
    lastProgressTurn: state.meta.turn,
  };
  memory.numbers['operation.tile'] = tiles.T!;
  memory.numbers['operation.scout'] = scout.id;
  memory.numbers['operation.scoutFrom'] = tiles.V!;
  const move = () => scoutOperation(state, ctx, 1, memory, aiView(state, 1, ctx, memory));
  const first = move();
  expect(first).toEqual({ type: 'MoveUnit', civ: 1, unit: scout.id, path: [tiles.V] });
  const viewpoint = memory.numbers['operation.scoutViewpoint'];
  expect(viewpoint).toBeDefined();
  expect(applyCommand(state, first!, ctx).ok).toBe(true);
  for (let turn = 0; turn < 6 && !isVisible(ctx, 1, tiles.T!); turn++) {
    scout.moves = scout.maxMoves;
    state.meta.turn++;
    const next = move();
    expect(next?.type).toBe('MoveUnit');
    expect(memory.numbers['operation.scoutViewpoint']).toBe(viewpoint);
    expect(applyCommand(state, next!, ctx).ok).toBe(true);
  }
  expect(isVisible(ctx, 1, tiles.T!)).toBe(true);
});

test.each([
  ['an open route', false],
  ['a friendly military unit on the first tile', true],
] as const)('WP-123e-AC2 AI-040: uses a full scouting move with %s', (_, occupied) => {
  const { state, ctx, tiles, units } = makeState(['gAgBgCgDg.g.gFg.g.g.g.gSg.gTg.'], {
    units: { S: { owner: 1, type: 'unit.scout' }, T: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.T! }, ctx).ok).toBe(true);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(true);
  state.meta.activeCiv = 1;
  const scout = state.units[units.S!]!;
  scout.tile = tiles.A!;
  if (occupied) {
    const id = state.meta.nextId++;
    state.units[id] = { ...scout, id, tile: tiles.B!, type: 'unit.warrior' };
  }
  initialVisibility(state, ctx);

  const memory = initialMemory(state.meta.turn);
  memory.posture = 'buildup';
  memory.operation = {
    kind: 'siege',
    stage: 'gather',
    target: 0,
    targetCity: state.civs[0]!.capital,
    units: occupied ? [state.meta.nextId - 1] : [],
    rally: scout.tile,
    started: state.meta.turn,
    startPower: 0,
    lastProgressTurn: state.meta.turn,
  };
  memory.numbers['operation.tile'] = tiles.T!;
  const view = aiView(state, 1, ctx, memory);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(false);
  expect(view.explored(tiles.F!)).toBe(false);
  const move = scoutOperation(state, ctx, 1, memory, view);
  expect(move).toMatchObject({ type: 'MoveUnit', unit: scout.id });
  expect(move?.type === 'MoveUnit' && move.path).toEqual([tiles.B, tiles.C, tiles.D]);
  expect(applyCommand(state, move!, ctx).ok).toBe(true);
  expect(scout.tile).toBe(tiles.D);
});

test('WP-123e-AC2 AI-040: a coastal observer takes the land route rather than embarking', () => {
  const { state, ctx, tiles, units } = makeState(
    ['gA~W~.~.gDg.g.g.gTgS', ' GBGCGEgFm.m.m.m.m.m.'],
    {
      units: {
        A: { owner: 1, type: 'unit.settler' },
        D: { owner: 1, type: 'unit.settler' },
        S: { owner: 1, type: 'unit.scout' },
        T: { owner: 0, type: 'unit.settler' },
      },
    },
  );
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.T! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.A! }, ctx).ok).toBe(true);
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.D! }, ctx).ok).toBe(true);
  state.tech.civs[1] = {
    known: ['tech.shipbuilding', 'tech.steam_power'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect(isVisible(ctx, 1, tiles.T!)).toBe(true);
  const scout = state.units[units.S!]!;
  scout.tile = tiles.A!;
  scout.movesBonus = 5;
  scout.moves = scout.maxMoves = 32;
  initialVisibility(state, ctx);
  expect(isVisible(ctx, 1, tiles.T!)).toBe(false);

  const memory = initialMemory(state.meta.turn);
  memory.posture = 'buildup';
  memory.operation = {
    kind: 'siege',
    stage: 'gather',
    target: 0,
    targetCity: state.civs[0]!.capital,
    units: [],
    rally: scout.tile,
    started: state.meta.turn,
    startPower: 0,
    lastProgressTurn: state.meta.turn,
  };
  memory.numbers['operation.tile'] = tiles.T!;
  const view = aiView(state, 1, ctx, memory);
  const route = view.automation.reachable(scout.id).get(tiles.D!)?.path;
  expect(
    route?.some((at) => isWater(state, at)),
    JSON.stringify(route),
  ).toBe(true);
  const move = scoutOperation(state, ctx, 1, memory, view);
  expect(move).toEqual({
    type: 'MoveUnit',
    civ: 1,
    unit: scout.id,
    path: [tiles.B, tiles.C, tiles.E, tiles.F, tiles.D],
  });
  expect(applyCommand(state, move!, ctx).ok).toBe(true);
  expect(scout.embarked).toBe(false);
  expect(scout.tile).toBe(tiles.D);
});
