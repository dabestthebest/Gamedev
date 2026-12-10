import { expect, test } from 'vitest';
import { recruitScouts } from '#ai/automation.ts';
import { planAutomation } from '#ai/plan.ts';
import { scoutJob } from '#ai/unitJobs.ts';
import { aiView } from '#ai/view.ts';
import { createBitset, encodeBitset, setBit } from '#core/bitset.ts';
import { createController } from '#host/controller.ts';
import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

const controllerSetup = (setup: ReturnType<typeof makeState>['state']['meta']['setup']) =>
  ({
    ...setup,
    mapSize: 'mapsize.small',
    barbarians: 'off',
    villages: false,
  }) as const;

test('WP-070-AC6 ARCH-510 WORLD-550: refused End Turn surfaces applied automation events', async () => {
  const rules = testRuleset();
  const { state, tiles, units } = makeState(['gSgVg.'], {
    rules,
    units: { S: { owner: 0, type: 'unit.scout' } },
  });
  state.world.villages.push(tiles.V!);
  state.units[units.S!]!.order = { kind: 'explore' };
  const save = await createSave(
    state,
    { name: 'Exploring scout', gameId: 'wp070', buildId: 'test', playSeconds: 0 },
    'quick',
  );
  const controller = createController(controllerSetup(state.meta.setup), rules, undefined, () => [
    { type: 'MoveUnit', civ: 0, unit: units.S!, path: [tiles.V!] },
  ]);
  await controller.load(new Uint8Array(await save.data.arrayBuffer()));

  const result = await controller.dispatchAsync({ type: 'EndTurn', civ: 0, force: true });

  expect(result).toMatchObject({
    ok: false,
    reason: 'ERR_TURN_BLOCKED',
    params: { kind: 'villageReward' },
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'UnitMoved', unit: units.S }),
      expect.objectContaining({ type: 'VillageEntered', unit: units.S, tile: tiles.V }),
    ]),
  });
  expect(controller.state.meta.turn).toBe(state.meta.turn);
  expect(controller.state.units[units.S!]!.tile).toBe(tiles.V);
  expect(controller.state.world.villageOffers[0]?.tile).toBe(tiles.V);
  expect(controller.commandLog('test').commands.map(({ type }) => type)).toEqual(['MoveUnit']);
});

test('WP-070-AC1 WP-070-AC3 WP-070-AC5 AI-410: human explorers choose a village deterministically, then sleep without a frontier', () => {
  function run(village: boolean) {
    const { state, ctx, tiles, units } = makeState(['gSgVg.'], {
      units: { S: { owner: 0, type: 'unit.scout' } },
    });
    if (village) state.world.villages.push(tiles.V!);
    state.units[units.S!]!.order = { kind: 'explore' };
    return { unit: units.S, village: tiles.V, commands: planAutomation(state, 0, ctx) };
  }
  const first = run(true);
  expect(first.commands).toEqual([
    { type: 'MoveUnit', civ: 0, unit: first.unit, path: [first.village] },
  ]);
  expect(run(true)).toEqual(first);
  const idle = run(false);
  expect(idle.commands).toEqual([
    { type: 'SetUnitOrder', civ: 0, unit: idle.unit, order: 'sleep' },
  ]);
});

test('WP-070-AC2 AI-380 AI-400: human Builders choose improvements without harvesting', () => {
  const { state, ctx, units } = makeState(['gCgBg.'], {
    units: { C: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.builder' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  state.units[units.B!]!.order = { kind: 'automate' };
  expect(planAutomation(state, 0, ctx)).toEqual([
    { type: 'BuildImprovement', civ: 0, unit: units.B, improvement: 'imp.farm' },
  ]);
});

test.each([
  { boost: false, full: false, target: 'M' },
  { boost: true, full: false, target: 'F' },
  { boost: true, full: true, target: 'M' },
] as const)(
  'WP-070-AC2 AI-380: Builder scores unearned eurekas and strategic capacity ($boost, $full)',
  ({ boost, full, target }) => {
    const rules = withRules(testRuleset(), {
      'units.json': { 'unit.warrior': { resource: 'res.iron' } },
      'improvements.json': { 'imp.mine': { yields: { production: 2 } } },
    });
    const { state, ctx, tiles, units } = makeState(['gMgCgF', ' gBg.gW'], {
      rules,
      units: {
        C: { owner: 0, type: 'unit.settler' },
        B: { owner: 0, type: 'unit.builder' },
        W: { owner: 0, type: 'unit.warrior' },
      },
      tiles: {
        M: { resource: 'res.iron', relief: 'hills' },
        C: { resource: 'res.iron' },
      },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
    state.cities[state.map.tiles[tiles.C!]!.city!]!.worked = [tiles.F!];
    state.tech.civs[0] = {
      known: ['tech.mining', 'tech.bronze_working'],
      queue: [],
      progress: {},
      boosted: boost ? { 'tech.iron_working': 30, 'tech.the_wheel': 30 } : {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    state.meta.strategicSlotsPerSource = full ? 1 : 2;
    state.units[units.B!]!.order = { kind: 'automate' };
    const commands = planAutomation(state, 0, ctx);
    expect(commands[0]).toMatchObject({ type: 'MoveUnit', unit: units.B });
    expect(state.units[units.B!]!.tile).toBe(tiles[target]);
  },
);

test('WP-070-AC4 AI-400 AI-740: End Turn dispatch starts the automated Trader route', async () => {
  const { state, ctx, units, tiles } = makeState(['gAgTg.g.gBg.'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      T: { owner: 0, type: 'unit.trader' },
    },
  });
  for (const unit of [units.A!, units.B!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  state.cities[state.map.tiles[tiles.B!]!.city!]!.population = 4;
  state.tech.civs[0] = {
    known: ['tech.the_wheel'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const trader = state.units[units.T!]!;
  trader.tile = tiles.A!;
  trader.homeCity = state.map.tiles[tiles.A!]!.city;
  trader.order = { kind: 'automate' };
  const save = await createSave(
    state,
    { name: 'Automated Trader', gameId: 'wp070', buildId: 'test', playSeconds: 0 },
    'quick',
  );
  const controller = createController(controllerSetup(state.meta.setup), ctx.rules);
  await controller.load(new Uint8Array(await save.data.arrayBuffer()));
  controller.dispatch({ type: 'EndTurn', civ: 0, force: false });
  expect(controller.commandLog('test').commands[0]).toMatchObject({
    type: 'StartTradeRoute',
    unit: units.T,
    destination: state.map.tiles[tiles.B!]!.city,
  });
});

test('WP-070-AC3 AI-410: a Scout without a frontier disbands at home only above military target', () => {
  const { state, ctx } = makeState(['gAgWg.'], {
    units: {
      A: [
        { owner: 0, type: 'unit.settler' },
        { owner: 0, type: 'unit.scout' },
      ],
      W: { owner: 0, type: 'unit.warrior' },
    },
  });
  const own = Object.values(state.units);
  const settler = own.find(({ type }) => type === 'unit.settler')!;
  const scout = own.find(({ type }) => type === 'unit.scout')!;
  const warrior = own.find(({ type }) => type === 'unit.warrior')!;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: settler.id }, ctx).ok).toBe(true);
  expect(scoutJob(aiView(state, 0, ctx), scout, false)).toMatchObject({
    type: 'DisbandUnit',
    unit: scout.id,
  });
  delete state.units[warrior.id];
  expect(scoutJob(aiView(state, 0, ctx), scout, false)).toBeUndefined();
});

test('WP-070-AC3 AI-410: retirement ends Scout recruitment and Navigation enables a coastal naval scout', () => {
  const { state, ctx, units } = makeState(['gA~.~.~.~.~.~.~.'], {
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const selected = () => {
    const items: string[] = [];
    recruitScouts(aiView(state, 0, ctx), (command) => {
      if (command?.type !== 'SetQueue' || command.items[0]?.kind !== 'unit') return false;
      items.push(command.items[0].id);
      return true;
    });
    return items;
  };
  expect(selected()).toEqual(['unit.scout']);
  state.meta.turn = ctx.rules.constants.AI!.SCOUT_RETIRE_TURN!;
  expect(selected()).toEqual([]);
  state.tech.civs[0] = {
    known: ['tech.sailing', 'tech.navigation'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  expect(selected()).toEqual(['unit.caravel']);
  const all = [...state.map.tiles.keys()];
  const bits = createBitset(all.length);
  for (const tile of all) setBit(bits, tile);
  state.civs[0]!.explored = encodeBitset(bits);
  expect(selected()).toEqual([]);
});
