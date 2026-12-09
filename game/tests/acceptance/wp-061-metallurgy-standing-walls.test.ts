import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test.each([false, true])(
  'WP-061-AC2 TECH-430: Metallurgy counts standing walls when the third city completes its walls (earlier walls standing: %s)',
  (standing) => {
    const { state, ctx, units } = makeState(['gAg.g.g.gBg.g.g.gC'], {
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 0, type: 'unit.settler' },
        C: { owner: 0, type: 'unit.settler' },
      },
    });
    state.tech.civs[0] = {
      known: ['tech.masonry'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      lifetime: 0,
      lastScience: 0,
      futureTechs: 0,
    };
    state.civs[0]!.gold = 20000;
    for (const symbol of ['A', 'B', 'C'])
      expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units[symbol]! }, ctx).ok).toBe(
        true,
      );
    const [first, second, third] = Object.values(state.cities);
    const buildWalls = (city: number) => {
      const result = applyCommand(
        state,
        {
          type: 'PurchaseItem',
          city,
          civ: 0,
          item: { kind: 'building', id: 'bld.ancient_walls' },
          currency: 'gold',
        },
        ctx,
      );
      if (!result.ok) throw new Error(result.reason);
      return result.events;
    };
    for (const city of [first!, second!]) {
      buildWalls(city.id);
      expect(city.wallHp).toBe(75);
      if (!standing) city.wallHp = 0;
    }
    expect(Object.keys(state.units)).toHaveLength(0);
    expect(third!.wallHp).toBe(0);
    const events = buildWalls(third!.id);
    expect(third!.wallHp).toBe(75);
    expect(events).toContainEqual(
      expect.objectContaining({
        type: 'BuildingCompleted',
        city: third!.id,
        building: 'bld.ancient_walls',
      }),
    );
    expect(
      events.filter(
        (event) => event.type === 'EurekaTriggered' && event.tech === 'tech.metallurgy',
      ),
    ).toHaveLength(standing ? 1 : 0);
  },
);
