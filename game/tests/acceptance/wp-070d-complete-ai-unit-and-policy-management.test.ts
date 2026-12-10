import { expect, test } from 'vitest';
import { planCityProduction } from '#ai/civicEconomy.ts';
import { planCivTurn } from '#ai/plan.ts';
import { manageUnits, spendCharges, wantedBuilders } from '#ai/unitManagement.ts';
import { aiView } from '#ai/view.ts';
import {
  applyCommand,
  chopAmount,
  cityYields,
  hashState,
  productionRemaining,
} from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

test('WP-070d-AC1 AI-390: a chop that loses worked production must still save a turn', () => {
  const { state, ctx, tiles, units } = makeState(['gCgB'], {
    units: { C: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.builder' } },
    tiles: { B: { feature: 'feat.woods' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  city.population = 2;
  const item = { kind: 'unit', id: 'unit.settler' } as const;
  city.queue = [item];
  const tile = tiles.B!;
  city.worked = [tile];
  const rate = cityYields(state, ctx, city).production.total;
  const gain = chopAmount(state, ctx, 0, tile).production;
  city.overflow = productionRemaining(state, ctx.rules, city, item) - (gain + rate * 2);
  expect(aiView(state, 0, ctx).management.chopSavesTurn(city, tile)).toBe(true);
  const projected = structuredClone(state);
  projected.map.tiles[tile]!.feature = null;
  const nextRate = cityYields(projected, ctx, projected.cities[city.id]!).production.total;
  const remaining = rate * Math.ceil(gain / (rate - nextRate));
  city.overflow = 0;
  city.progress['unit:unit.settler'] =
    productionRemaining(state, ctx.rules, city, item) - remaining;
  expect(Math.ceil((remaining - gain) / nextRate)).toBe(Math.ceil(remaining / rate));
  const before = hashState(state);
  expect(aiView(state, 0, ctx).management.chopSavesTurn(city, tile)).toBe(false);
  expect(hashState(state)).toBe(before);
});

test('WP-070d-AC1 AI-290 AI-390: Builder demand and planned districts use the same utility scale', () => {
  const { state, ctx, tiles, units } = makeState(['gCgAgBmM'], {
    units: { C: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.B!;
  Object.assign(state.map.tiles[tile]!, { owner: 0, city: city.id });
  state.tech.civs[0] = {
    known: ['tech.writing'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  planCityProduction(
    state,
    ctx,
    [city],
    { [city.id]: { [tile]: 'dist.campus' } },
    null,
    (command) => !!command && applyCommand(state, command, ctx).ok,
    2,
  );
  expect(city.queue).toEqual([{ kind: 'unit', id: 'unit.builder' }]);
});

test.each([1, 2, 3])(
  'WP-070d-AC2 AI-330 AI-670: upgrades and purchases share the cap of %i',
  (cap) => {
    const rules = withRules(testRuleset(), {
      constants: { AI: { AI_PURCHASES_PER_TURN: cap } },
    });
    const { state, ctx, tiles, units } = makeState(['gCgAgBg.'], {
      rules,
      gold: { 0: 1000 },
      units: {
        C: { owner: 0, type: 'unit.settler' },
        A: { owner: 0, type: 'unit.archer', xp: 4 },
        B: { owner: 0, type: 'unit.archer', xp: 8 },
      },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
    const city = state.cities[state.civs[0]!.capital!]!;
    for (const tile of [tiles.A!, tiles.B!]) state.map.tiles[tile]!.owner = 0;
    city.queue = [{ kind: 'building', id: 'bld.granary' }];
    state.tech.civs[0] = {
      known: ['tech.pottery', 'tech.archery', 'tech.machinery'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    const spending = planCivTurn(state, 0, ctx).flatMap<number | string>((command) =>
      command.type === 'UpgradeUnit'
        ? [command.unit]
        : command.type === 'PurchaseItem'
          ? ['purchase']
          : [],
    );
    expect(spending).toEqual(
      cap === 3 ? [units.B, units.A, 'purchase'] : [units.B, units.A].slice(0, cap),
    );
  },
);

test('WP-070d-AC3 AI-750: AI adopts an available free policy without spending banked culture', () => {
  const { state, ctx, units } = makeState(['gC'], {
    units: { C: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  state.culture.civs[0] = {
    policies: [],
    treesCompleted: [],
    culture: 0,
    lifetime: 0,
    freePolicies: 1,
  };
  expect(planCivTurn(state, 0, ctx)).toContainEqual({
    type: 'AdoptPolicy',
    civ: 0,
    policy: 'pol.tradition_opener',
  });
  expect(state.culture.civs[0]).toMatchObject({ freePolicies: 0, culture: 0 });
});

test('WP-070d-AC1 AI-390: clear a planned district tile but preserve Woods next to a Holy Site', () => {
  const { state, ctx, tiles, units } = makeState(['gCgAgB'], {
    units: {
      C: { owner: 0, type: 'unit.settler' },
      A: { owner: 0, type: 'unit.builder' },
      B: { owner: 0, type: 'unit.builder' },
    },
    tiles: { A: { feature: 'feat.woods' }, B: { feature: 'feat.woods' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.map.tiles[tiles.C!]!.city!;
  state.tech.civs[0] = {
    known: ['tech.mining'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const tile = state.map.tiles[tiles.B!]!;
  tile.owner = 0;
  tile.city = city;
  const commands: Command[] = [];
  spendCharges(
    aiView(state, 0, ctx),
    0,
    { [city]: { [tiles.A!]: 'dist.campus', [tiles.B!]: 'dist.holy_site' } },
    (command) => {
      if (!command || !applyCommand(state, command, ctx).ok) return false;
      commands.push(command);
      return true;
    },
  );
  expect(commands).toEqual([{ type: 'RemoveFeature', civ: 0, unit: units.B }]);
  expect(state.map.tiles[tiles.A!]!.feature).toBe('feat.woods');
  expect(tile.feature).toBeNull();
});

test('WP-070d-AC2 WP-070d-AC4 WP-070d-AC5 AI-670: spend the reserve in XP order and reject an invalid upgrade unchanged', () => {
  function run() {
    const { state, ctx, tiles, units } = makeState(['gAgBg.'], {
      gold: { 0: 300 },
      units: {
        A: { owner: 0, type: 'unit.archer', xp: 5 },
        B: { owner: 0, type: 'unit.archer', xp: 12 },
      },
    });
    state.tech.civs[0] = {
      known: ['tech.archery', 'tech.machinery'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    const commands: Command[] = [];
    const before = hashState(state);
    expect(applyCommand(state, { type: 'UpgradeUnit', civ: 0, unit: units.A! }, ctx).ok).toBe(
      false,
    );
    expect(hashState(state)).toBe(before);
    for (const tile of [tiles.A!, tiles.B!]) state.map.tiles[tile]!.owner = 0;
    manageUnits(
      () => aiView(state, 0, ctx),
      0,
      (command) => {
        if (!command || !applyCommand(state, command, ctx).ok) return false;
        commands.push(command);
        return true;
      },
    );
    expect(commands).toEqual([{ type: 'UpgradeUnit', civ: 0, unit: units.B }]);
    expect(state.civs[0]!.gold).toBe(1000);
    return { commands, hash: hashState(state) };
  }
  expect(run()).toEqual(run());
});

test('WP-070d-AC2 AI-660 AI-680: take a legal naval promotion and disband one weakest unsupplied unit', () => {
  const rules = withRules(testRuleset(), {
    'units.json': { 'unit.warrior': { resource: 'res.iron' } },
  });
  const { state, ctx, units } = makeState(['~SgAgB'], {
    rules,
    units: {
      S: { type: 'unit.galley', owner: 0, xp: 10 },
      A: { type: 'unit.warrior', owner: 0, hp: 40 },
      B: { type: 'unit.warrior', owner: 0 },
    },
  });
  const commands: Command[] = [];
  manageUnits(
    () => aiView(state, 0, ctx),
    0,
    (command) => {
      if (!command || !applyCommand(state, command, ctx).ok) return false;
      commands.push(command);
      return true;
    },
  );
  expect(commands).toEqual([
    { type: 'Promote', civ: 0, unit: units.S, promotion: 'promo.helmsman' },
    { type: 'DisbandUnit', civ: 0, unit: units.A },
  ]);
  expect(state.units[units.B!]).toBeDefined();
});

test('WP-070d-AC2 AI-680: a deficit disbands the Scout before equal-upkeep military', () => {
  const rules = withRules(testRuleset(), {
    'units.json': { 'unit.scout': { upkeep: 2 }, 'unit.warrior': { upkeep: 2 } },
  });
  const { state, ctx, units } = makeState(['gSgWgB'], {
    rules,
    units: {
      S: { type: 'unit.scout', owner: 0 },
      W: { type: 'unit.warrior', owner: 0, hp: 10 },
      B: { type: 'unit.builder', owner: 0 },
    },
  });
  state.civs[0]!.deficitTurns = 1;
  manageUnits(
    () => aiView(state, 0, ctx),
    0,
    (command) => !!command && applyCommand(state, command, ctx).ok,
  );
  expect(state.units[units.S!]).toBeUndefined();
  expect(state.units[units.W!]).toBeDefined();
  expect(state.units[units.B!]).toBeDefined();
});

test('WP-070d-AC1 WP-070d-AC6 AI-390: count shared positive Builder jobs without a Builder', () => {
  const { state, ctx, units, tiles } = makeState(['gAgCgB'], {
    units: { C: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const view = aiView(state, 0, ctx);
  const city = view.cities[0]!;
  const before = hashState(state);
  expect(wantedBuilders(view, 0, {})).toBe(1);
  expect(
    wantedBuilders(view, 0, {
      [city.id]: { [tiles.A!]: 'dist.campus', [tiles.B!]: 'dist.holy_site' },
    }),
  ).toBe(0);
  expect(hashState(state)).toBe(before);
});

test('WP-070d-AC1 AI-395: only one Legion spends a charge on a road job', () => {
  const rules = withRules(testRuleset(), {
    'units.json': {
      'unit.legion': {
        class: 'uclass.melee',
        domain: 'land',
        era: 'era.classical',
        tech: 'tech.iron_working',
        cs: 20,
        rs: null,
        bombard: null,
        range: null,
        moves: 2,
        sight: 2,
        cost: 30,
        resource: null,
        upkeep: 0,
        upgradesTo: null,
        replaces: null,
        charges: 1,
        effects: [],
        goldPurchase: true,
      },
    },
  });
  const { state, ctx, tiles, units } = makeState(['gCgAg.gBgD'], {
    rules,
    tiles: { B: { feature: 'feat.woods' } },
    units: {
      C: { type: 'unit.settler', owner: 0 },
      D: { type: 'unit.settler', owner: 0 },
      A: { type: 'unit.legion', owner: 0 },
      B: { type: 'unit.legion', owner: 0 },
    },
  });
  for (const unit of [units.C!, units.D!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: ['tech.mining'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const commands: Command[] = [];
  spendCharges(
    aiView(state, 0, ctx),
    0,
    { [state.map.tiles[tiles.D!]!.city!]: { [tiles.B!]: 'dist.campus' } },
    (command) => {
      if (!command || !applyCommand(state, command, ctx).ok) return false;
      commands.push(command);
      return true;
    },
  );
  expect(commands).toEqual([{ type: 'BuildRoad', civ: 0, unit: units.A }]);
  expect(state.map.tiles[tiles.A!]!.road).toBe(true);
  expect(state.units[units.B!]!.charges).toBe(1);
});
