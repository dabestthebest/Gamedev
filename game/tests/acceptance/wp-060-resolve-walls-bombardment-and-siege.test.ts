import { expect, test } from 'vitest';
import { applyCommand, hashState, legalCommands } from '#rules/api.ts';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import { processRound } from '#rules/turn/order.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-060 UNIT-730: wall construction and purchases are unavailable until wall HP is implemented', () => {
  const { state, ctx, units } = makeState(['gSg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  state.civs[0]!.gold = 10000;
  state.tech.civs[0] = {
    known: ['tech.masonry', 'tech.castles', 'tech.metallurgy'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const buildings = state.districts.byTile[state.cities[city]!.tile]!.buildings;
  for (const id of ['bld.ancient_walls', 'bld.medieval_walls', 'bld.renaissance_walls'] as const) {
    const item = { kind: 'building', id } as const;
    const queue = { type: 'SetQueue', civ: 0, city, items: [item], repeat: false } as const;
    const purchase = { type: 'PurchaseItem', civ: 0, city, item, currency: 'gold' } as const;
    const before = hashState(state);
    expect(applyCommand(state, { ...queue, items: [item] }, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_CITY_NOT_BUILDABLE',
    });
    expect(applyCommand(state, purchase, ctx)).toMatchObject({
      ok: false,
      reason: 'ERR_CITY_NOT_BUILDABLE',
    });
    expect(legalCommands(state, 0, ctx)).not.toContainEqual(queue);
    expect(legalCommands(state, 0, ctx)).not.toContainEqual(purchase);
    expect(hashState(state)).toBe(before);
    buildings.push({ id, builtAs: id, pillaged: false, turn: 1 });
  }
});

test('WP-060 UNIT-730: a previously queued wall does not block production', () => {
  const { state, ctx, units } = makeState(['gSg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const monument = { kind: 'building', id: 'bld.monument' } as const;
  city.queue = [{ kind: 'building', id: 'bld.ancient_walls' }, monument];
  const events = processRound(
    state,
    ctx,
    SYSTEMS,
    { production: ROUND_STEPS.production },
    { production: { [city.id]: 500 } },
  );
  expect(events.filter(({ type }) => type === 'BuildingCompleted')).toMatchObject([
    { building: monument.id },
  ]);
  expect(city.queue).toEqual([]);
  expect(city.wallHp).toBe(0);
});
