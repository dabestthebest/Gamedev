import { expect, test } from 'vitest';
import { planCityProduction } from '#ai/civicEconomy.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, cityYields, hashState, legalCommands } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { addLumpProduction, produceItems } from '#rules/cities/production.ts';
import { policyRow, treeRow } from '#rules/culture/policies.ts';
import { projectProduction } from '#rules/districts/projects.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import type { PolicyId, ProjectId, TechId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import { processRound } from '#rules/turn/order.ts';
import { fogState } from '#rules/visibility/selectors.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const [booster, guidance, capsule, utopia] = [
  'proj.launch_booster',
  'proj.launch_guidance',
  'proj.launch_capsule',
  'proj.utopia',
] as const;
const item = (id: ProjectId) => ({ kind: 'project' as const, id });
const key = (id: ProjectId) => `project:${id}`;

function fixture(spectator = false) {
  const rules = loadRuleset();
  const { state, ctx, tiles, units } = makeState(['gAgPg.g.gBgQg.g.gCgRg.g.gDgS'], {
    rules,
    turn: 168,
    ...(spectator && { civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea' }] }),
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      C: { owner: 0, type: 'unit.settler' },
      D: { owner: 1, type: 'unit.settler' },
    },
  });
  for (const [label, civ] of [
    ['A', 0],
    ['B', 0],
    ['C', 0],
    ['D', 1],
  ] as const) {
    state.meta.activeCiv = civ;
    state.meta.phase = state.civs[civ]!.isHuman ? 'player' : 'ai';
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  const [a, b, c, rival] = Object.values(state.cities) as [City, City, City, City];
  for (const [city, label] of [
    [a, 'P'],
    [b, 'Q'],
    [c, 'R'],
    [rival, 'S'],
  ] as const) {
    const tile = tiles[label]!;
    Object.assign(state.map.tiles[tile]!, { city: city.id, owner: city.owner });
    state.districts.byTile[tile] = {
      tile,
      city: city.id,
      type: 'dist.industrial_zone',
      builtAs: 'dist.industrial_zone',
      complete: true,
      pillaged: false,
      progress: 1,
      cost: 1,
      hp: 0,
      strikeTurn: null,
      buildings:
        city === c ? [] : [{ id: 'bld.factory', builtAs: 'bld.factory', pillaged: false, turn: 1 }],
    };
  }
  const select = (civ: number) => {
    state.meta.activeCiv = civ;
    state.meta.phase = state.civs[civ]!.isHuman ? 'player' : 'ai';
  };
  select(0);
  const set = (city: City, ...projects: ProjectId[]) => {
    select(city.owner);
    return applyCommand(
      state,
      {
        type: 'SetQueue',
        civ: city.owner,
        city: city.id,
        items: projects.map(item),
        repeat: true,
      },
      ctx,
    );
  };
  const tech = (civ: number, ...known: TechId[]) => {
    state.tech.civs[civ] = {
      known,
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  };
  const theater = (label: 'P' | 'Q' | 'S', type: 'dist.theater_square' | 'dist.acropolis') => {
    const site = state.districts.byTile[tiles[label]!]!;
    Object.assign(site, { type, builtAs: type, buildings: [] });
    return site;
  };
  const culture = (civ: number, count: number) => {
    const policies = (rules.order.pol ?? []).slice(0, count) as PolicyId[];
    const treesCompleted = policies.flatMap((id, i) => {
      const tree = treeRow(rules, policyRow(rules, id)!.tree)!;
      const adopted = policies.slice(0, i + 1);
      return tree.policies.every((member) => adopted.includes(member)) ? [tree.id] : [];
    });
    Object.assign(
      (state.culture.civs[civ] ??= {
        culture: 0,
        lifetime: 0,
        policies: [],
        freePolicies: 0,
        treesCompleted: [],
      }),
      { policies, treesCompleted },
    );
  };
  const tx = (run: (active: RulesContext<typeof rules>) => void) =>
    transact(state, ctx, SYSTEMS, run, { logged: new Set(), depthMax: 8, deliver: true });
  const produce = (production: Record<number, number>) =>
    processRound(
      state,
      ctx,
      SYSTEMS,
      { production: (s, t) => produceItems(s, t, { production }) },
      {},
    );
  const cost = (id: ProjectId) => Number(rules.records[id]!.baseCost);
  return {
    state,
    ctx,
    rules,
    a,
    b,
    c,
    rival,
    tiles,
    set,
    tech,
    tx,
    produce,
    cost,
    theater,
    culture,
  };
}

test('WP-155-AC1 WP-155-AC2 VIC-500 VIC-505 VIC-510 VIC-515: v5 Rocketry, queue refusals and component progress', () => {
  const { state, ctx, a, b, c, tiles, set, tech } = fixture();
  expect(
    legalCommands(state, 0, ctx).some(
      (cmd) =>
        cmd.type === 'SetQueue' &&
        cmd.items.some((entry) => entry.kind === 'project' && entry.id === booster),
    ),
  ).toBe(false);
  tech(0, 'tech.rocketry');
  state.meta.setup.victories.science = false;
  expect(set(a, booster)).toMatchObject({ reason: 'ERR_VICTORY_SCIENCE_DISABLED' });
  state.meta.setup.victories.science = true;
  const factory = state.districts.byTile[tiles.P!]!.buildings[0]!;
  factory.pillaged = true;
  expect(set(a, booster).ok).toBe(true);
  expect(set(b, booster)).toMatchObject({ reason: 'ERR_VICTORY_COMPONENT_QUEUED' });
  expect(set(b, guidance).ok).toBe(true);
  expect(set(a, booster, capsule)).toMatchObject({ reason: 'ERR_VICTORY_COMPONENT_ONE_PER_CITY' });
  expect(set(c, capsule)).toMatchObject({ reason: 'ERR_VICTORY_COMPONENT_FACTORY' });
  expect(
    applyCommand(
      state,
      {
        type: 'PurchaseItem',
        civ: 0,
        city: a.id,
        currency: 'gold',
        item: item(booster),
      },
      ctx,
    ),
  ).toMatchObject({ reason: 'ERR_CITY_NOT_PURCHASABLE' });
  a.progress[key(booster)] = 120;
  expect(set(a).ok).toBe(true);
  expect(set(a, booster).ok).toBe(true);
  expect(a.progress[key(booster)]).toBe(120);
  expect(set(a).ok).toBe(true);
  expect(set(b, booster).ok).toBe(true);
  expect(a.progress[key(booster)]).toBeUndefined();
});

test('WP-155-AC3 VIC-520 VIC-530 VIC-540 VIC-550: v6/v7 Goddard, first component reveal, ordered loss and science victory', () => {
  const { state, ctx, a, b, rival, set, tech, tx, produce, cost } = fixture();
  tech(0, 'tech.rocketry');
  state.greatPeople.claimed['person.robert_goddard'] = {
    civ: 0,
    turn: state.meta.turn,
    city: a.id,
  };
  expect(projectProduction(state, ctx, a, booster, 600)).toBe(690);
  expect(projectProduction(state, ctx, a, utopia, 600)).toBe(600);
  expect(projectProduction(state, ctx, a, 'proj.campus_research_grants', 600)).toBe(600);
  expect(set(a, booster).ok).toBe(true);
  for (let i = 0; i < 7; i++) produce({ [a.id]: 690 });
  expect(a.progress[key(booster)]).toBe(4830);
  const first = produce({ [a.id]: 690 });
  expect(first.find(({ type }) => type === 'TilesRevealed')).toBeDefined();
  expect(state.map.tiles.every((_, tile) => fogState(state, ctx, 0, tile) !== 'unexplored')).toBe(
    true,
  );
  expect(state.stats[0]?.['victory.first_component']).toBe(1);
  expect(a.queue).toEqual([]);
  expect(set(a, booster)).toMatchObject({ reason: 'ERR_VICTORY_COMPONENT_DONE' });
  expect(set(a, guidance).ok).toBe(true);
  expect(produce({ [a.id]: cost(guidance) }).some(({ type }) => type === 'TilesRevealed')).toBe(
    false,
  );
  expect(
    tx((active) => transferCity(state, active, a, rival.owner, 'captured')).filter(
      ({ type }) => type === 'SpaceComponentLost',
    ),
  ).toMatchObject([
    { project: booster, city: a.id, civ: 0, seenBy: [0, 1] },
    { project: guidance, city: a.id, civ: 0, seenBy: [0, 1] },
  ]);
  expect(state.victory.spaceComponents[0]).toEqual({});
  for (const id of [guidance, booster, capsule]) {
    expect(set(b, id).ok).toBe(true);
    const events = produce({ [b.id]: cost(id) });
    if (id !== capsule) expect(state.victory.winner).toBeNull();
    else
      expect(
        events.filter(({ type }) =>
          ['ProjectCompleted', 'VictoryAchieved', 'GameEnded'].includes(type),
        ),
      ).toMatchObject([
        { type: 'ProjectCompleted', project: capsule },
        { type: 'VictoryAchieved', civ: 0, victoryType: 'science' },
        { type: 'GameEnded', winner: 0, victoryType: 'science', humanResult: 'victory' },
      ]);
  }
  expect(state.victory.resume).toEqual({ phase: 'player', activeCiv: 0, nextStep: 7 });
});

test('WP-155-AC4 WP-155-AC5 VIC-580 POL-700 POL-710 POL-720 POL-730 POL-750: Utopia eligibility, blocking, transfer and completion', () => {
  const { state, ctx, rules, a, b, c, rival, theater, culture, tech, set, tx, produce, cost } =
    fixture();
  const aSite = theater('P', 'dist.acropolis');
  theater('Q', 'dist.theater_square');
  const required = Number(rules.records[utopia]!.requiresPolicies);
  culture(0, required - 1);
  state.meta.setup.victories.culture = false;
  expect(set(a, utopia)).toMatchObject({ reason: 'ERR_POL_UTOPIA_DISABLED' });
  state.meta.setup.victories.culture = true;
  expect(set(a, utopia)).toMatchObject({
    reason: 'ERR_POL_UTOPIA_POLICIES',
    params: { adopted: required - 1, required },
  });
  culture(0, required);
  expect(set(a, utopia)).toMatchObject({ reason: 'ERR_POL_UTOPIA_ERA' });
  tech(0, 'tech.industrialization');
  state.culture.civs[0]!.freePolicies = 1;
  const next = legalCommands(state, 0, ctx).find(({ type }) => type === 'AdoptPolicy');
  expect(next).toBeDefined();
  expect(applyCommand(state, next!, ctx).ok).toBe(true);
  expect(set(c, utopia)).toMatchObject({ reason: 'ERR_POL_UTOPIA_DISTRICT' });
  expect(set(a, utopia).ok).toBe(true);
  expect(set(b, utopia)).toMatchObject({ reason: 'ERR_POL_UTOPIA_QUEUED' });
  tx((active) => addLumpProduction(state, active, a, 120, 'chop'));
  expect(a.progress[key(utopia)]).toBe(120);
  expect(set(a).ok).toBe(true);
  expect(set(b, utopia).ok).toBe(true);
  expect(a.progress[key(utopia)]).toBeUndefined();
  expect(set(b).ok).toBe(true);
  aSite.pillaged = true;
  expect(set(a, utopia).ok).toBe(true);
  expect(produce({ [a.id]: cost(utopia) + 100 })).toEqual(
    expect.arrayContaining([expect.objectContaining({ type: 'ProjectStarted', project: utopia })]),
  );
  expect(a.progress[key(utopia)]).toBe(cost(utopia));
  expect(a.overflow).toBe(100);
  expect(state.victory.winner).toBeNull();
  tx((active) => transferCity(state, active, a, rival.owner, 'captured'));
  expect(a.progress[key(utopia)]).toBeUndefined();
  expect(set(b, utopia).ok).toBe(true);
  const events = produce({ [b.id]: cost(utopia) });
  expect(
    events.filter(({ type }) => type === 'VictoryAchieved' || type === 'GameEnded'),
  ).toMatchObject([
    { type: 'VictoryAchieved', civ: 0, victoryType: 'culture', turn: 168 },
    { type: 'GameEnded', winner: 0, victoryType: 'culture', humanResult: 'victory' },
  ]);
  expect(state.stats[0]?.['victory.utopia']).toBe(1);
  expect(state.culture.civs[0]?.policies).toHaveLength(required + 1);
});

test('WP-155-AC5 WP-155-AC6 POL-760 ARCH-560: production stops at the first winning city, deterministically', () => {
  function race(humanWinsScience: boolean) {
    const { state, a, rival, theater, culture, tech, set, produce, cost } = fixture();
    const science = humanWinsScience ? a : rival;
    const cultural = humanWinsScience ? rival : a;
    theater(humanWinsScience ? 'S' : 'P', 'dist.theater_square');
    culture(cultural.owner, 20);
    tech(cultural.owner, 'tech.industrialization');
    tech(science.owner, 'tech.rocketry');
    const held = { [booster]: science.id, [guidance]: science.id };
    state.victory.spaceComponents[science.owner] = held;
    expect(set(science, capsule).ok).toBe(true);
    expect(set(cultural, utopia).ok).toBe(true);
    const events = produce({ [science.id]: cost(capsule), [cultural.id]: cost(utopia) });
    expect(events.filter(({ type }) => type === 'ProjectCompleted')).toMatchObject([
      { city: a.id, project: humanWinsScience ? capsule : utopia },
    ]);
    expect(state.victory).toMatchObject({
      winner: 0,
      type: humanWinsScience ? 'science' : 'culture',
    });
    expect(rival.queue).toEqual([item(humanWinsScience ? utopia : capsule)]);
    expect(rival.progress).toEqual({});
    return { events, hash: hashState(state) };
  }
  for (const science of [true, false]) expect(race(science)).toEqual(race(science));
});

test('WP-155-AC4 WP-155-AC5 POL-700 POL-710 POL-720 VIC-600: a blocked Utopia finishes after repair without repeating', () => {
  const { state, a, theater, culture, tech, set, produce, cost } = fixture();
  const site = theater('P', 'dist.theater_square');
  state.meta.setup.flags.noVictory = true;
  culture(0, 20);
  tech(0, 'tech.industrialization');
  expect(set(a, utopia).ok).toBe(true);
  site.pillaged = true;
  produce({ [a.id]: cost(utopia) });
  expect(a.progress[key(utopia)]).toBe(cost(utopia));
  site.pillaged = false;
  expect(produce({}).filter(({ type }) => type === 'ProjectCompleted')).toMatchObject([
    { project: utopia, city: a.id },
  ]);
  expect(state.stats[0]?.['victory.utopia']).toBe(1);
  expect(state.victory.winner).toBeNull();
  expect(a.queue).toEqual([]);
  expect(set(a, utopia)).toMatchObject({ reason: 'ERR_VICTORY_UTOPIA_DONE' });
});

test('WP-122-AC3 AI-130: Factory cities take missing components in production order, then sequence the third', () => {
  const { state, ctx, a, b, c, tech, cost, produce } = fixture(true);
  tech(0, 'tech.rocketry');
  b.population += 4;
  expect(cityYields(state, ctx, b).production.total).toBeGreaterThan(
    cityYields(state, ctx, a).production.total,
  );
  const attempt = (command?: Command) => !!command && applyCommand(state, command, ctx).ok;
  const plan = () => planCityProduction(state, ctx, [c, a, b], {}, 'science', attempt);
  plan();
  expect(b.queue).toEqual([item(booster)]);
  expect(a.queue).toEqual([item(guidance)]);
  expect(c.queue.some((entry) => entry.kind === 'project' && entry.id === capsule)).toBe(false);
  produce({ [a.id]: cost(guidance) });
  expect(state.victory.spaceComponents[0]).toEqual({ [guidance]: a.id });
  expect(state.meta.activeCiv).toBe(0);
  plan();
  expect(b.queue).toEqual([item(booster)]);
  expect(a.queue).toEqual([item(capsule)]);
});

test('WP-122-AC3 AI-130: culture chooses the highest-production eligible Utopia city', () => {
  const { state, ctx, a, b, c, theater, culture, tech, rules } = fixture(true);
  theater('P', 'dist.theater_square');
  theater('Q', 'dist.acropolis');
  culture(0, Number(rules.records[utopia]!.requiresPolicies));
  tech(0, 'tech.industrialization');
  b.population += 4;
  c.population += 6;
  const production = (city: City) => cityYields(state, ctx, city).production.total;
  expect(production(c)).toBeGreaterThan(production(b));
  expect(production(b)).toBeGreaterThan(production(a));
  const attempt = (command?: Command) => !!command && applyCommand(state, command, ctx).ok;
  const cities = [c, a, b];
  const canBuild = legalCommands(state, 0, ctx).flatMap((command) =>
    command.type === 'SetQueue' &&
    command.items.some((entry) => entry.kind === 'project' && entry.id === utopia)
      ? [command.city]
      : [],
  );
  expect(canBuild).toEqual([a.id, b.id]);
  planCityProduction(state, ctx, cities, {}, 'culture', attempt, 0, undefined, undefined, true);
  expect(b.queue).toEqual([item(utopia)]);
  expect([a, c].every((city) => !city.queue.some((entry) => entry.kind === 'project'))).toBe(true);
});

test('WP-122-AC3 AI-130: the AI skips victory projects blocked by a pillaged prerequisite', () => {
  const { state, ctx, a, b, tiles, tech } = fixture(true);
  tech(0, 'tech.rocketry');
  const zone = state.districts.byTile[tiles.P!]!;
  zone.pillaged = true;
  state.districts.byTile[tiles.Q!]!.buildings[0]!.pillaged = true;
  const attempt = (command?: Command) => !!command && applyCommand(state, command, ctx).ok;
  planCityProduction(state, ctx, [a, b], {}, 'science', attempt);
  expect([a, b].map(({ queue }) => queue[0]?.kind)).not.toContain('project');
});

test('WP-122-AC3 AI-130: Utopia waits for the best eligible city to finish its queue', () => {
  const { state, ctx, a, b, theater, culture, tech, rules, produce } = fixture(true);
  theater('P', 'dist.theater_square');
  theater('Q', 'dist.acropolis');
  culture(0, Number(rules.records[utopia]!.requiresPolicies));
  tech(0, 'tech.industrialization');
  const monument = { kind: 'building', id: 'bld.monument' } as const;
  const attempt = (command?: Command) => !!command && applyCommand(state, command, ctx).ok;
  expect(attempt({ type: 'SetQueue', civ: 0, city: b.id, items: [monument], repeat: false })).toBe(
    true,
  );
  b.population += 6;
  const production = (city: City) => cityYields(state, ctx, city).production.total;
  expect(production(b)).toBeGreaterThan(production(a));
  const plan = () => planCityProduction(state, ctx, [a, b], {}, 'culture', attempt);
  plan();
  expect(b.queue).toEqual([monument]);
  expect(a.queue).not.toContainEqual(item(utopia));
  produce({ [b.id]: Number(rules.records[monument.id]!.cost) });
  expect(b.queue).toEqual([]);
  expect(production(b)).toBeGreaterThan(production(a));
  plan();
  expect(b.queue).toEqual([item(utopia)]);
});

test('WP-122-AC3 AI-130: Utopia replaces a stalled build in the best eligible city', () => {
  const { state, ctx, a, b, tiles, theater, culture, tech, rules, produce } = fixture(true);
  theater('P', 'dist.theater_square');
  const zone = state.districts.byTile[tiles.Q!]!;
  zone.buildings = [];
  const tile = b.tile - 1;
  Object.assign(state.map.tiles[tile]!, { city: b.id, owner: b.owner });
  state.districts.byTile[tile] = {
    ...zone,
    tile,
    type: 'dist.acropolis',
    builtAs: 'dist.acropolis',
  };
  culture(0, Number(rules.records[utopia]!.requiresPolicies));
  tech(0, 'tech.apprenticeship', 'tech.industrialization');
  const workshop = { kind: 'building', id: 'bld.workshop' } as const;
  const attempt = (command?: Command) => !!command && applyCommand(state, command, ctx).ok;
  expect(attempt({ type: 'SetQueue', civ: 0, city: b.id, items: [workshop], repeat: false })).toBe(
    true,
  );
  zone.pillaged = true;
  const cost = Number(rules.records[workshop.id]!.cost);
  produce({ [b.id]: cost });
  expect(b.queue).toEqual([workshop]);
  expect(b.progress['building:bld.workshop']).toBe(cost);
  b.population += 8;
  expect(cityYields(state, ctx, b).production.total).toBeGreaterThan(
    cityYields(state, ctx, a).production.total,
  );
  planCityProduction(state, ctx, [a, b], {}, 'culture', attempt);
  expect(b.queue).toEqual([item(utopia)]);
  expect(b.progress['building:bld.workshop']).toBe(cost);
  expect(a.queue).not.toContainEqual(item(utopia));
});
