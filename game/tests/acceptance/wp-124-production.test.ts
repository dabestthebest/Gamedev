import { expect, test } from 'vitest';
import { planCityProduction } from '#ai/civicEconomy.ts';
import {
  applyCommand,
  cityYields,
  isExplored,
  legalCommands,
  productionRemaining,
  projectActive,
  wonderTurns,
} from '#rules/api.ts';
import type { GameState } from '#rules/api.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

type Queue = GameState['cities'][number]['queue'];
type City = GameState['cities'][number];
type District = GameState['districts']['byTile'][number];
const gardens = (tile: number) => ({ kind: 'wonder', id: 'won.hanging_gardens', tile }) as const;
const pyramids = (tile: number) => ({ kind: 'wonder', id: 'won.pyramids', tile }) as const;
const rules = loadRuleset();

function district(state: GameState, city: City, tile: number, type: District['type']) {
  Object.assign(state.map.tiles[tile]!, { owner: city.owner, city: city.id });
  const site: District = {
    ...state.districts.byTile[city.tile]!,
    tile,
    type,
    builtAs: type,
    buildings: [],
    cost: 160,
    complete: true,
  };
  state.districts.byTile[tile] = site;
  return site;
}

function fixture({ occupier = false, thirdOwner = 1, defended = false } = {}) {
  const { state, ctx, tiles, units } = makeState(
    [occupier ? 'gAgPgDgEgFgBgQgGg.gWgCgR' : 'gAgPgDgEgFgBgQgGg.g.gCgR'],
    {
      rules,
      turn: 30,
      civs: [{ civType: 'civ.korea' }, { civType: 'civ.greece' }],
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 0, type: 'unit.settler' },
        C: { owner: thirdOwner, type: 'unit.settler' },
        ...(defended && {
          D: { owner: 0, type: 'unit.warrior' as const },
          E: { owner: 0, type: 'unit.warrior' as const },
          F: { owner: 0, type: 'unit.warrior' as const },
          ...(thirdOwner === 0 && { G: { owner: 0, type: 'unit.warrior' as const } }),
        }),
        ...(occupier && { W: { owner: 1, type: 'unit.warrior' as const } }),
      },
    },
  );
  for (const civ of [0, 1]) {
    state.tech.civs[civ] = {
      known: [],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  }
  for (const [label, civ] of [
    ['A', 0],
    ['B', 0],
    ['C', thirdOwner],
  ] as const) {
    state.meta.activeCiv = civ;
    expect(applyCommand(state, { type: 'FoundCity', civ, unit: units[label]! }, ctx).ok).toBe(true);
  }
  state.meta.activeCiv = 0;
  const [a, b, rival] = Object.values(state.cities);
  const [p, q, r] = [tiles.P!, tiles.Q!, tiles.R!];
  for (const [city, tile] of [
    [a!, p],
    [b!, q],
    [rival!, r],
  ] as const)
    Object.assign(state.map.tiles[tile]!, { owner: city.owner, city: city.id, rivers: 1 });
  const plan = () =>
    planCityProduction(
      state,
      ctx,
      thirdOwner === 0 ? [a!, b!, rival!] : [a!, b!],
      {},
      'science',
      (command) => !!command && applyCommand(state, command, ctx).ok,
    );
  const setQueue = (city: typeof a, items: Queue) => {
    expect(
      applyCommand(state, { type: 'SetQueue', civ: 0, city: city!.id, items, repeat: false }, ctx)
        .ok,
    ).toBe(true);
  };
  return { state, ctx, a: a!, b: b!, rival: rival!, p, q, r, plan, setQueue, occupierId: units.W };
}

test('WP-124-AC1 WP-124-AC2 WP-124-AC6 AI-320 starts at most one wonder in the highest-production city within the turn cap', () => {
  const { state, ctx, a, b, p, q, plan, setQueue } = fixture();
  state.tech.civs[0]!.known.push('tech.pottery', 'tech.masonry');
  state.map.tiles[p]!.terrain = 'ter.desert';
  const slow = wonderTurns(state, ctx, a, gardens(p));
  expect(slow).toBeGreaterThan(25);
  b.population = 8;
  for (const [city, item] of [
    [a, pyramids(p)],
    [b, gardens(q)],
  ] as const) {
    setQueue(city, [item]);
    setQueue(city, []);
  }
  const lowRate = cityYields(state, ctx, a).production.total;
  const highRate = cityYields(state, ctx, b).production.total;
  expect(highRate).toBeGreaterThan(lowRate);
  state.wonders.sites[p]!.progress = Number(rules.records['won.pyramids']!.cost) - lowRate;
  state.wonders.sites[q]!.progress = Number(rules.records['won.hanging_gardens']!.cost) - highRate;
  expect(wonderTurns(state, ctx, a, pyramids(p))).toBe(1);
  expect(wonderTurns(state, ctx, b, gardens(q))).toBe(1);
  expect(isExplored(state, 0, q)).toBe(true);
  expect(legalCommands(state, 0, ctx)).toContainEqual({
    type: 'SetQueue',
    civ: 0,
    city: b.id,
    items: [gardens(q)],
    repeat: false,
  });
  plan();
  expect(b.queue).toEqual([gardens(q)]);
  expect(a.queue.some(({ kind }) => kind === 'wonder')).toBe(false);
});

test('WP-022-AC7 AI-330: rush purchases account for God of the Forge and difficulty production', () => {
  const item = { kind: 'unit', id: 'unit.warrior' } as const;
  for (const [difficulty, forge, buy] of [
    ['diff.prince', false, true],
    ['diff.prince', true, false],
    ['diff.king', false, false],
  ] as const) {
    const { state, ctx, a, setQueue } = fixture();
    state.meta.setup.difficulty = difficulty;
    if (forge) state.religion.pantheons[0] = 'bel.god_of_the_forge';
    setQueue(a, [item]);
    const base = cityYields(state, ctx, a).production.total;
    a.progress['unit:unit.warrior'] = productionRemaining(state, rules, a, item) - (2 * base + 1);
    state.civs[0]!.gold = 10_000;
    planCityProduction(
      state,
      ctx,
      [a],
      {},
      'science',
      (command) => command?.type === 'PurchaseItem' && applyCommand(state, command, ctx).ok,
    );
    expect(a.queue, `${difficulty}, forge: ${forge}`).toEqual(buy ? [] : [item]);
  }
});

test('WP-124-AC6 AI-320 only switches on a current, viewer-scoped warning that beats its own forecast', () => {
  const { state, ctx, a, rival, p, r, plan, setQueue } = fixture();
  state.tech.civs[0]!.known.push('tech.pottery');
  setQueue(a, [gardens(p)]);
  const ownTurns = wonderTurns(state, ctx, a, gardens(p));
  state.tech.civs[1]!.known.push('tech.pottery');
  state.meta.activeCiv = 1;
  expect(
    applyCommand(
      state,
      { type: 'SetQueue', civ: 1, city: rival.id, items: [gardens(r)], repeat: false },
      ctx,
    ).ok,
  ).toBe(true);
  state.meta.activeCiv = 0;
  state.wonders.sites[r]!.progress = Number(rules.records['won.hanging_gardens']!.cost) - 1;
  const warn = (seenBy: number[], turnsLeft: number, turn = state.meta.turn - 1) => {
    state.log.entries.push({
      type: 'WonderRaceWarning',
      seq: state.log.entries.length,
      turn,
      civ: 0,
      rival: 1,
      wonder: 'won.hanging_gardens',
      turnsLeft,
      seenBy,
    });
  };
  warn([1], 1);
  warn([0], 1, state.meta.turn - 2);
  warn([0], ownTurns);
  plan();
  expect(a.queue).toEqual([gardens(p)]);
  warn([0], 1);
  plan();
  expect(a.queue[0]?.kind).not.toBe('wonder');
});

test('WP-124-AC6 AI-320 chooses the highest-weighted fallback and switches to a high-value repair', () => {
  const { state, a, p, plan, setQueue } = fixture({ defended: true });
  state.tech.civs[0]!.known.push('tech.writing', 'tech.currency');
  const campus = district(state, a, p, 'dist.campus');
  campus.buildings.push({
    id: 'bld.library',
    builtAs: 'bld.library',
    pillaged: false,
    turn: state.meta.turn,
  });
  const hub = p + 1;
  district(state, a, hub, 'dist.commercial_hub');
  plan();
  expect(a.queue).toEqual([{ kind: 'project', id: 'proj.campus_research_grants' }]);
  setQueue(a, []);
  campus.pillaged = true;
  a.overflow = 200;
  plan();
  expect(a.queue).toEqual([{ kind: 'repair', tile: p, building: null }]);
});

test('WP-124-AC6 AI-140 AI-320 weights Library and University science before Research Grants', () => {
  const { state, a, p, plan, setQueue } = fixture();
  state.tech.civs[0]!.known.push('tech.writing');
  const campus = district(state, a, p, 'dist.campus');
  a.progress['building:bld.library'] = Number(rules.records['bld.library']!.cost) - 20;
  plan();
  expect(a.queue).toEqual([{ kind: 'building', id: 'bld.library' }]);

  setQueue(a, []);
  campus.buildings.push({
    id: 'bld.library',
    builtAs: 'bld.library',
    pillaged: false,
    turn: state.meta.turn,
  });
  state.tech.civs[0]!.known.push('tech.education');
  a.progress['building:bld.university'] = Number(rules.records['bld.university']!.cost) - 20;
  plan();
  expect(a.queue).toEqual([{ kind: 'building', id: 'bld.university' }]);
});

test('WP-124-AC6 AI-320 replaces a stalled district project with a usable one', () => {
  const { state, ctx, a, p, plan, setQueue, occupierId } = fixture({
    occupier: true,
    defended: true,
  });
  district(state, a, p, 'dist.campus');
  district(state, a, p + 1, 'dist.commercial_hub');
  const grants = { kind: 'project', id: 'proj.campus_research_grants' } as const;
  const investment = { kind: 'project', id: 'proj.commercial_investment' } as const;
  setQueue(a, [grants]);
  addPair(state, '0:1').status = 'war';
  state.units[occupierId!]!.tile = p;
  expect(projectActive(state, ctx.rules, a, grants.id)).toBe(false);
  expect(projectActive(state, ctx.rules, a, investment.id)).toBe(true);
  plan();
  expect(a.queue).toEqual([investment]);
});

test('WP-124-AC6 AI-320 forecasts wonder turns after the worked site is lost', () => {
  const { state, ctx, a, p, setQueue } = fixture();
  state.tech.civs[0]!.known.push('tech.pottery');
  Object.assign(state.map.tiles[p]!, { relief: 'hills', improvement: 'imp.mine' });
  a.locked = [p];
  setQueue(a, []);
  expect(a.worked).toContain(p);
  const wonder = gardens(p);
  const cost = Number(rules.records[wonder.id]!.cost);
  const cap = rules.constants.AIWORLD!.WONDER_MAX_TURNS!;
  a.overflow = cost - cap * cityYields(state, ctx, a).production.total;
  const forecast = wonderTurns(state, ctx, a, wonder);
  setQueue(a, [wonder]);
  expect(a.worked).not.toContain(p);
  const settled = Math.ceil((cost - a.overflow) / cityYields(state, ctx, a).production.total);
  expect(settled).toBeGreaterThan(cap);
  expect(forecast).toBe(settled);
});

test('WP-124-AC6 AI-130 AI-320 ranks Factory cities running fallback projects for space components', () => {
  const { state, ctx, a, b, p, q, plan, setQueue } = fixture();
  for (const [city, tile] of [
    [a, p],
    [b, q],
  ] as const) {
    district(state, city, tile, 'dist.industrial_zone').buildings.push({
      id: 'bld.factory',
      builtAs: 'bld.factory',
      pillaged: false,
      turn: state.meta.turn,
    });
  }
  district(state, b, q + 1, 'dist.campus');
  b.population += 4;
  setQueue(b, [{ kind: 'project', id: 'proj.campus_research_grants' }]);
  expect(cityYields(state, ctx, b).production.total).toBeGreaterThan(
    cityYields(state, ctx, a).production.total,
  );
  state.tech.civs[0]!.known.push('tech.rocketry');
  plan();
  expect(b.queue).toEqual([{ kind: 'project', id: 'proj.launch_booster' }]);
  expect(a.queue).toEqual([{ kind: 'project', id: 'proj.launch_guidance' }]);
});

test('WP-124-AC6 AI-140 AI-320 prefers a Factory for newly reached cities, not overlapping coverage', () => {
  const { state, a, b, p, q, plan, setQueue } = fixture({ defended: true });
  state.tech.civs[0]!.known.push('tech.writing', 'tech.industrialization');
  district(state, a, p + 1, 'dist.campus');
  district(state, a, p, 'dist.industrial_zone').buildings.push({
    id: 'bld.workshop',
    builtAs: 'bld.workshop',
    pillaged: false,
    turn: state.meta.turn,
  });
  const factory = { kind: 'building', id: 'bld.factory' } as const;
  const library = { kind: 'building', id: 'bld.library' } as const;
  for (const { id } of [factory, library])
    a.progress[`building:${id}`] = Number(rules.records[id]!.cost) - 20;
  plan();
  expect(a.queue).toEqual([factory]);

  setQueue(a, []);
  district(state, b, q, 'dist.industrial_zone').buildings.push({
    id: factory.id,
    builtAs: factory.id,
    pillaged: false,
    turn: state.meta.turn,
  });
  plan();
  expect(a.queue).toEqual([library]);
});

test('WP-124-AC6 AI-140 AI-320 gives the wider Factory coverage first choice despite its higher city ID', () => {
  const { state, ctx, a, b, p, q, plan, setQueue } = fixture({ thirdOwner: 0, defended: true });
  state.tech.civs[0]!.known.push('tech.writing', 'tech.industrialization');
  district(state, b, q + 1, 'dist.campus');
  for (const [city, tile] of [
    [a, p],
    [b, q],
  ] as const) {
    district(state, city, tile, 'dist.industrial_zone').buildings.push({
      id: 'bld.workshop',
      builtAs: 'bld.workshop',
      pillaged: false,
      turn: state.meta.turn,
    });
    setQueue(city, []);
    city.overflow =
      Number(rules.records['bld.factory']!.cost) -
      3 * cityYields(state, ctx, city).production.total;
  }
  expect(a.id).toBeLessThan(b.id);
  plan();
  expect([a.queue, b.queue]).toEqual([
    [{ kind: 'building', id: 'bld.monument' }],
    [{ kind: 'building', id: 'bld.factory' }],
  ]);
});
