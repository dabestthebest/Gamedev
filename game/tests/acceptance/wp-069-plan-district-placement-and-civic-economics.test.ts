import { expect, test } from 'vitest';
import { manageCity, planCityProduction } from '#ai/civicEconomy.ts';
import { planCivTurn, planCity } from '#ai/plan.ts';
import {
  applyCommand,
  cityHousing,
  cityYields,
  districtCapacity,
  goldPrice,
  hashState,
  isExplored,
  isVisible,
  rebuildVisibility,
  tilePrice,
} from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { suggestLayout } from '#host/syncAIHost.ts';
import { neighbours } from '#rules/map/selectors.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

const research = (
  known: NonNullable<ReturnType<typeof makeState>['state']['tech']['civs'][number]>['known'],
) => ({
  known,
  queue: [],
  progress: {},
  boosted: {},
  overflow: 0,
  futureTechs: 0,
  lifetime: 0,
  lastScience: 0,
});

function recorder(
  state: ReturnType<typeof makeState>['state'],
  ctx: ReturnType<typeof makeState>['ctx'],
) {
  const commands: Command[] = [];
  return {
    commands,
    attempt(command: Command | undefined) {
      if (!command || !applyCommand(state, command, ctx).ok) return false;
      commands.push(command);
      return true;
    },
  };
}

test('WP-069-AC2 AI-340 CITY-270: focus reacts to capped growth and food deficits without redundant commands', () => {
  const { state, ctx, city } = cityFixture(false, 10);
  const { commands, attempt } = recorder(state, ctx);
  city.population = cityHousing(state, ctx, city);
  for (const tile of city.worked) state.map.tiles[tile]!.terrain = 'ter.grassland';
  manageCity(state, ctx, city, null, attempt);
  expect(city.focus).toBe('production');
  manageCity(state, ctx, city, null, attempt);
  expect(commands).toHaveLength(1);
  city.population = 1;
  manageCity(state, ctx, city, null, attempt);
  expect(city.focus).toBe('balanced');
  city.population = cityHousing(state, ctx, city) + 3;
  city.worked = [];
  manageCity(state, ctx, city, null, attempt);
  expect(city.focus).toBe('food');
  expect(commands.map((cmd) => cmd.type === 'SetCityFocus' && cmd.focus)).toEqual([
    'production',
    'balanced',
    'food',
  ]);
});

test('WP-069-AC2 AI-345: science specialists unlock and relock when slots shrink, then unlock when growth recovers', () => {
  const { state, ctx, city, tiles } = cityFixture(false);
  const tile = tiles.A!;
  const library = { id: 'bld.library', builtAs: 'bld.library', pillaged: false, turn: 1 } as const;
  const district = {
    ...state.districts.byTile[city.tile]!,
    tile,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    buildings: [{ ...library }, { ...library, id: 'bld.university', builtAs: 'bld.university' }],
  } as const;
  state.districts.byTile[tile] = { ...district, buildings: [...district.buildings] };
  city.population = cityHousing(state, ctx, city) + 4;
  const { commands, attempt } = recorder(state, ctx);
  const manage = () => manageCity(state, ctx, city, 'science', attempt);
  const locks = () => commands.flatMap((cmd) => (cmd.type === 'SetSpecialists' ? [cmd.count] : []));
  manage();
  expect(locks()).toEqual([2]);
  manage();
  expect(locks()).toEqual([2]);
  state.districts.byTile[tile]!.buildings[1]!.pillaged = true;
  manage();
  expect(locks()).toEqual([2, -1, 1]);
  city.population = 1;
  manage();
  expect(locks()).toEqual([2, -1, 1, -1]);
  expect(city.specialistLocks).toEqual([]);
});

test('WP-069-AC1 WP-069-AC3 AI-330 AI-370: planned district tiles are purchased only with upkeep covered', () => {
  const base = testRuleset();
  const rules = {
    ...base,
    records: { ...base.records, 'unit.warrior': { ...base.records['unit.warrior'], upkeep: 10 } },
  };
  const { state, ctx, tiles, units } = makeState(['gSgAgBmC'], {
    rules,
    units: {
      S: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.warrior' },
      ],
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.tech.civs[0] = research(['tech.writing']);
  const tile = tiles.B!;
  const plans = { [city.id]: { [tile]: 'dist.campus' as const } };
  const price = tilePrice(state, ctx, city, tile);
  for (const surplus of [-1, 0]) {
    city.queue = [];
    state.civs[0]!.gold = price + 100 + surplus;
    const { commands, attempt } = recorder(state, ctx);
    planCityProduction(state, ctx, [city], plans, null, attempt);
    expect(commands.some(({ type }) => type === 'PurchaseTile')).toBe(surplus === 0);
    if (surplus === 0) {
      expect(state.civs[0]!.gold).toBe(100);
      expect(city.queue[0]).toEqual({ kind: 'district', id: 'dist.campus', tile });
    }
  }
});

test('WP-069-AC3 AI-290 AI-370: a planned Campus below its adjacency minimum is not bought or queued', () => {
  const { state, ctx, tiles, units } = makeState(['gSgAgBgC'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.tech.civs[0] = research(['tech.writing']);
  state.civs[0]!.gold = 1000;
  const tile = tiles.B!;
  const plans = { [city.id]: { [tile]: 'dist.campus' as const } };
  const { commands, attempt } = recorder(state, ctx);
  planCityProduction(state, ctx, [city], plans, null, attempt);
  expect(commands.some(({ type }) => type === 'PurchaseTile')).toBe(false);
  expect(city.queue.some(({ kind }) => kind === 'district')).toBe(false);
  expect(state.map.tiles[tile]!.owner).toBeNull();
});

test('WP-069-AC3 AI-290 AI-370 DIST-110: only one of two below-minimum Campus plans can spend the discount', () => {
  const { state, ctx, tiles, units } = makeState(['gSgAgBgCgDgEgT'], {
    units: { S: { owner: 0, type: 'unit.settler' }, T: { owner: 0, type: 'unit.settler' } },
  });
  for (const unit of [units.S!, units.T!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const [first, second] = Object.values(state.cities);
  state.tech.civs[0] = research(['tech.astrology', 'tech.writing']);
  for (const [city, tile] of [
    [first!, tiles.A!],
    [second!, tiles.E!],
  ] as const) {
    city.population = 4;
    state.districts.byTile[tile] = {
      ...state.districts.byTile[city.tile]!,
      tile,
      type: 'dist.holy_site',
      builtAs: 'dist.holy_site',
    };
  }
  const plans = {
    [first!.id]: { [tiles.B!]: 'dist.campus' },
    [second!.id]: { [tiles.D!]: 'dist.campus' },
  } as const;
  state.civs[0]!.gold = 2000;
  const { commands, attempt } = recorder(state, ctx);
  planCityProduction(state, ctx, [second!, first!], plans, null, attempt);
  expect(commands.flatMap((cmd) => (cmd.type === 'PurchaseTile' ? [cmd.city] : []))).toEqual([
    first!.id,
  ]);
  expect(first!.queue[0]).toEqual({ kind: 'district', id: 'dist.campus', tile: tiles.B });
  expect(state.map.tiles[tiles.D!]!.owner).toBeNull();
});

test('WP-069-AC3 AI-290 AI-420: a discounted district does not jump ahead of a needed Arena', () => {
  const { state, ctx, tiles, units } = makeState(['gSgAgBgCgDgEgT'], {
    units: { S: { owner: 0, type: 'unit.settler' }, T: { owner: 0, type: 'unit.settler' } },
  });
  for (const unit of [units.S!, units.T!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const [city, other] = Object.values(state.cities);
  state.tech.civs[0] = research(['tech.horseback_riding', 'tech.writing']);
  state.civs[0]!.gold = 1000;
  city!.population = 15;
  for (const [owner, tile] of [
    [city!, tiles.A!],
    [other!, tiles.E!],
  ] as const) {
    state.districts.byTile[tile] = {
      ...state.districts.byTile[owner.tile]!,
      tile,
      type: 'dist.entertainment_complex',
      builtAs: 'dist.entertainment_complex',
    };
  }
  const plans = { [city!.id]: { [tiles.B!]: 'dist.campus' } } as const;
  const { commands, attempt } = recorder(state, ctx);
  planCityProduction(state, ctx, [city!], plans, null, attempt);
  expect(city!.queue[0]).toEqual({ kind: 'building', id: 'bld.arena' });
  expect(commands.some(({ type }) => type === 'PurchaseTile')).toBe(false);
});

test('WP-069-AC3 AI-420 AI-430: capped growth prioritizes the Aqueduct and unhappiness replaces a queued Settler', () => {
  const { state, ctx, city, tiles } = cityFixture(false);
  state.tech.civs[0] = research(['tech.mathematics', 'tech.horseback_riding']);
  const a = tiles.A!;
  const b = tiles.B!;
  const water = neighbours(state, a).find((tile) => tile !== city.tile && tile !== b)!;
  state.map.tiles[water]!.relief = 'mountain';
  const plans = { [city.id]: { [a]: 'dist.aqueduct', [b]: 'dist.entertainment_complex' } } as const;
  const { attempt } = recorder(state, ctx);
  const produce = () => planCityProduction(state, ctx, [city], plans, null, attempt);
  city.population = cityHousing(state, ctx, city);
  produce();
  expect(city.queue[0]).toEqual({ kind: 'district', id: 'dist.aqueduct', tile: a });
  city.population = 9;
  city.queue = [{ kind: 'unit', id: 'unit.settler' }];
  produce();
  expect(city.queue[0]).toEqual({ kind: 'district', id: 'dist.entertainment_complex', tile: b });
});

function zooFixture() {
  const { state, ctx, units, tiles } = makeState(['gSgAgBgCgT'], {
    units: { S: { owner: 0, type: 'unit.settler' }, T: { owner: 0, type: 'unit.settler' } },
  });
  for (const unit of [units.S!, units.T!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  state.tech.civs[0] = research([
    'tech.pottery',
    'tech.horseback_riding',
    'tech.scientific_theory',
  ]);
  const [first, second] = Object.values(state.cities);
  for (const [city, tile] of [
    [first!, tiles.A!],
    [second!, tiles.C!],
  ] as const) {
    city.population = 15;
    state.districts.byTile[tile] = {
      ...state.districts.byTile[city.tile]!,
      tile,
      type: 'dist.entertainment_complex',
      builtAs: 'dist.entertainment_complex',
      buildings: [{ id: 'bld.arena', builtAs: 'bld.arena', pillaged: false, turn: 1 }],
    };
  }
  return { state, ctx, first: first!, second: second! };
}

test('WP-069-AC3 AI-420: a Zoo serving two unhappy cities takes priority over a Granary', () => {
  const { state, ctx, first: city } = zooFixture();
  const { attempt } = recorder(state, ctx);
  planCityProduction(state, ctx, [city], {}, null, attempt);
  expect(city.queue[0]).toEqual({ kind: 'building', id: 'bld.zoo' });
});

test.each(['queued', 'stored progress'])(
  'WP-069-AC3 AI-420 DIST-560: a Zoo with %s already covers nearby cities in the planner',
  (status) => {
    const { state, ctx, first, second } = zooFixture();
    if (status === 'queued') first.queue = [{ kind: 'building', id: 'bld.zoo' }];
    else first.progress['building:bld.zoo'] = 10;
    const { attempt } = recorder(state, ctx);
    planCityProduction(state, ctx, [second], {}, null, attempt);
    expect(second.queue[0]).toEqual({ kind: 'building', id: 'bld.granary' });
  },
);

test('WP-069-AC3 AI-290 AI-370 AI-420: an earlier Zoo frees a later city to buy and start its discounted Campus', () => {
  const { state, ctx, units, tiles } = makeState(['gSgAgBgCgDgT'], {
    units: { S: { owner: 0, type: 'unit.settler' }, T: { owner: 0, type: 'unit.settler' } },
  });
  for (const unit of [units.S!, units.T!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  state.tech.civs[0] = research([
    'tech.horseback_riding',
    'tech.scientific_theory',
    'tech.writing',
  ]);
  const [first, second] = Object.values(state.cities);
  for (const [city, tile] of [
    [first!, tiles.A!],
    [second!, tiles.D!],
  ] as const) {
    city.population = 15;
    state.districts.byTile[tile] = {
      ...state.districts.byTile[city.tile]!,
      tile,
      type: 'dist.entertainment_complex',
      builtAs: 'dist.entertainment_complex',
      buildings: [{ id: 'bld.arena', builtAs: 'bld.arena', pillaged: false, turn: 1 }],
    };
  }
  state.civs[0]!.gold = 2000;
  const tile = tiles.C!;
  const plans = { [second!.id]: { [tile]: 'dist.campus' } } as const;
  const { commands, attempt } = recorder(state, ctx);
  planCityProduction(state, ctx, [second!, first!], plans, null, attempt);
  expect(first!.queue[0]).toEqual({ kind: 'building', id: 'bld.zoo' });
  expect(second!.queue[0]).toEqual({ kind: 'district', id: 'dist.campus', tile });
  expect(
    commands.flatMap((command) => (command.type === 'PurchaseTile' ? [command.city] : [])),
  ).toEqual([second!.id]);
});

test('WP-069-AC3 AI-150 AI-330: spend on higher queue-item utility rather than higher raw building value', () => {
  const base = testRuleset();
  const rules = {
    ...base,
    records: { ...base.records, 'bld.granary': { ...base.records['bld.granary'], cost: 1000 } },
  };
  const { state, ctx, units } = makeState(['gSgAgBgCgT'], {
    rules,
    units: { S: { owner: 0, type: 'unit.settler' }, T: { owner: 0, type: 'unit.settler' } },
  });
  for (const unit of [units.S!, units.T!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const [slow, fast] = Object.values(state.cities);
  const item = { kind: 'building', id: 'bld.granary' } as const;
  for (const city of [slow!, fast!]) city.queue = [{ ...item }];
  state.tech.civs[0] = research(['tech.pottery']);
  slow!.population = cityHousing(state, ctx, slow!) - 1;
  fast!.progress['building:bld.granary'] =
    1000 - 3 * cityYields(state, ctx, fast!).production.total;
  state.civs[0]!.gold = 400 + goldPrice(state, ctx.rules, slow!, item);
  const { commands, attempt } = recorder(state, ctx);
  planCityProduction(state, ctx, [slow!, fast!], {}, null, attempt);
  expect(
    commands.flatMap((command) => (command.type === 'PurchaseItem' ? [command.city] : [])),
  ).toEqual([fast!.id]);
});

test.each([0, 30])(
  'WP-069-AC3 AI-290 AI-330: buying the only queued item queues follow-up production with new upkeep %i',
  (maintenance) => {
    const base = testRuleset();
    const { state, ctx, tiles, units } = makeState(['gSgAgBmC'], {
      rules: {
        ...base,
        records: {
          ...base.records,
          'bld.granary': { ...base.records['bld.granary'], maintenance },
        },
      },
      units: { S: { owner: 0, type: 'unit.settler' } },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
    const city = state.cities[state.civs[0]!.capital!]!;
    state.tech.civs[0] = research(['tech.pottery', 'tech.writing']);
    const item = { kind: 'building', id: 'bld.granary' } as const;
    city.queue = [item];
    state.civs[0]!.gold = 400 + goldPrice(state, ctx.rules, city, item);
    const plans = { [city.id]: { [tiles.B!]: 'dist.campus' } } as const;
    const { commands, attempt } = recorder(state, ctx);
    planCityProduction(state, ctx, [city], plans, null, attempt);
    expect(commands[0]).toMatchObject({ type: 'PurchaseItem', city: city.id, item });
    if (maintenance === 0) {
      expect(commands[1]).toMatchObject({ type: 'PurchaseTile', city: city.id, tile: tiles.B });
      expect(city.queue[0]).toEqual({ kind: 'district', id: 'dist.campus', tile: tiles.B });
    } else {
      expect(commands.some(({ type }) => type === 'PurchaseTile')).toBe(false);
      expect(state.civs[0]!.gold).toBe(400);
      expect(city.queue[0]).toEqual({ kind: 'building', id: 'bld.monument' });
    }
  },
);

function cityFixture(human: boolean, foodPerCitizen = 20) {
  const base = testRuleset();
  const fixture = makeState(['g.g.g.g.', ' g.gSgAg.', 'g.gBg.g.'], {
    rules: {
      ...base,
      constants: {
        ...base.constants,
        CITY: { ...base.constants.CITY, FOOD_PER_CITIZEN: foodPerCitizen },
      },
      records: {
        ...base.records,
        'bld.library': { ...base.records['bld.library'], specialistSlots: 1 },
        'bld.university': { ...base.records['bld.university'], specialistSlots: 1 },
      },
    },
    civs: [{ civType: 'civ.rome', human }, { civType: 'civ.korea' }],
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const { state, ctx, units } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', unit: units.S!, civ: 0 }, ctx).ok).toBe(true);
  state.tech.civs[0] = research(['tech.astrology', 'tech.writing']);
  return { ...fixture, city: state.cities[state.civs[0]!.capital!]! };
}

test('WP-069-AC2 WP-069-AC4 WP-069-AC5 WP-069-AC6 AI-350 AI-360 DIST-960: the same deterministic whole-city plan serves AI and the human host without mutating the state', () => {
  const { state, ctx, tiles, city } = cityFixture(true);
  expect(districtCapacity(state, ctx, city).max).toBe(1);
  const before = hashState(state);
  const acceptedTiles = new Set([tiles.A!, tiles.B!]);
  const narrow = planCity(state, ctx, city, { explored: (tile) => acceptedTiles.has(tile) });
  expect(narrow.map(({ tile }) => tile)).toEqual([...acceptedTiles].sort((a, b) => a - b));
  expect(narrow.map(({ kind }) => kind).sort()).toEqual(['dist.campus', 'dist.holy_site']);
  const hosted = suggestLayout(state, ctx.rules, 0, city.id);
  expect(hosted).toHaveLength(2);
  expect(hosted).toEqual(
    planCity(state, ctx, city, { explored: (tile) => isExplored(state, 0, tile) }),
  );
  expect(suggestLayout(state, ctx.rules, 1, city.id)).toEqual([]);
  expect(suggestLayout(state, ctx.rules, 0, city.id)).toEqual(hosted);
  expect(hashState(state)).toBe(before);
  expect(state.districts.pins).toEqual({});
});

test('WP-069-AC2 AI-350 AI-360: the AI records its plan and planning turn in its own memory, not pins', () => {
  const { state, ctx, city } = cityFixture(false);
  const turn = state.meta.turn;
  const commands = planCivTurn(state, 0, ctx);
  const memory = commands.find((command) => command.type === 'SetAIMemory');
  expect(memory?.memory.timers[`plan.${city.id}`]).toBe(turn);
  expect(Object.values(memory?.memory.cityPlans[city.id] ?? {}).sort()).toEqual([
    'dist.campus',
    'dist.holy_site',
  ]);
  expect(commands.some(({ type }) => type === 'SetPin')).toBe(false);
  expect(state.districts.pins).toEqual({});
});

test('WP-069-AC2 AI-350: unlocking Writing adds a Campus even if its reservation lowers the score', () => {
  const { state, ctx, city } = cityFixture(false);
  expect(
    applyCommand(
      state,
      {
        type: 'SetQueue',
        city: city.id,
        civ: 0,
        items: [{ kind: 'unit', id: 'unit.warrior' }],
        repeat: false,
      },
      ctx,
    ).ok,
  ).toBe(true);
  state.tech.civs[0]!.known = ['tech.astrology'];
  planCivTurn(state, 0, ctx);
  expect(Object.values(state.ai[0]!.cityPlans[city.id]!)).toEqual(['dist.holy_site']);

  state.meta.activeCiv = 0;
  state.meta.phase = 'ai';
  state.meta.turn++;
  state.tech.civs[0]!.known.push('tech.writing');
  planCivTurn(state, 0, ctx);
  expect(Object.values(state.ai[0]!.cityPlans[city.id]!).sort()).toEqual([
    'dist.campus',
    'dist.holy_site',
  ]);
});

test('WP-069-AC2 AI-040 AI-360: unexplored mountains do not affect the choice between Campus sites', () => {
  const { state, ctx, city, tiles } = cityFixture(false);
  state.tech.civs[0]!.known = ['tech.writing'];
  const sites = [tiles.A!, tiles.B!];
  const explored = new Set([city.tile, ...sites]);
  const plan = () => planCity(state, ctx, city, { explored: (tile) => explored.has(tile) });
  const before = plan();
  expect(before).toHaveLength(1);
  const selected = before[0]!.tile;
  const other = sites.find((tile) => tile !== selected)!;
  const hidden = neighbours(state, other).find(
    (tile) => !explored.has(tile) && !neighbours(state, selected).includes(tile),
  )!;
  expect(hidden).toBeDefined();
  state.map.tiles[hidden]!.relief = 'mountain';
  expect(plan()).toEqual(before);
  explored.add(hidden);
  expect(plan()).toEqual([{ tile: other, kind: 'dist.campus' }]);
});

test('WP-069-AC2 AI-040 AI-360 DIST-960: a mapped mountain still informs both planners after the scout leaves', () => {
  const { state, ctx, units, tiles } = makeState(['gSgApBmMgRg.'], {
    units: { S: { owner: 0, type: 'unit.settler' }, R: { owner: 0, type: 'unit.scout' } },
    tiles: { A: { relief: 'hills' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', unit: units.S!, civ: 0 }, ctx).ok).toBe(true);
  state.tech.civs[0] = research(['tech.writing']);
  const city = state.cities[state.civs[0]!.capital!]!;
  const mountain = tiles.M!;
  const suggests = () => suggestLayout(state, ctx.rules, 0, city.id);
  expect(isVisible(ctx, 0, mountain)).toBe(true);
  expect(suggests()).toEqual([{ tile: tiles.B, kind: 'dist.campus' }]);

  delete state.units[units.R!];
  initialVisibility(state, ctx);
  rebuildVisibility(state, ctx);
  expect(isVisible(ctx, 0, mountain)).toBe(false);
  expect(isExplored(state, 0, mountain)).toBe(true);
  expect(suggests()).toEqual([{ tile: tiles.B, kind: 'dist.campus' }]);
  expect(planCity(state, ctx, city, { explored: (tile) => isExplored(state, 0, tile) })).toEqual(
    suggests(),
  );
});
