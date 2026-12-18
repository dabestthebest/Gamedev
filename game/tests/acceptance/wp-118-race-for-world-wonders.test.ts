import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { produceItems } from '#rules/cities/production.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { transact } from '#rules/engine/transaction.ts';
import { isWorkable } from '#rules/map/selectors.ts';
import type { WonderId } from '#rules/state/ids.ts';
import { initialCharges } from '#rules/tiles/charges.ts';
import { tileYield } from '#rules/tiles/selectors.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gSdAdBgXg.g.gCdDgT'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      T: { owner: 1, type: 'unit.settler' },
      X: { owner: 0, type: 'unit.builder' },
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
  const city = state.cities[state.civs[0]!.capital!]!;
  const rival = state.cities[state.civs[1]!.capital!]!;
  const a = tiles.A!,
    b = tiles.B!,
    c = tiles.C!,
    d = tiles.D!;
  for (const [tile, owner] of [
    [a, city],
    [b, city],
    [c, rival],
    [d, rival],
  ] as const)
    Object.assign(state.map.tiles[tile]!, { owner: owner.owner, city: owner.id });
  const set = (owner: typeof city, tile?: number, wonder: WonderId = 'won.pyramids') => {
    state.meta.activeCiv = owner.owner;
    return applyCommand(
      state,
      {
        type: 'SetQueue',
        civ: owner.owner,
        city: owner.id,
        items: tile === undefined ? [] : [{ kind: 'wonder', id: wonder, tile }],
        repeat: false,
      },
      ctx,
    );
  };
  const unlock = () => {
    for (const civ of [0, 1])
      state.tech.civs[civ] = {
        known: ['tech.mining', 'tech.masonry', 'tech.writing', 'tech.astrology'],
        queue: [],
        progress: {},
        boosted: {},
        overflow: 0,
        futureTechs: 0,
        lifetime: 0,
        lastScience: 0,
      };
  };
  const produce = (home: number, away: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) =>
        produceItems(state, tx, {
          production: { [city.id]: home, [rival.id]: away },
        }),
      { logged: new Set(), depthMax: 8, deliver: true },
    );
  return { ...f, city, rival, a, b, c, d, set, unlock, produce };
}

test('WP-118-AC1 WP-118-AC2 DIST-750 DIST-760 DIST-770 DIST-775: validate, retain, and move a wonder site', () => {
  const { state, ctx, city, a, b, set, unlock } = fixture();
  expect(set(city, a)).toMatchObject({ ok: false, reason: 'ERR_DIST_NOT_UNLOCKED' });
  unlock();
  const first = set(city, a);
  expect(first).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'WonderPlaced', city: city.id, tile: a }),
    ]),
  });
  state.wonders.sites[a]!.progress = 120;
  expect(set(city).ok).toBe(true);
  expect(isWorkable(state, a)).toBe(false);
  expect(set(city, a).ok).toBe(true);
  expect(state.wonders.sites[a]!.progress).toBe(120);
  expect(set(city, b)).toMatchObject({
    ok: true,
    events: expect.arrayContaining([
      expect.objectContaining({ type: 'TileChanged', tile: a, fields: ['wonder'] }),
    ]),
  });
  expect(isWorkable(state, a)).toBe(true);
  expect(state.map.tiles[a]!.road).toBe(true);
  expect(state.wonders.sites[a]).toBeUndefined();
  expect(state.wonders.sites[b]!.progress).toBe(0);
  expectInvariants(state, ctx);
});

test('WP-118-AC2 WP-118-AC3 WP-118-AC4 WP-118-AC6 DIST-780 DIST-790 DIST-800 DIST-850 DIST-860 DIST-870: resolve the race and use the refund in the same step', () => {
  function run() {
    const { state, ctx, units, city, rival, a, c, d, set, unlock, produce } = fixture();
    unlock();
    expect(set(city, a).ok).toBe(true);
    expect(set(rival, d).ok).toBe(true);
    state.wonders.sites[a]!.progress = 1600;
    state.wonders.sites[d]!.progress = 1200;
    state.districts.byTile[c] = {
      ...state.districts.byTile[rival.tile]!,
      tile: c,
      type: 'dist.campus',
      builtAs: 'dist.campus',
      buildings: [],
    };
    rival.queue.push({ kind: 'building', id: 'bld.library' });
    const builder = state.units[units.X!]!;
    builder.charges = 3;
    const events = produce(150, 50);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'WonderLost',
        city: rival.id,
        wonder: 'won.pyramids',
        to: 0,
        refund: 600,
      }),
    );
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'EffectGranted',
        source: expect.objectContaining({ kind: 'wonder', id: 'won.pyramids' }),
      }),
    );
    expect(state.wonders.built['won.pyramids']).toMatchObject({ civ: 0, city: city.id, tile: a });
    expect(isWorkable(state, a)).toBe(false);
    expect(tileYield(state, ctx, a, city.owner).food.total).toBe(0);
    expect(isWorkable(state, d)).toBe(true);
    expect(city.overflow).toBe(50);
    expect(builder.charges).toBe(4);
    expect(initialCharges(state, ctx, 0, 'unit.builder', 3)).toBe(4);
    expect(initialCharges(state, ctx, 1, 'unit.builder', 3)).toBe(3);
    expect(cityYields(state, ctx, city).culture.parts).toContainEqual(
      expect.objectContaining({
        value: 20,
        source: expect.objectContaining({ id: 'won.pyramids' }),
      }),
    );
    expect(rival.progress['building:bld.library']).toBe(650);
    expect(rival.overflow).toBe(0);
    expect(set(rival, d)).toMatchObject({ ok: false, reason: 'ERR_DIST_WONDER_BUILT' });
    expectInvariants(state, ctx);
    return { hash: hashState(state), events };
  }
  expect(run()).toEqual(run());
});

test('WP-118-AC5 DIST-880: Stonehenge tops up eligible Prophet points or grants its Faith fallback', () => {
  for (const eligible of [true, false]) {
    const { state, city, a, b, set, unlock, produce } = fixture();
    unlock();
    if (!eligible) state.religion.foundable.push(0);
    state.map.tiles[b]!.resource = 'res.stone';
    expect(set(city, a, 'won.stonehenge').ok).toBe(true);
    state.greatPeople.points[0] = { 'gp.great_prophet': 100 };
    produce(1500, 0);
    expect(state.wonders.built['won.stonehenge']?.city).toBe(city.id);
    expect(state.greatPeople.points[0]!['gp.great_prophet']).toBe(eligible ? 0 : 100);
    expect(state.greatPeople.prophetsClaimed).toBe(eligible ? 1 : 0);
    expect(state.religion.foundable).toEqual([0]);
    expect(state.civs[0]!.faith).toBe(eligible ? 0 : 600);
  }
});

test('WP-118-AC3 WP-118-AC4 DIST-810 DIST-820 DIST-830: warn met contenders using post-step progress and only negative difficulty', () => {
  const { state, city, rival, a, d, set, unlock, produce } = fixture();
  unlock();
  expect(set(city, a).ok).toBe(true);
  expect(set(city).ok).toBe(true);
  expect(set(rival, d).ok).toBe(true);
  state.wonders.sites[d]!.progress = 1540;
  state.meta.setup.difficulty = 'diff.chieftain';
  addPair(state, '0:1').met = null;
  expect(produce(0, 50).some(({ type }) => type === 'WonderRaceWarning')).toBe(false);
  expect(state.wonders.sites[d]!.progress).toBe(1580);
  addPair(state, '0:1').met = 1;
  expect(produce(0, 50)).toContainEqual(
    expect.objectContaining({
      type: 'WonderRaceWarning',
      civ: 0,
      wonder: 'won.pyramids',
      rival: 1,
      turnsLeft: 2,
    }),
  );
  state.meta.setup.difficulty = 'diff.king';
  produce(0, 50);
  expect(state.wonders.sites[d]!.progress).toBe(1670);
  expect(state.wonders.built['won.pyramids']).toBeUndefined();
  expect(state.wonders.sites[a]).toBeDefined();
});
