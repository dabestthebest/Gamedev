import { expect, test } from 'vitest';
import { applyCommand, cityReport, hashState, resourceReport, wonderReport } from '#rules/api.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { projectCost, projectProduction } from '#rules/districts/projects.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import type { TechId } from '#rules/state/ids.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-121-AC3/AC5 UI-590: owned city reads are deterministic and unmet wonder builders stay anonymous', () => {
  const { state, ctx, units } = makeState(['gSg.g.g.g.g.gT'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      T: { owner: 1, type: 'unit.settler' },
    },
  });
  for (const [civ, unit] of [
    [0, units.S!],
    [1, units.T!],
  ] as const) {
    state.meta.activeCiv = civ;
    expect(applyCommand(state, { type: 'FoundCity', civ, unit }, ctx).ok).toBe(true);
  }
  expectInvariants(state, ctx);
  const own = state.civs[0]!.capital!;
  const rival = state.cities[state.civs[1]!.capital!]!;
  const pair = addPair(state, pairKey(0, 1));
  pair.met = null;
  state.wonders.built['won.pyramids'] = { civ: 1, city: rival.id, tile: rival.tile, turn: 1 };
  const reports = () =>
    [
      cityReport(state, ctx, 0),
      resourceReport(state, ctx, 0),
      wonderReport(state, ctx, 0),
    ] as const;
  const before = hashState(state);
  const first = reports();
  expect(first[0].map(({ city }) => city)).toEqual([own]);
  expect(first[2].find(({ id }) => id === 'won.pyramids')).toMatchObject({
    status: 'built',
    builder: null,
  });
  expect(reports()).toEqual(first);
  expect(hashState(state)).toEqual(before);
  pair.met = 1;
  expect(wonderReport(state, ctx, 0).find(({ id }) => id === 'won.pyramids')).toMatchObject({
    builder: 1,
  });
});

const research = (known: TechId[]) => ({
  known,
  queue: [],
  progress: {},
  boosted: {},
  overflow: 0,
  futureTechs: 0,
  lifetime: 0,
  lastScience: 0,
});

test('WP-121-AC3 UI-590: launch forecast uses Goddard production', () => {
  const { state, ctx, units, tiles } = makeState(['gSgPg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const id = 'proj.launch_booster';
  state.tech.civs[0] = research(['tech.rocketry']);
  const tile = tiles.P!;
  Object.assign(state.map.tiles[tile]!, { owner: 0, city: city.id });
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
    buildings: [{ id: 'bld.factory', builtAs: 'bld.factory', pillaged: false, turn: 1 }],
  };
  city.queue = [{ kind: 'project', id }];
  state.greatPeople.claimed['person.robert_goddard'] = { civ: 0, city: city.id, turn: 1 };
  const base = cityYields(state, ctx, city).production.total;
  const rate = projectProduction(state, ctx, city, id, base);
  expect(rate).toBeGreaterThan(base);
  expect(cityReport(state, ctx, 0)[0]?.production).toBe(
    Math.ceil(projectCost(state, ctx.rules, city, id) / rate),
  );
});

test('WP-121-AC3 UI-590: imported iron is reported before the recipient reveals it', () => {
  const { state, ctx, units } = makeState(['gSg.g.g.g.g.gT'], {
    units: { S: { owner: 0, type: 'unit.settler' }, T: { owner: 1, type: 'unit.settler' } },
  });
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.T! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[1]!.capital!]!;
  state.map.tiles[city.tile]!.resource = 'res.iron';
  state.tech.civs[1] = research(['tech.bronze_working']);
  state.meta.strategicSlotsPerSource = 2;
  expect(resourceReport(state, ctx, 0).some(({ id }) => id === 'res.iron')).toBe(false);
  state.diplomacy.deals[1] = {
    id: 1,
    a: 0,
    b: 1,
    start: 1,
    end: 31,
    origin: 'trade',
    missingTurns: {},
    items: [{ from: 1, item: { kind: 'resource', resource: 'res.iron' } }],
  };
  expect(resourceReport(state, ctx, 0).find(({ id }) => id === 'res.iron')).toMatchObject({
    sources: 0,
    traded: state.diplomacy.deals[1]!.items,
    capacity: { slots: 2, used: 0 },
  });
});

test('WP-121-AC3 UI-590: paused and occupied wonders have no completion forecast', () => {
  const { state, ctx, units, tiles } = makeState(['gSdAg.g.'], {
    units: { S: { owner: 0, type: 'unit.settler' }, A: { owner: 3, type: 'unit.warrior' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.A!;
  const id = 'won.pyramids';
  const wonder = { kind: 'wonder', id, tile } as const;
  const read = () => wonderReport(state, ctx, 0).find((row) => row.id === id);
  state.tech.civs[0] = research(['tech.masonry']);
  Object.assign(state.map.tiles[tile]!, { owner: 0, city: city.id });
  state.wonders.sites[tile] = { city: city.id, wonder: id, progress: 10, placed: 1 };
  city.queue = [{ kind: 'unit', id: 'unit.warrior' }, wonder];
  expect(read()).toMatchObject({ status: 'own', progress: 10, turns: null });
  city.queue = [wonder];
  expect(read()).toMatchObject({ turns: null });
  delete state.units[units.A!];
  expect(read()).toMatchObject({ turns: expect.any(Number) });
});
