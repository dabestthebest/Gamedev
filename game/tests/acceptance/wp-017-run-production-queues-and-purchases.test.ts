import { expect, test } from 'vitest';
import { applyCommand, checkInvariants, createContext, createGame, hashState } from '#rules/api.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { produceItems } from '#rules/cities/production.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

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
      const result = applyCommand(state, { type: 'EndTurn', civ: 1, force: true }, ctx);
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
