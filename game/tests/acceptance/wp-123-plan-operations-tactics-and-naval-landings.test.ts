import { expect, test } from 'vitest';
import { moveLanding, planLanding } from '#ai/landing.ts';
import { positionNavy, recruitNavy } from '#ai/naval.ts';
import { scoutOperation } from '#ai/operationScout.ts';
import { planLandOperation } from '#ai/operations.ts';
import { initialMemory } from '#ai/posture.ts';
import { attackWithTactics } from '#ai/tactics.ts';
import { aiView } from '#ai/view.ts';
import { createBitset, encodeBitset, setBit } from '#core/bitset.ts';
import { applyCommand, isWater } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture(landing = false, scouts = false) {
  const { state, ctx, units, tiles } = makeState(
    [
      landing ? 'gA~S~.~.~.~BgEg.g.' : 'gA~S~.~.~.~.gXg.g.',
      landing ? ' gL~T~.~.~.~CgFgXg.' : ' gL~T~.~.~.~.g.g.g.',
      landing ? 'gMgN~.~.~.~DgGg.g.' : 'gMgN~.~.~.~.g.g.g.',
      landing ? ' g.gP~.~.~.~IgHg.g.' : ' g.gP~.~.~.~.g.g.g.',
    ].map((row, i) => row + (scouts ? (i === 3 ? 'g.g.gJ' : 'g.g.g.') : '')),
    {
      activeCiv: 1,
      turn: 80,
      units: {
        A: { owner: 1, type: 'unit.settler' },
        X: { owner: 0, type: 'unit.settler' },
        L: { owner: 1, type: 'unit.swordsman' },
        M: { owner: 1, type: 'unit.swordsman' },
        N: { owner: 1, type: 'unit.catapult' },
        P: { owner: 1, type: 'unit.archer' },
        S: { owner: 1, type: 'unit.galley' },
        T: { owner: 1, type: 'unit.quadrireme' },
        ...(scouts ? { F: { owner: 1 as const, type: 'unit.scout' as const } } : {}),
      },
    },
  );
  const attempt = (command: Command) => applyCommand(state, command, ctx).ok;
  expect(attempt({ type: 'FoundCity', civ: 1, unit: units.A! })).toBe(true);
  state.meta.activeCiv = 0;
  expect(attempt({ type: 'FoundCity', civ: 0, unit: units.X! })).toBe(true);
  state.meta.activeCiv = 1;
  const city = state.cities[state.civs[0]!.capital!]!;
  city.hp = 8;
  const all = new Set(state.map.tiles.map((_, tile) => tile));
  const bits = createBitset(all.size);
  all.forEach((tile) => setBit(bits, tile));
  state.civs[1]!.explored = encodeBitset(bits);
  ctx.cache.visible.set(1, all);
  state.tech.civs[1] = {
    known: ['tech.sailing', 'tech.archery', 'tech.shipbuilding'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const pair = addPair(state, '0:1');
  pair.met = 72;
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
  const memory = initialMemory(72);
  memory.posture = 'buildup';
  memory.warTarget = 0;
  const view = () => aiView(state, 1, ctx, memory);
  const plan = () => {
    planLandOperation(state, ctx, 1, memory, 1, view());
    planLanding(state, ctx, 1, memory, view());
  };
  const move = () => moveLanding(state, ctx, 1, memory, attempt);
  const advance = () => {
    state.meta.turn++;
    for (const unit of Object.values(state.units)) {
      unit.moves = unit.maxMoves;
      unit.movementLocked = false;
    }
    ctx.cache.visible.set(1, new Set(all));
  };
  return { state, ctx, city, units, tiles, memory, view, plan, move, advance };
}

test('WP-123-AC6 AI-640: overseas reachability requires embarkation and ocean technology', () => {
  const { state, city, view, tiles } = fixture();
  const known = state.tech.civs[1]!.known;
  expect(view().landing(city.tile)?.port).toBe(tiles.A);
  known.pop();
  expect(view().landing(city.tile)).toBeUndefined();
  known.push('tech.shipbuilding');
  for (const tile of state.map.tiles) if (tile.terrain === 'ter.coast') tile.terrain = 'ter.ocean';
  expect(view().landing(city.tile)).toBeUndefined();
  known.push('tech.navigation');
  expect(view().landing(city.tile)?.port).toBe(tiles.A);
});

test('WP-123-AC6 AI-640: transitions from embark to sail in one turn', () => {
  const { state, memory, city, tiles, plan, move } = fixture();
  plan();
  expect(memory.operation).toMatchObject({
    kind: 'landing',
    stage: 'embark',
    rally: tiles.A,
    targetCity: city.id,
  });
  const all = memory.operation!.units;
  move();
  expect(memory.operation?.stage).toBe('sail');
  expect(all.filter((id) => state.units[id]?.embarked)).toHaveLength(4);
});

test('WP-123-AC6 AI-640: gathers an inland unit inside the rally radius before embarking', () => {
  const { state, units, memory, plan, move, advance, view, ctx, tiles } = fixture();
  const unit = state.units[units.N!]!;
  unit.tile = state.map.width * 2;
  state.units[units.M!]!.tile = state.map.width * 3;
  unit.moves = 4;
  expect(view().automation.distance(unit.tile, tiles.A!)).toBeLessThanOrEqual(
    ctx.rules.constants.AIOPERATIONS!.RALLY_RADIUS!,
  );
  expect(
    [...view().automation.reachable(unit.id).keys()].some((tile) => isWater(state, tile)),
  ).toBe(false);
  plan();
  expect(memory.operation?.stage).toBe('gather');
  const old = unit.tile;
  move();
  expect(unit.tile).not.toBe(old);
  for (let i = 0; i < 4 && !unit.embarked; i++) {
    advance();
    plan();
    move();
  }
  expect(unit.embarked).toBe(true);
  expect(memory.operation?.stage).toBe('sail');
});

test('WP-123-AC6 AI-640: assigns the existing observer to a remembered landing target', () => {
  const { state, units, tiles, ctx, city, memory, plan, view } = fixture(true, true);
  initialVisibility(state, ctx);
  expect(ctx.cache.visible.get(1)?.has(city.tile)).toBe(true);
  const scout = state.units[units.F!]!;
  scout.tile = tiles.J!;
  initialVisibility(state, ctx);
  expect(ctx.cache.visible.get(1)?.has(city.tile)).toBe(false);
  expect(state.civs[1]!.seen[city.tile]?.city).toBe(city.id);
  plan();
  expect(memory.operation).toMatchObject({ kind: 'landing', stage: 'gather', targetCity: city.id });
  const command = scoutOperation(state, ctx, 1, memory, view());
  expect(command).toMatchObject({ type: 'MoveUnit', unit: scout.id });
  expect(applyCommand(state, command!, ctx).ok).toBe(true);
  expect(ctx.cache.visible.get(1)?.has(city.tile)).toBe(true);
});

test('WP-123-AC6 AI-640: a sailing ranged escort fires on a blocking ship', () => {
  const { state, ctx, units, memory, view, plan, move, advance } = fixture();
  plan();
  move();
  expect(memory.operation?.stage).toBe('sail');
  advance();
  const escort = state.units[units.T!]!;
  const enemy = state.units[units.S!]!;
  enemy.owner = 0;
  enemy.hp = 1;
  enemy.tile = view()
    .automation.neighbours(escort.tile)
    .find(
      (tile) =>
        isWater(state, tile) && !Object.values(state.units).some((unit) => unit.tile === tile),
    )!;
  expect(enemy.tile).toBeDefined();
  const acted = attackWithTactics(
    state,
    ctx,
    1,
    view(),
    (command) => !!command && applyCommand(state, command, ctx).ok,
  );
  expect(acted.has(escort.id)).toBe(true);
  expect(state.units[enemy.id]).toBeUndefined();
});

test('WP-123-AC6 AI-640: an embarked passenger does not hide its convoy ship from escorts', () => {
  const { state, ctx, units, memory, view, plan, move, advance } = fixture();
  plan();
  move();
  expect(memory.operation?.stage).toBe('sail');
  advance();
  const escort = state.units[units.T!]!;
  const enemy = state.units[units.S!]!;
  enemy.owner = 0;
  enemy.hp = 1;
  enemy.tile = view()
    .automation.neighbours(escort.tile)
    .find(
      (tile) =>
        isWater(state, tile) && !Object.values(state.units).some((unit) => unit.tile === tile),
    )!;
  expect(enemy.tile).toBeDefined();
  const id = state.meta.nextId++;
  state.units[id] = { ...state.units[units.L!]!, id, owner: 0, tile: enemy.tile, embarked: true };
  const acted = attackWithTactics(
    state,
    ctx,
    1,
    view(),
    (command) => !!command && applyCommand(state, command, ctx).ok,
  );
  expect(acted.has(escort.id)).toBe(true);
  expect(state.units[enemy.id]).toBeUndefined();
  expect(state.units[id]).toBeDefined();
});

test('WP-123-AC6 AI-640: excludes beaches across a strait from the target', () => {
  const { state, city, tiles, view } = fixture(true);
  const tile = tiles.G!;
  expect(view().automation.distance(city.tile, tile)).toBeLessThanOrEqual(2);
  expect(
    view()
      .automation.neighbours(tile)
      .some((at) => isWater(state, at)),
  ).toBe(true);
  state.map.tiles[tile]!.landmass = state.map.tiles[tiles.A!]!.landmass;
  expect(view().landing(city.tile)?.beaches.has(tile)).toBe(false);
});

test('WP-123-AC1 WP-123-AC6 AI-640: disembarks all land units and starts the siege', () => {
  const { state, memory, city, units, tiles, plan, move, advance, view } = fixture(true);
  plan();
  move();
  expect(memory.operation?.stage).toBe('sail');
  const all = memory.operation!.units;
  const land = [units.L!, units.M!, units.N!, units.P!];
  expect(land.every((id) => state.units[id]?.embarked)).toBe(true);
  const staging = [tiles.B!, tiles.C!, tiles.D!, tiles.I!];
  const beaches = [tiles.E!, tiles.F!, tiles.G!, tiles.H!];
  for (const [index, id] of land.entries()) {
    state.units[id]!.tile = staging[index]!;
  }
  state.units[units.S!]!.tile = staging[0]!;
  state.units[units.T!]!.tile = staging[3]!;
  advance();
  const route = view().landing(city.tile)!;
  expect(new Set(beaches).size).toBe(land.length);
  for (const [index, id] of land.entries()) {
    expect(route.beaches.has(beaches[index]!)).toBe(true);
    expect(view().automation.reachable(id).has(beaches[index]!)).toBe(true);
  }
  plan();
  move();
  expect(
    memory.operation?.stage,
    JSON.stringify({
      beaches: [...view().landing(city.tile)!.beaches],
      units: all.map((id) => ({
        id,
        tile: state.units[id]?.tile,
        ends: [...view().automation.reachable(id).keys()],
      })),
    }),
  ).toBe('siege');
  expect(all.filter((id) => state.units[id]?.embarked)).toHaveLength(0);
});

test('WP-123-AC6 AI-640: sails from port and forms up for four distinct beaches', () => {
  const { state, memory, city, units, plan, move, advance, view } = fixture(true);
  plan();
  move();
  expect(memory.operation?.stage).toBe('sail');
  const land = [units.L!, units.M!, units.N!, units.P!];
  const route = view().landing(city.tile)!;
  expect(land.every((id) => state.units[id]?.embarked)).toBe(true);
  expect(land.every((id) => route.depths.get(state.units[id]!.tile)! > 1)).toBe(true);
  for (let i = 0; i < 8 && memory.operation?.stage !== 'siege'; i++) {
    advance();
    plan();
    move();
  }
  expect(memory.operation?.stage, JSON.stringify(land.map((id) => state.units[id]?.tile))).toBe(
    'siege',
  );
  const endpoints = land.map((id) => state.units[id]!.tile);
  expect(new Set(endpoints).size).toBe(land.length);
  expect(endpoints.every((tile) => route.beaches.has(tile))).toBe(true);
  expect(land.every((id) => !state.units[id]?.embarked)).toBe(true);
});

test('WP-123-AC6 AI-640: assigns distinct legal embark endpoints to all four land units', () => {
  const { state, ctx, memory, units, view, plan, city } = fixture();
  plan();
  expect(memory.operation?.stage).toBe('embark');
  const land = [units.L!, units.M!, units.N!, units.P!];
  const frame = view();
  const route = frame.landing(city.tile)!;
  const endpoints = Object.fromEntries(
    land.map((id) => [
      id,
      [...frame.automation.reachable(id).keys()]
        .filter(
          (tile) =>
            isWater(state, tile) &&
            route.depths.has(tile) &&
            frame.automation.distance(tile, route.port) <=
              ctx.rules.constants.AIOPERATIONS!.RALLY_RADIUS! + 1,
        )
        .sort((a, b) => a - b),
    ]),
  );
  const assigned: Record<number, number> = {};
  moveLanding(state, ctx, 1, memory, (command) => {
    if (!applyCommand(state, command, ctx).ok) return false;
    if (command.type === 'MoveUnit' && land.includes(command.unit))
      assigned[command.unit] = command.path.at(-1)!;
    return true;
  });
  const diagnostic = JSON.stringify({ endpoints, assigned });
  expect(new Set(Object.values(assigned)).size, diagnostic).toBe(land.length);
  for (const id of land) {
    expect(endpoints[id], diagnostic).toContain(assigned[id]);
    expect(state.units[id]?.tile).toBe(assigned[id]);
  }
});

test('WP-123-AC6 AI-650: aborts and returns when more than one embarked unit is lost', () => {
  const { state, units, memory, plan, move, advance, tiles } = fixture();
  plan();
  move();
  expect(memory.operation?.stage).toBe('sail');
  expect(memory.operation!.units.filter((id) => state.units[id]?.embarked)).toHaveLength(4);
  advance();
  plan();
  delete state.units[units.L!];
  delete state.units[units.M!];
  advance();
  plan();
  expect(memory.operation).toBeNull();
  expect(memory.numbers['landing.return']).toBe(tiles.A);
  const survivors = [units.N!, units.P!];
  expect(survivors.every((id) => state.units[id]?.embarked)).toBe(true);
  for (let i = 0; i < 6 && memory.numbers['landing.return'] !== undefined; i++) {
    move();
    advance();
  }
  expect(survivors.every((id) => state.units[id] && !state.units[id].embarked)).toBe(true);
  expect(memory.numbers['landing.return']).toBeUndefined();
});

test('WP-123-AC6 AI-650: an aborted landing leaves unrelated embarked units alone', () => {
  const { state, units, memory, plan, move, advance } = fixture();
  plan();
  move();
  expect(memory.operation?.stage).toBe('sail');
  const id = state.meta.nextId++;
  const tile = state.units[units.N!]!.tile;
  state.units[id] = { ...state.units[units.N!]!, id, type: 'unit.settler' };
  delete state.units[units.L!];
  delete state.units[units.M!];
  advance();
  plan();
  expect(memory.operation).toBeNull();
  move();
  expect(state.units[id]).toMatchObject({ tile, embarked: true });
});

test('WP-123-AC5 WP-123f-AC1 AI-620: a visible hostile ship triggers one coastal ranged ship', () => {
  const { state, ctx, units, view } = fixture();
  const port = state.cities[state.civs[1]!.capital!]!;
  state.units[units.T!]!.owner = 0;
  const queued: Command[] = [];
  const attempt = (command: Command | undefined) => {
    if (!command || !applyCommand(state, command, ctx).ok) return false;
    queued.push(command);
    return true;
  };
  recruitNavy(state, ctx, 1, view, attempt);
  expect(queued).toEqual([
    {
      type: 'SetQueue',
      civ: 1,
      city: port.id,
      items: [{ kind: 'unit', id: 'unit.quadrireme' }],
      repeat: false,
    },
  ]);
  recruitNavy(state, ctx, 1, view, attempt);
  expect(queued).toHaveLength(1);
});

test('WP-123-AC5 WP-123f-AC3 AI-630: a previously seen hostile ship keeps the fleet target at one', () => {
  const { state, ctx, memory, units, view } = fixture();
  const port = state.cities[state.civs[1]!.capital!]!;
  delete state.units[units.S!];
  delete state.units[units.T!];
  state.meta.setup.mapType = 'maptype.pangaea';
  memory.warTarget = null;
  const attempt = (command: Command | undefined) =>
    !!command && applyCommand(state, command, ctx).ok;
  recruitNavy(state, ctx, 1, view, attempt);
  expect(port.queue).toEqual([]);
  memory.numbers['naval.hostileSeen'] = 1;
  recruitNavy(state, ctx, 1, view, attempt);
  expect(port.queue).toEqual([{ kind: 'unit', id: 'unit.quadrireme' }]);
});

test('WP-123-AC5 WP-123f-AC1 AI-620: a wounded warship returns to its port', () => {
  const { state, ctx, units, tiles, view } = fixture();
  state.units[units.S!]!.hp = 49;
  positionNavy(
    state,
    ctx,
    1,
    view,
    new Set(),
    (command) => !!command && applyCommand(state, command, ctx).ok,
  );
  expect(state.units[units.S!]!.tile).toBe(tiles.A);
});

test('WP-123-AC5 WP-123f-AC2 AI-630: an overseas fleet is sized separately from the land army', () => {
  const { state, ctx, memory, units, view, plan } = fixture();
  plan();
  expect(memory.operation?.kind).toBe('landing');
  memory.focus = 'domination';
  memory.numbers['pers.aggression'] = 150;
  const landTarget = view().automation.militaryTarget();
  expect(
    Math.floor((landTarget * ctx.rules.constants.AIOPERATIONS!.NAVAL_SHARE_OVERSEAS!) / 100),
  ).toBe(1);
  delete state.units[units.S!];
  delete state.units[units.T!];
  state.meta.setup.mapType = 'maptype.pangaea';
  const attempt = (command: Command | undefined) =>
    !!command && applyCommand(state, command, ctx).ok;
  recruitNavy(state, ctx, 1, view, attempt);
  expect(state.cities[state.civs[1]!.capital!]!.queue).toEqual([
    { kind: 'unit', id: 'unit.quadrireme' },
  ]);
  expect(view().automation.militaryTarget()).toBe(landTarget);
});
