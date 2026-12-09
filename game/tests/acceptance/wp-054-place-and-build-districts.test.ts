import { expect, test } from 'vitest';
import { applyCommand, hashState, legalCommands, tileYield } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { activeDistricts } from '#rules/cities/specialists.ts';
import { processRound } from '#rules/turn/order.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-054-AC6 DIST-200 DIST-250 DIST-270: unresolved and visible valuable resources block placement; a known bonus is cleared', () => {
  const { state, ctx, entertainment, queue } = capital();
  const { tile } = entertainment;
  const target = state.map.tiles[tile]!;
  for (const id of ['res.silk', 'res.wheat'] as const) {
    target.resource = id;
    const before = hashState(state);
    expect(applyCommand(state, queue(entertainment), ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_DIST_RESOURCE',
    });
    expect(hashState(state)).toBe(before);
  }
  const active = {
    ...ctx,
    rules: {
      ...ctx.rules,
      records: {
        ...ctx.rules.records,
        'res.silk': { class: 'luxury' },
        'res.wheat': { class: 'bonus' },
        'res.iron': { class: 'strategic', revealTech: 'tech.iron_working' },
      },
    },
  };
  target.resource = 'res.silk';
  expect(applyCommand(state, queue(entertainment), active)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_RESOURCE',
  });
  target.resource = 'res.iron';
  expect(legalCommands(state, 0, active)).toContainEqual(queue(entertainment));
  state.tech.civs[0]!.known.push('tech.iron_working');
  expect(applyCommand(state, queue(entertainment), active)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_RESOURCE',
  });
  target.resource = 'res.wheat';
  expect(applyCommand(state, queue(entertainment), active)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'TileChanged', tile, fields: ['resource', 'district'] }),
    ]),
  });
  expect(target.resource).toBeNull();
});

test.each([
  ['feat.woods', 'tech.mining'],
  ['feat.rainforest', 'tech.bronze_working'],
  ['feat.marsh', 'tech.pottery'],
] as const)(
  'WP-054-AC6 DIST-200 DIST-270: %s blocks construction until %s unlocks removal',
  (feature, tech) => {
    const { state, ctx, entertainment, queue } = capital();
    const { tile } = entertainment;
    state.map.tiles[tile]!.feature = feature;
    const before = hashState(state);
    expect(applyCommand(state, queue(entertainment), ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_DIST_FEATURE',
    });
    expect(hashState(state)).toBe(before);
    state.tech.civs[0]!.known.push(tech);
    expect(applyCommand(state, queue(entertainment), ctx)).toMatchObject({
      ok: true,
      events: expect.arrayContaining([
        expect.objectContaining({ type: 'TileChanged', tile, fields: ['feature', 'district'] }),
      ]),
    });
    expect(state.map.tiles[tile]!.feature).toBeNull();
  },
);

function capital() {
  const fixture = makeState(['gAgSgB'], { units: { S: { owner: 0, type: 'unit.settler' } } });
  const { state, ctx, units } = fixture;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: ['tech.horseback_riding', 'tech.mathematics'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const city = state.cities[state.civs[0]!.capital!]!;
  const entertainment = {
    kind: 'district',
    id: 'dist.entertainment_complex',
    tile: fixture.tiles.A!,
  } as const;
  const aqueduct = { kind: 'district', id: 'dist.aqueduct', tile: fixture.tiles.B! } as const;
  const queue = (...items: (typeof entertainment | typeof aqueduct)[]) => ({
    type: 'SetQueue' as const,
    civ: 0,
    city: city.id,
    items,
    repeat: false,
  });
  return { ...fixture, city, entertainment, aqueduct, queue };
}

test('WP-054-AC1 AC2 AC3 AC6 AC7 DIST-030 DIST-100 DIST-130 DIST-270 DIST-280 DIST-290 DIST-300: a permanent site locks cost, resumes and becomes active only on completion', () => {
  const { state, ctx, city, entertainment, queue } = capital();
  const { tile } = entertainment;
  state.map.tiles[tile]!.improvement = 'imp.farm';
  expect(legalCommands(state, 0, ctx)).toContainEqual(queue(entertainment));
  expect(applyCommand(state, queue(entertainment), ctx)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'RoadBuilt', tile }),
      expect.objectContaining({ type: 'TileChanged', tile, fields: ['improvement', 'district'] }),
      expect.objectContaining({ type: 'DistrictPlaced', tile, cost: 1200 }),
    ]),
  });
  const site = state.districts.byTile[tile]!;
  expect(site).toMatchObject({ complete: false, progress: 0, cost: 1200 });
  expect(city.worked).not.toContain(tile);
  expect(tileYield(state, ctx, tile, 0).food.total).toBe(0);
  const round = (production: number) =>
    processRound(
      state,
      ctx,
      SYSTEMS,
      { production: ROUND_STEPS.production },
      { production: { [city.id]: production } },
    );
  round(400);
  expect(site.progress).toBe(400);
  expect(activeDistricts(state, ctx.rules, city)).not.toContain(site);
  expect(applyCommand(state, queue(), ctx).ok).toBe(true);
  state.tech.civs[0]!.known.push('tech.steel');
  expect(applyCommand(state, queue(entertainment), ctx)).toMatchObject({ ok: true });
  expect(site).toMatchObject({ progress: 400, cost: 1200 });
  expect(round(830)).toContainEqual(expect.objectContaining({ type: 'DistrictCompleted', tile }));
  expect(activeDistricts(state, ctx.rules, city)).toContain(site);
  expect(city.queue).toEqual([]);
  expect(city.overflow).toBe(30);
  expect(applyCommand(state, queue(entertainment), ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_ALREADY_COMPLETE',
  });
  expectInvariants(state, ctx);
});

test('WP-054-AC1 AC4 AC5 AC6 DIST-160 DIST-200 DIST-230 DIST-245 DIST-280: queue sites are atomic and must pass fresh water and unlock checks', () => {
  const { state, ctx, entertainment, aqueduct, queue } = capital();
  const before = hashState(state);
  expect(applyCommand(state, queue(entertainment, aqueduct), ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_AQUEDUCT_SITE',
  });
  expect(hashState(state)).toBe(before);
  state.map.tiles[aqueduct.tile]!.rivers = 1;
  state.tech.civs[0]!.known = ['tech.horseback_riding'];
  expect(applyCommand(state, queue(aqueduct), ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_NOT_UNLOCKED',
  });
  state.tech.civs[0]!.known.push('tech.mathematics');
  expect(applyCommand(state, queue(entertainment, aqueduct), ctx).ok).toBe(true);
  expect(state.districts.byTile[aqueduct.tile]).toMatchObject({ complete: false, cost: 650 });
  expect(applyCommand(state, queue({ ...entertainment, tile: aqueduct.tile }), ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_DIST_TYPE_LIMIT',
  });
  expectInvariants(state, ctx);
});
