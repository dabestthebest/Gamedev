import { expect, test } from 'vitest';
import { aiView } from '#ai/view.ts';
import { planCityProduction } from '#ai/civicEconomy.ts';
import { moveMissionaries, spendFaith } from '#ai/religion.ts';
import { planBatch } from '#host/syncAIHost.ts';
import {
  applyCommand,
  adjacency,
  districtCost,
  hashState,
  rebuildVisibility,
  religiousPrice,
  spreadPreview,
  validateCommand,
} from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { settleContact } from '#rules/diplomacy/contact.ts';
import { distributeFollowers, majorityOf } from '#rules/religion/followers.ts';
import { initialVisibility } from '#rules/visibility/memory.ts';
import { computeVisible } from '#rules/visibility/sight.ts';
import { makeState } from '#tests/support/makeState.ts';

const buddhism = 'religion.buddhism';
const islam = 'religion.islam';

function fixture() {
  const { state, ctx, tiles, units } = makeState(['gSgHg.g.g.g.g.g.g.g.g.g.g.g.g.g.g.gFgY'], {
    activeCiv: 1,
    turn: 60,
    units: {
      S: { owner: 1, type: 'unit.settler' },
      Y: { owner: 0, type: 'unit.settler' },
      F: { owner: 0, type: 'unit.missionary' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[1]!.capital!]!;
  state.meta.activeCiv = 0;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.Y! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  const foreign = state.cities[state.civs[0]!.capital!]!;
  state.units[units.F!]!.charges = 2;
  state.religion.missionaries[units.F!] = { religion: islam, strength: 100 };
  for (const [id, founder, holyCity] of [
    [buddhism, 1, city.id],
    [islam, 0, foreign.id],
  ] as const)
    state.religion.religions[id] = {
      id,
      founder,
      holyCity,
      customName: null,
      beliefs: [],
      enhanced: false,
      founded: 1,
    };
  state.religion.pantheons[1] = 'bel.god_of_the_sea';
  const record = state.religion.cities[city.id]!;
  const pressure = (own: number, rival: number) => {
    record.pressure = { [buddhism]: own, [islam]: rival };
    record.followers = distributeFollowers(record.pressure, city.population);
    record.majority = majorityOf(record.followers, city.population);
  };
  return { state, ctx, city, foreign, tiles, units, pressure };
}

test('AI-730 launches a legal Inquisition only when the pre-purchase reserve is met', () => {
  const { state, ctx, city, pressure } = fixture();
  pressure(100, 900);
  const price = religiousPrice(state, ctx, city, 'inquisition');
  const reserve = ctx.rules.constants.AIWORLD!.FAITH_RESERVE_PCT!;
  const bank = Math.ceil((price * 100) / (100 - reserve));
  state.civs[1]!.faith = bank - 1;
  const launch = { type: 'LaunchInquisition', civ: 1, city: city.id } as const;
  expect(planBatch(state, ctx.rules).commands).not.toContainEqual(launch);
  state.civs[1]!.faith = bank;
  const before = hashState(state);
  const batch = planBatch(state, ctx.rules);
  expect(batch.commands).toContainEqual(launch);
  expect(hashState(state)).toBe(before);
  for (const command of batch.commands) expect(applyCommand(state, command, ctx).ok).toBe(true);
});

test('AI-730 responds to a visible adjacent Missionary but does not read a hidden rival city', () => {
  const { state, ctx, city, foreign, tiles, units, pressure } = fixture();
  pressure(900, 100);
  const read = () => aiView(state, 1, ctx).religionPlanning();
  expect(read().inquisition).toEqual([]);
  expect(read().sites.map(({ id }) => id)).not.toContain(foreign.id);
  state.units[units.F!]!.tile = tiles.H!;
  expect(read().inquisition.map(({ city }) => city)).toEqual([city.id]);
});

test('REL-660 preview uses the same integer pressure reduction and majority rule as spreading', () => {
  const { ctx } = fixture();
  expect(spreadPreview(ctx.rules, { population: 8 }, { none: 800 }, buddhism)).toBeNull();
  expect(
    spreadPreview(ctx.rules, { population: 8 }, { none: 600, [buddhism]: 400 }, buddhism),
  ).toBe(buddhism);
});

test('AI-710 prioritizes the first Holy Site over a Campus and follows with a Shrine', () => {
  const { state, ctx, city, tiles } = fixture();
  state.tech.civs[1] = {
    known: ['tech.astrology', 'tech.writing'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  city.population = 4;
  const holy = tiles.H!;
  const campus = holy + 1;
  state.map.tiles[campus]!.owner = 1;
  state.map.tiles[campus]!.city = city.id;
  const plans = { [city.id]: { [holy]: 'dist.holy_site', [campus]: 'dist.campus' } } as const;
  const attempt = (command: Parameters<typeof applyCommand>[1] | undefined) =>
    !!command && applyCommand(state, command, ctx).ok;
  const produce = () => planCityProduction(state, ctx, [city], plans, 'science', attempt);
  produce();
  expect(city.queue[0]).toEqual({ kind: 'district', id: 'dist.holy_site', tile: holy });
  Object.assign(state.districts.byTile[holy]!, {
    complete: true,
    progress: state.districts.byTile[holy]!.cost,
  });
  city.queue = [];
  produce();
  expect(city.queue[0]).toEqual({ kind: 'building', id: 'bld.shrine' });
});

function externalMission() {
  const { state, ctx, tiles, units } = makeState(['gSgHg.g.gTg.gOg.gYg.'], {
    activeCiv: 1,
    turn: 60,
    units: {
      S: { owner: 1, type: 'unit.settler' },
      T: { owner: 1, type: 'unit.settler' },
      O: { owner: 1, type: 'unit.scout' },
      Y: { owner: 0, type: 'unit.settler' },
    },
  });
  for (const id of [units.S!, units.T!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: id }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.Y! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  const city = state.civs[1]!.capital!;
  const foreign = state.civs[0]!.capital!;
  state.religion.religions[buddhism] = {
    id: buddhism,
    founder: 1,
    holyCity: city,
    customName: null,
    beliefs: [],
    enhanced: false,
    founded: 1,
  };
  const sources = Object.values(state.cities).filter(({ owner }) => owner === 1);
  for (const source of sources)
    Object.assign(state.religion.cities[source.id]!, {
      pressure: { [buddhism]: 100 },
      followers: { [buddhism]: source.population },
      majority: buddhism,
    });
  const site = tiles.H!;
  state.districts.byTile[site] = {
    ...state.districts.byTile[state.cities[city]!.tile]!,
    tile: site,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    buildings: [{ id: 'bld.shrine', builtAs: 'bld.shrine', turn: 60, pillaged: false }],
  };
  rebuildVisibility(state, ctx);
  state.civs[1]!.faith = 3000;
  const target = state.religion.cities[foreign]!;
  const view = () => aiView(state, 1, ctx);
  const numbers: Record<string, number> = {};
  const commands: Command[] = [];
  const attempt = (command: Command | undefined) => {
    if (!command || !applyCommand(state, command, ctx).ok) return false;
    commands.push(command);
    return true;
  };
  const run = () => spendFaith(1, view, numbers, attempt);
  return { state, ctx, city, foreign, target, view, numbers, commands, attempt, run };
}

test('AI-730 buys an external Missionary for a visible flip inside its pressure network', () => {
  const { state, ctx, city, foreign, target, view, numbers, commands, attempt, run } =
    externalMission();
  target.pressure.none = 800;
  run();
  expect(commands).toEqual([]);
  target.pressure.none = 100;
  settleContact(state, ctx);
  const promises = state.diplomacy.views['0>1']!.promises;
  promises.push({ kind: 'promise.stop_converting', state: 'active', made: 60, until: 70 });
  run();
  expect(commands).toEqual([]);
  promises.pop();
  run();
  expect(commands[0]).toMatchObject({
    type: 'PurchaseItem',
    currency: 'faith',
    city,
    item: { kind: 'unit', id: 'unit.missionary' },
  });
  expect(Object.values(numbers)).toEqual([foreign]);
  const missionary = view().religionPlanning().missionaries[0]!.unit;
  missionary.tile = state.cities[foreign]!.tile - 1;
  missionary.moves = missionary.maxMoves;
  rebuildVisibility(state, ctx);
  moveMissionaries(1, view, numbers, attempt);
  expect(commands.at(-1)).toMatchObject({
    type: 'SpreadReligion',
    city: foreign,
    unit: missionary.id,
  });
  expect(target.majority).toBe(buddhism);
});

test('AI-730 replaces an obsolete Missionary when the all-religions cap blocks a viable purchase', () => {
  const { state, ctx, city, foreign, target, view, commands, run } = externalMission();
  const buy = {
    type: 'PurchaseItem',
    civ: 1,
    city,
    currency: 'faith',
    item: { kind: 'unit', id: 'unit.missionary' },
  } as const;
  const source = state.religion.cities[city]!;
  source.majority = islam;
  const cap = ctx.rules.constants.REL!.MISSIONARY_CAP!;
  for (let i = 0; i < cap; i++) expect(applyCommand(state, buy, ctx).ok).toBe(true);
  state.civs[1]!.faith = 3000;
  source.majority = buddhism;
  expect(validateCommand(state, buy, ctx)).toMatchObject({ reason: 'ERR_REL_MISSIONARY_CAP' });

  target.pressure.none = 800;
  run();
  expect(commands).toEqual([]);
  target.pressure.none = 100;
  run();
  expect(commands.map(({ type }) => type)).toEqual(['DisbandUnit', 'PurchaseItem']);
  expect(
    view()
      .religionPlanning()
      .missionaries.map(({ religion }) => religion)
      .sort(),
  ).toEqual([buddhism, islam].sort());
  expect(
    Object.values(view().religionPlanning().sites).find(({ id }) => id === foreign)?.majority,
  ).not.toBe(buddhism);
});

test('AI-730 does not buy for a flip that Missionary attrition prevents', () => {
  const { state, ctx, city, foreign, target, view, commands, run } = externalMission();
  const sourceTile = state.cities[city]!.tile;
  const targetCity = state.cities[foreign]!;
  state.map.tiles[sourceTile + 1]!.relief = 'hills';
  for (let tile = sourceTile + 1; tile < targetCity.tile; tile++) {
    if (Object.values(state.cities).some((entry) => entry.tile === tile)) continue;
    if (state.districts.byTile[tile]) continue;
    Object.assign(state.map.tiles[tile]!, { owner: 0, city: foreign });
  }
  rebuildVisibility(state, ctx);
  const route = view().religionPlanning().route(sourceTile, targetCity.tile);
  expect(route!.turns).toBeGreaterThan(1);
  expect(state.map.tiles[route!.path.filter(({ turn }) => turn === 1).at(-1)!.tile]!.owner).toBe(0);
  target.pressure.none = 500;
  expect(spreadPreview(ctx.rules, targetCity, target.pressure, buddhism)).toBe(buddhism);
  expect(
    spreadPreview(
      ctx.rules,
      targetCity,
      target.pressure,
      buddhism,
      100 - ctx.rules.constants.REL!.MISSIONARY_ATTRITION_PCT!,
    ),
  ).not.toBe(buddhism);
  run();
  expect(commands).toEqual([]);
});

test('AI-730 keeps the only Missionary that can see a replacement target', () => {
  const { state, ctx, city, foreign, target, view, commands, run } = externalMission();
  const source = state.religion.cities[city]!;
  const buy = {
    type: 'PurchaseItem',
    civ: 1,
    city,
    currency: 'faith',
    item: { kind: 'unit', id: 'unit.missionary' },
  } as const;
  source.majority = islam;
  expect(applyCommand(state, buy, ctx).ok).toBe(true);
  source.majority = buddhism;
  expect(applyCommand(state, buy, ctx).ok).toBe(true);
  const [obsolete, current] = view().religionPlanning().missionaries;
  const foreignTile = state.cities[foreign]!.tile;
  Object.values(state.units).find(({ type }) => type === 'unit.scout')!.tile =
    state.cities[city]!.tile;
  obsolete!.unit.tile = foreignTile - 1;
  state.religion.missionaries[current!.unit.id]!.strength = 1;
  state.civs[1]!.faith = 3000;
  target.pressure.none = 100;
  initialVisibility(state, ctx);
  expect(
    view()
      .religionPlanning()
      .sites.map(({ id }) => id),
  ).toContain(foreign);
  const units = { ...state.units };
  delete units[obsolete!.unit.id];
  expect(computeVisible({ ...state, units }, ctx, 1).has(foreignTile)).toBe(false);

  run();
  expect(commands).toEqual([]);
  expect(
    view()
      .religionPlanning()
      .sites.map(({ id }) => id),
  ).toContain(foreign);
});

test('AI-730 buys zero internal Missionaries for three cities and one for four', () => {
  const { state, ctx, tiles, units } = makeState(['gSgHg.g.gAg.g.g.gBg.g.g.gCg.g.g.gD'], {
    activeCiv: 1,
    turn: 60,
    units: Object.fromEntries(
      ['S', 'A', 'B', 'C', 'D'].map((label) => [label, { owner: 1, type: 'unit.settler' }]),
    ),
  });
  for (const unit of Object.values(units))
    expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit }, ctx).ok).toBe(true);
  const capital = state.cities[state.civs[1]!.capital!]!;
  state.religion.religions[buddhism] = {
    id: buddhism,
    founder: 1,
    holyCity: capital.id,
    customName: null,
    beliefs: [],
    enhanced: false,
    founded: 1,
  };
  const second = Object.values(state.cities).find(({ tile }) => tile === tiles.A)!;
  for (const city of [capital, second])
    Object.assign(state.religion.cities[city.id]!, {
      pressure: { [buddhism]: 100 },
      followers: { [buddhism]: city.population },
      majority: buddhism,
    });
  const shrine = tiles.H!;
  state.districts.byTile[shrine] = {
    ...state.districts.byTile[capital.tile]!,
    tile: shrine,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    buildings: [{ id: 'bld.shrine', builtAs: 'bld.shrine', turn: 60, pillaged: false }],
  };
  state.civs[1]!.faith = 5000;
  const view = () => aiView(state, 1, ctx);
  const numbers: Record<string, number> = {};
  const buy = () =>
    spendFaith(1, view, numbers, (command) => !!command && applyCommand(state, command, ctx).ok);
  const internalNeeds = () =>
    view()
      .religionPlanning()
      .sites.filter(({ internal, majority }) => internal && majority !== buddhism);
  expect(internalNeeds()).toHaveLength(3);
  buy();
  expect(view().religionPlanning().missionaries).toHaveLength(0);

  Object.assign(state.religion.cities[second.id]!, {
    pressure: { none: 100 },
    followers: { none: second.population },
    majority: null,
  });
  const needs = internalNeeds();
  expect(needs).toHaveLength(4);
  buy();
  expect(view().religionPlanning().missionaries).toHaveLength(1);
  expect(Object.values(numbers)).toHaveLength(1);
  expect(needs.map(({ id }) => id)).toContain(Object.values(numbers)[0]);
});

test('AI-290 excludes an undiscounted below-minimum Holy Site even for a religious leader', () => {
  const { state, ctx, city, tiles } = fixture();
  state.civs[1]!.leader = 'ldr.montezuma';
  state.tech.civs[1] = districtTech();
  city.population = 4;
  const holy = tiles.H!;
  const campus = holy + 2;
  state.map.tiles[campus + 1]!.relief = 'mountain';
  Object.assign(state.map.tiles[campus]!, { owner: 1, city: city.id });
  const item = { kind: 'district', id: 'dist.holy_site', tile: holy } as const;
  expect(adjacency(state, ctx, 1, item.id, holy).total).toBeLessThan(10);
  expect(districtCost(state, ctx, city, item.id).discounted).toBe(false);
  expect(
    validateCommand(
      state,
      {
        type: 'SetQueue',
        civ: 1,
        city: city.id,
        items: [item],
        repeat: false,
      },
      ctx,
    ).ok,
  ).toBe(true);
  planCityProduction(
    state,
    ctx,
    [city],
    { [city.id]: { [holy]: item.id, [campus]: 'dist.campus' } },
    'science',
    (command) => !!command && applyCommand(state, command, ctx).ok,
  );
  expect(city.queue[0]).not.toMatchObject({ id: 'dist.holy_site' });
});

test('AI-710 tries an owned Holy Site in another city before starting a Campus', () => {
  const { state, ctx, tiles, units } = makeState(['gSgHm.gKg.g.gTgIm.g.'], {
    activeCiv: 1,
    units: {
      S: { owner: 1, type: 'unit.settler' },
      T: { owner: 1, type: 'unit.settler' },
    },
  });
  for (const unit of Object.values(units))
    expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit }, ctx).ok).toBe(true);
  state.tech.civs[1] = districtTech();
  const cities = Object.values(state.cities);
  const [first, second] = cities;
  for (const city of cities) city.population = 4;
  Object.assign(state.map.tiles[tiles.H!]!, { owner: null, city: null });
  Object.assign(state.map.tiles[tiles.K!]!, { owner: 1, city: first!.id });
  rebuildVisibility(state, ctx);
  const starts: string[] = [];
  planCityProduction(
    state,
    ctx,
    cities,
    {
      [first!.id]: { [tiles.H!]: 'dist.holy_site', [tiles.K!]: 'dist.campus' },
      [second!.id]: { [tiles.I!]: 'dist.holy_site' },
    },
    'science',
    (command) => {
      if (!command || !applyCommand(state, command, ctx).ok) return false;
      if (command.type === 'SetQueue' && command.items[0]?.kind === 'district')
        starts.push(command.items[0].id);
      return true;
    },
  );
  expect(starts[0]).toBe('dist.holy_site');
  expect(second!.queue[0]).toMatchObject({ id: 'dist.holy_site', tile: tiles.I });
});

function districtTech(): NonNullable<
  ReturnType<typeof makeState>['state']['tech']['civs'][number]
> {
  return {
    known: ['tech.astrology', 'tech.writing'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
}
