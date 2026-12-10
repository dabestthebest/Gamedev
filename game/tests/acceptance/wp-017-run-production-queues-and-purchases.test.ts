import { expect, test } from 'vitest';
import type { Ruleset } from '#data/ruleset.ts';
import {
  applyCommand,
  checkInvariants,
  chopAmount,
  createContext,
  createGame,
  hashState,
} from '#rules/api.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { produceItems } from '#rules/cities/production.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { TechId } from '#rules/state/ids.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';

function navalFixture(rows: string[], rules: Ruleset = testRuleset()) {
  const { state, ctx, units, tiles } = makeState(rows, {
    rules,
    units: { S: { owner: 0, type: 'unit.settler' } },
    gold: { 0: 1000 },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const learn = (...known: TechId[]) => {
    state.tech.civs[0] = {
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
  const queue = (item: (typeof city.queue)[number]) =>
    applyCommand(
      state,
      { type: 'SetQueue', civ: 0, city: city.id, items: [item], repeat: false },
      ctx,
    );
  const buy = (id: 'unit.galley' | 'unit.quadrireme') =>
    applyCommand(
      state,
      { type: 'PurchaseItem', civ: 0, city: city.id, item: { kind: 'unit', id }, currency: 'gold' },
      ctx,
    );
  const produce = (amount: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => produceItems(state, tx, { production: { [city.id]: amount } }),
      { depthMax: 4, deliver: true, logged: new Set() },
    );
  return { state, ctx, tiles, city, learn, queue, buy, produce };
}

test('WP-017-AC1 REL-600: the pulled-forward Missionary is registered but cannot be trained or purchased', () => {
  const { state, ctx, city, queue } = navalFixture(['gSg.']);
  const item = { kind: 'unit', id: 'unit.missionary' } as const;
  expect(ctx.rules.records[item.id]).toMatchObject({
    class: 'uclass.religious',
    moves: 16,
    sight: 2,
    charges: 2,
    cost: null,
    buildable: false,
    goldPurchase: false,
    faithPrice: 'religion',
  });
  expect(ctx.rules.records['uclass.religious']?.military).toBe(false);
  expect(queue(item).ok).toBe(false);
  for (const currency of ['gold', 'faith'] as const)
    expect(
      applyCommand(state, { type: 'PurchaseItem', civ: 0, city: city.id, item, currency }, ctx).ok,
    ).toBe(false);
});

test('WP-017-AC1 UNIT-060 UNIT-070 CITY-670: an obsolete ship cannot be queued or bought and its progress moves to an available successor', () => {
  const { city, learn, queue, buy, produce } = navalFixture(['gS~C']);
  const quadrireme = { kind: 'unit', id: 'unit.quadrireme' } as const;
  learn('tech.shipbuilding');
  expect(queue(quadrireme).ok).toBe(true);
  city.progress['unit:unit.quadrireme'] = 949;
  city.progress['unit:unit.frigate'] = 2000;
  learn('tech.shipbuilding', 'tech.navigation', 'tech.steel');
  expect(queue(quadrireme)).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(buy(quadrireme.id)).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(produce(0)).not.toContainEqual(expect.objectContaining({ type: 'UnitCreated' }));
  expect(city.queue).toEqual([{ kind: 'unit', id: 'unit.frigate' }]);
  expect(city.progress['unit:unit.quadrireme']).toBeUndefined();
  expect(city.progress['unit:unit.frigate']).toBe(2249);
  expect(produce(1)).toContainEqual(
    expect.objectContaining({ type: 'UnitCreated', unitType: 'unit.frigate' }),
  );
});

test('WP-017-AC1 CITY-590 CITY-650 UNIT-060 UNIT-080 UNIT-090: coastal cities buy and train ships in Harbor, Center and water slots', () => {
  const { state, ctx, city, tiles, learn, queue, buy, produce } = navalFixture(['gS~CoO~B']);
  const galley = { kind: 'unit', id: 'unit.galley' } as const;
  expect(queue(galley)).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(buy('unit.galley')).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  learn('tech.sailing');
  expect(buy('unit.quadrireme')).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(buy('unit.galley').ok).toBe(true);
  const first = Object.values(state.units)[0]!;
  expect(first).toMatchObject({ type: 'unit.galley', tile: city.tile, moves: 12, embarked: false });
  learn('tech.sailing', 'tech.shipbuilding');
  expect(queue({ kind: 'district', id: 'dist.harbor', tile: tiles.C! }).ok).toBe(true);
  expect(produce(5000)).toContainEqual(
    expect.objectContaining({ type: 'DistrictCompleted', tile: tiles.C }),
  );
  city.overflow = 0;
  expect(queue({ kind: 'unit', id: 'unit.quadrireme' }).ok).toBe(true);
  expect(produce(950)).toContainEqual(
    expect.objectContaining({
      type: 'UnitCreated',
      unitType: 'unit.quadrireme',
      tile: tiles.C,
      cause: 'trained',
    }),
  );
  const second = Object.values(state.units).find(({ type }) => type === 'unit.quadrireme')!;
  expect(second).toMatchObject({ moves: 0, maxMoves: 12, embarked: false });
  expect(buy('unit.galley').ok).toBe(true);
  expect(Object.values(state.units).find(({ tile }) => tile === tiles.B)).toMatchObject({
    type: 'unit.galley',
    moves: 12,
    embarked: false,
  });
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test.each(['trained', 'purchased'] as const)(
  'WP-017-AC3 CITY-650 UNIT-080: %s land military prefers a free standing Encampment',
  (cause) => {
    const { state, ctx, city, tiles, learn, queue, produce } = navalFixture(['gSg.gE']);
    const tile = tiles.E!;
    const warrior = { kind: 'unit', id: 'unit.warrior' } as const;
    const buy = (item: typeof warrior | { kind: 'unit'; id: 'unit.builder' }) =>
      applyCommand(
        state,
        { type: 'PurchaseItem', civ: 0, city: city.id, item, currency: 'gold' },
        ctx,
      );
    learn('tech.bronze_working');
    Object.assign(state.map.tiles[tile]!, { city: city.id, owner: 0 });
    expect(queue({ kind: 'district', id: 'dist.encampment', tile }).ok).toBe(true);
    expect(produce(5000)).toContainEqual(
      expect.objectContaining({ type: 'DistrictCompleted', tile }),
    );
    const encampment = state.districts.byTile[tile]!;
    expect(encampment.hp).toBeGreaterThan(0);
    state.civs[0]!.gold = 10000;
    if (cause === 'trained') {
      expect(queue(warrior).ok).toBe(true);
      produce(500);
    } else {
      expect(buy(warrior).ok).toBe(true);
    }
    const first = Object.values(state.units).find(({ type }) => type === warrior.id);
    expect(first).toMatchObject({ tile });
    if (cause === 'purchased') {
      expect(buy(warrior).ok).toBe(true);
      expect(
        Object.values(state.units)
          .filter(({ type }) => type === warrior.id)
          .map(({ tile }) => tile),
      ).toEqual([tile, city.tile]);
      delete state.units[first!.id];
      const atCenter = Object.values(state.units).find(({ type }) => type === warrior.id)!;
      delete state.units[atCenter.id];
      expect(buy({ kind: 'unit', id: 'unit.builder' }).ok).toBe(true);
      expect(Object.values(state.units).find(({ type }) => type === 'unit.builder')?.tile).toBe(
        city.tile,
      );
      encampment.hp = 0;
      expect(buy(warrior).ok).toBe(true);
      expect(Object.values(state.units).find(({ type }) => type === warrior.id)?.tile).toBe(
        city.tile,
      );
    }
  },
);

test('WP-017-AC1 UNIT-070 UNIT-940 CITY-580 CITY-670: a strategic unit waits at cost when its last slot is lost', () => {
  const rules = withRules(testRuleset(), {
    'units.json': { 'unit.galley': { resource: 'res.iron' } },
  });
  const { state, city, tiles, learn, queue, buy, produce } = navalFixture(['gMgS~C'], rules);
  const galley = { kind: 'unit', id: 'unit.galley' } as const;
  const mine = state.map.tiles[tiles.M!]!;
  Object.assign(mine, {
    resource: 'res.iron',
    improvement: 'imp.mine',
    relief: 'hills',
    pillaged: true,
  });
  learn('tech.sailing', 'tech.bronze_working');
  expect(queue(galley)).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(buy('unit.galley')).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  mine.pillaged = false;
  expect(queue(galley).ok).toBe(true);
  mine.pillaged = true;
  expect(queue(galley).ok).toBe(true);
  expect(buy('unit.galley')).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(produce(500).some(({ type }) => type === 'UnitCreated')).toBe(false);
  expect(city.progress['unit:unit.galley']).toBe(500);
  expect(city.queue).toEqual([galley]);
  mine.pillaged = false;
  expect(produce(0)).toContainEqual(
    expect.objectContaining({ type: 'UnitCreated', unitType: 'unit.galley', cause: 'trained' }),
  );
  expect(buy('unit.galley').ok).toBe(true);
});

test('WP-017-AC1 CITY-590 CITY-640 CITY-650 UNIT-060 UNIT-080: an inland port needs a completed Harbor and ships wait for space', () => {
  const { state, ctx, city, tiles, learn, queue, buy, produce } = navalFixture(['gSgA~C']);
  const galley = { kind: 'unit', id: 'unit.galley' } as const;
  learn('tech.sailing', 'tech.shipbuilding');
  expect(queue(galley)).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(buy('unit.galley')).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  Object.assign(state.map.tiles[tiles.C!]!, { city: city.id, owner: 0 });
  expect(queue({ kind: 'district', id: 'dist.harbor', tile: tiles.C! }).ok).toBe(true);
  expect(buy('unit.galley')).toMatchObject({ ok: false, reason: 'ERR_CITY_NOT_BUILDABLE' });
  expect(produce(5000)).toContainEqual(
    expect.objectContaining({ type: 'DistrictCompleted', tile: tiles.C }),
  );
  city.overflow = 0;
  expect(buy('unit.galley').ok).toBe(true);
  const ship = Object.values(state.units)[0]!;
  expect(ship.tile).toBe(tiles.C);
  expect(buy('unit.galley')).toMatchObject({ ok: false, reason: 'ERR_UNITS_NO_SPACE' });
  expect(queue(galley).ok).toBe(true);
  expect(produce(500).some(({ type }) => type === 'UnitCreated')).toBe(false);
  expect(city.progress['unit:unit.galley']).toBe(500);
  delete state.units[ship.id];
  expect(produce(0)).toContainEqual(
    expect.objectContaining({
      type: 'UnitCreated',
      unitType: 'unit.galley',
      tile: tiles.C,
      cause: 'trained',
    }),
  );
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-017-AC1 CITY-580 CITY-620 CITY-640 CITY-680 CITY-690: switch, cancel and complete a slice queue', () => {
  function play() {
    const ctx = createContext(testRuleset(), { checkInvariants: true, allowDebug: false });
    const { state } = createGame(
      {
        seed: '42',
        mapSize: 'mapsize.small',
        mapType: 'maptype.continents',
        difficulty: 'diff.prince',
        players: [
          { civType: 'civ.rome', human: true },
          { civType: 'civ.korea', human: false },
        ],
        cityStateCount: 0,
        barbarians: 'off',
        villages: false,
        victories: { domination: true, science: true, culture: true },
        religionLimit: 'standard',
        startQuality: 'balanced',
        flags: {},
      },
      ctx,
    );
    const settler = Object.values(state.units).find(
      ({ owner, type }) => owner === 0 && type === 'unit.settler',
    )!;
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: settler.id }, ctx).ok).toBe(true);
    const city = Object.values(state.cities)[0]!;
    const builder = { kind: 'unit', id: 'unit.builder' } as const;
    const monument = { kind: 'building', id: 'bld.monument' } as const;
    function queue(...items: (typeof builder | typeof monument)[]) {
      expect(
        applyCommand(state, { type: 'SetQueue', civ: 0, city: city.id, items, repeat: false }, ctx)
          .ok,
      ).toBe(true);
    }
    function round() {
      expect(applyCommand(state, { type: 'EndTurn', civ: 0, force: true }, ctx).ok).toBe(true);
      for (const civ of [1, 2])
        expect(applyCommand(state, { type: 'EndTurn', civ, force: true }, ctx)).toMatchObject({
          ok: true,
        });
      const result = applyCommand(state, { type: 'EndTurn', civ: 3, force: true }, ctx);
      if (!result.ok) throw new Error(result.reason);
      return result.events;
    }
    queue(builder);
    const before = hashState(state);
    expect(
      applyCommand(
        state,
        { type: 'PurchaseItem', civ: 0, city: city.id, item: builder, currency: 'gold' },
        ctx,
      ),
    ).toMatchObject({
      ok: false,
      reason: 'ERR_CITY_PURCHASE_FUNDS',
    });
    expect(hashState(state)).toBe(before);
    round();
    const saved = city.progress['unit:unit.builder']!;
    expect(saved).toBeGreaterThan(0);
    queue(monument);
    round();
    expect(city.progress['unit:unit.builder']).toBe(saved);
    queue();
    round();
    expect(city.overflow).toBeGreaterThan(0);
    queue(builder);
    city.progress['unit:unit.builder'] = 399;
    const events = round();
    expect(
      events.filter(({ type }) => ['ItemProduced', 'QueueEmpty'].includes(type)),
    ).toMatchObject([
      { type: 'ItemProduced', city: city.id, item: builder },
      { type: 'QueueEmpty', city: city.id },
    ]);
    expect(city.progress['unit:unit.builder']).toBeUndefined();
    expect(Object.values(state.units)).toContainEqual(
      expect.objectContaining({ owner: 0, type: 'unit.builder', tile: city.tile }),
    );
    expect(checkInvariants(state, ctx)).toEqual([]);
    return hashState(state);
  }
  expect(play()).toBe(play());
});

test('WP-017-AC4 CITY-620 CITY-680 TILE-730: tile grants fund the current project or uncapped overflow and credit gold', () => {
  const { state, ctx, units, tiles } = makeState(['gSgT'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const gained = { food: 0, production: 450, gold: 0, culture: 0, science: 0, faith: 0 };
  const grant = () =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => {
        tx.emit(
          { type: 'FeatureRemoved', tile: tiles.T!, feature: 'feat.woods', city: city.id, gained },
          { tiles: [tiles.T!], civs: [0], global: false },
        );
      },
      { logged: new Set(), depthMax: 4, deliver: true },
    );
  const project = { kind: 'project', id: 'proj.utopia' } as const;
  city.queue = [project];
  expect(grant()).toContainEqual(
    expect.objectContaining({ type: 'ProjectStarted', project: project.id }),
  );
  expect(grant().some(({ type }) => type === 'ProjectStarted')).toBe(false);
  expect(city.progress['project:proj.utopia']).toBe(900);
  city.queue = [];
  city.overflow = 1000;
  grant();
  expect(city.overflow).toBe(1450);
  const gold = state.civs[0]!.gold;
  transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      tx.emit(
        {
          type: 'ResourceHarvested',
          tile: tiles.T!,
          resource: 'res.copper',
          city: city.id,
          gained: { ...gained, production: 0, gold: 400 },
        },
        { tiles: [tiles.T!], civs: [0], global: false },
      );
    },
    { logged: new Set(), depthMax: 4, deliver: true },
  );
  expect(state.civs[0]!.gold).toBe(gold + 400);
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-017-AC1 TILE-600 CITY-630 CITY-720: Builder purchases and training share the escalating cost', () => {
  const { state, ctx, units } = makeState(['gSg.g.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
    gold: { 0: 160 },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const civ = state.civs[0]!;
  const city = state.cities[civ.capital!]!;
  const item = { kind: 'unit', id: 'unit.builder' } as const;
  const buy = { type: 'PurchaseItem', civ: 0, city: city.id, item, currency: 'gold' } as const;
  expect(applyCommand(state, buy, ctx).ok).toBe(true);
  expect(civ).toMatchObject({ gold: 0, buildersTrained: 1 });
  expect(
    applyCommand(
      state,
      { type: 'SetQueue', civ: 0, city: city.id, items: [item], repeat: false },
      ctx,
    ).ok,
  ).toBe(true);
  const produce = (amount: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (active) => produceItems(state, active, { production: { [city.id]: amount } }),
      { depthMax: 4, deliver: true, logged: new Set() },
    );
  expect(produce(429).some(({ type }) => type === 'UnitCreated')).toBe(false);
  expect(civ.buildersTrained).toBe(1);
  expect(produce(1)).toContainEqual(
    expect.objectContaining({ type: 'UnitCreated', cause: 'trained' }),
  );
  expect(civ.buildersTrained).toBe(2);
  civ.gold = 1839;
  expect(applyCommand(state, buy, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CITY_PURCHASE_FUNDS',
  });
  civ.gold++;
  expect(applyCommand(state, buy, ctx).ok).toBe(true);
  expect(civ).toMatchObject({ gold: 0, buildersTrained: 3 });
  expect(checkInvariants(state, ctx)).toEqual([]);
});

test('WP-017 CITY-620 CITY-640 CITY-670 CITY-680: chop excess on a blocked Arena funds its district', () => {
  const { state, ctx, units, tiles } = makeState(['gSgDgB'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.builder' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: ['tech.mining', 'tech.horseback_riding'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const city = state.cities[state.civs[0]!.capital!]!;
  const arena = { kind: 'building', id: 'bld.arena' } as const;
  const district = { kind: 'district', id: 'dist.entertainment_complex', tile: tiles.D! } as const;
  const queue = (items: (typeof arena | typeof district)[]) =>
    applyCommand(state, { type: 'SetQueue', civ: 0, city: city.id, items, repeat: false }, ctx);
  expect(queue([district, arena]).ok).toBe(true);
  expect(queue([arena]).ok).toBe(true);
  const progress = 'building:bld.arena';
  const cost = Number(ctx.rules.records[arena.id]!.cost);
  city.progress[progress] = cost - 10;
  const woods = state.map.tiles[tiles.B!]!;
  Object.assign(woods, { owner: 0, city: city.id, feature: 'feat.woods' });
  state.units[units.B!]!.charges = 2;
  const gained = chopAmount(state, ctx, 0, tiles.B!).production;
  expect(gained).toBeGreaterThan(10);
  expect(applyCommand(state, { type: 'RemoveFeature', civ: 0, unit: units.B! }, ctx).ok).toBe(true);
  expect(city.progress[progress]).toBe(cost + gained - 10);
  const produce = (production: number) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) => produceItems(state, tx, { production: { [city.id]: production } }),
      { logged: new Set(), depthMax: 4, deliver: true },
    );
  const overflow = gained - 10 + 20;
  expect(produce(20).map(({ type }) => type)).not.toContain('ItemProduced');
  expect(city.queue).toEqual([arena]);
  expect(city.progress[progress]).toBe(cost);
  expect(city.overflow).toBe(overflow);
  expect(queue([district, arena]).ok).toBe(true);
  produce(0);
  expect(state.districts.byTile[district.tile]!.progress).toBe(overflow);
  expect(city.overflow).toBe(0);
  expect(checkInvariants(state, ctx)).toEqual([]);
});
