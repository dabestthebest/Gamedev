import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gSgAgBgXg.g.gCgT'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      T: { owner: 1, type: 'unit.settler' },
      X: { owner: 3, type: 'unit.warrior' },
    },
  });
  const { state, ctx, tiles, units } = f;
  for (const [civ, unit] of [
    [0, units.S!],
    [1, units.T!],
  ] as const) {
    state.meta.activeCiv = civ;
    expect(applyCommand(state, { type: 'FoundCity', civ, unit }, ctx).ok).toBe(true);
  }
  state.meta.activeCiv = 0;
  const city = state.cities[state.civs[0]!.capital!]!;
  const rival = state.cities[state.civs[1]!.capital!]!;
  const a = tiles.A!,
    b = tiles.B!,
    c = tiles.C!;
  Object.assign(state.map.tiles[a]!, { owner: 0, city: city.id });
  Object.assign(state.map.tiles[b]!, { owner: 0, city: city.id });
  Object.assign(state.map.tiles[c]!, { owner: 1, city: rival.id });
  state.wonders.sites[a] = { city: city.id, wonder: 'won.pyramids', progress: 100, placed: 1 };
  state.wonders.sites[b] = { city: city.id, wonder: 'won.oracle', progress: 900, placed: 1 };
  state.wonders.sites[c] = { city: rival.id, wonder: 'won.pyramids', progress: 300, placed: 1 };
  const grant = (matchPct = 50) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) =>
        tx.emit(
          {
            type: 'EffectGranted',
            target: { kind: 'city', city: city.id },
            source: { kind: 'greatPerson', id: 'person.imhotep', city: city.id, civ: 0 },
            effect: {
              kind: 'wonderProduction',
              scope: 'thisCity',
              params: { matchPct, matchEras: ['era.ancient'], otherPct: 25 },
              when: [],
            },
          },
          { tiles: [city.tile], civs: [0], global: false },
        ),
      {
        logged: new Set(),
        depthMax: 8,
        deliver: true,
      },
    );
  return { ...f, city, rival, grant, a, b, c };
}

test('WP-117e-AC1 GP-760: queue head takes priority, otherwise select greatest progress then wonder order', () => {
  const { state, ctx, city, grant, a, b } = fixture();
  city.queue = [{ kind: 'wonder', id: 'won.pyramids', tile: a }];
  grant();
  expect(state.wonders.sites[a]!.progress).toBe(950);
  expect(state.wonders.sites[b]!.progress).toBe(900);
  state.wonders.sites[b]!.progress = 950;
  city.queue.unshift({ kind: 'unit', id: 'unit.warrior' });
  grant(10);
  expect(state.wonders.sites[a]!.progress).toBe(1120);
  expect(state.wonders.sites[b]!.progress).toBe(950);
  state.wonders.sites[b]!.progress = 1130;
  grant();
  expect(state.wonders.sites[a]!.progress).toBe(1120);
  expect(state.wonders.sites[b]!.progress).toBe(1642);
  expectInvariants(state, ctx);
});

test('WP-117e-AC2 WP-117e-AC3 GP-760: occupation holds production; otherwise the wonder and rival refund resolve immediately', () => {
  const run = () => {
    const { state, ctx, city, rival, grant, units, tiles, a, c } = fixture();
    city.queue = [{ kind: 'wonder', id: 'won.pyramids', tile: a }];
    rival.queue = [{ kind: 'wonder', id: 'won.pyramids', tile: c }];
    state.wonders.sites[a]!.progress = 1600;
    const blocker = state.units[units.X!]!;
    blocker.tile = a;
    grant();
    expect(state.wonders.sites[a]!.progress).toBe(2450);
    expect(state.wonders.built['won.pyramids']).toBeUndefined();
    blocker.tile = tiles.X!;
    const events = grant(0);
    expect(events.map(({ type }) => type)).toContain('WonderCompleted');
    expect(events).toContainEqual(
      expect.objectContaining({ type: 'WonderLost', city: rival.id, refund: 150 }),
    );
    expect(state.wonders.sites[c]).toBeUndefined();
    expect(rival.queue).toEqual([]);
    expect(rival.overflow).toBe(150);
    expect(city.queue).toEqual([]);
    expect(city.overflow).toBe(750);
    expectInvariants(state, ctx);
    return hashState(state);
  };
  expect(run()).toBe(run());
});
