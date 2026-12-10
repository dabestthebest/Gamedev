import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import type { Effect, EffectTarget } from '#rules/effects/types.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { GreatPersonId, TechId } from '#rules/state/ids.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const { state, ctx, units } = makeState(['gAg.g.g.', ' g.g.g.g.'], {
    seed: 'wp-117a',
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: [],
    boosted: {},
    progress: {},
    queue: [],
    overflow: 0,
    lastScience: 0,
    lifetime: 0,
    futureTechs: 0,
  };
  const city = Object.values(state.cities)[0]!;
  const emit = (person: GreatPersonId, target: EffectTarget, effects: Effect[]) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (active) => {
        for (const effect of effects)
          active.emit(
            {
              type: 'EffectGranted',
              target,
              source: { kind: 'greatPerson', id: person, city: null, civ: 0 },
              effect,
            },
            { civs: [0], tiles: [], global: false },
          );
      },
      { logged: new Set(), depthMax: 8, deliver: true },
    );
  return { state, ctx, city, emit, research: state.tech.civs[0]! };
}

test('WP-117a-AC1 GP-730: science counts mountains beside the target Campus and excludes earlier techs', () => {
  const { state, city, emit, research } = fixture();
  research.known.push('tech.printing_press');
  state.districts.byTile[1] = {
    tile: 1,
    city: city.id,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    progress: 0,
    cost: 0,
    pillaged: false,
    hp: 0,
    strikeTurn: null,
    buildings: [],
  };
  state.map.tiles[2]!.relief = 'mountain';
  state.map.tiles[5]!.relief = 'mountain';
  const events = emit('person.galileo_galilei', { kind: 'city', city: city.id }, [
    { kind: 'science', scope: 'thisCity', when: [], params: { pct: 20, perMountain: 20 } },
  ]);
  expect(research.overflow).toBe(2130);
  expect(events.find((event) => event.type === 'ResearchGranted')).toMatchObject({
    civ: 0,
    amount: research.overflow,
    cause: 'greatPerson',
  });
});

test('WP-117a-AC2 WP-117a-AC3 GP-770: named and random eurekas apply in order and an empty pool does not draw', () => {
  const run = () => {
    const { state, ctx, emit, research } = fixture();
    const names = ['tech.mathematics', 'tech.iron_working'] as const;
    for (const tech of ctx.rules.order.tech ?? [])
      if (ctx.rules.records[tech]?.era === 'era.classical' && !names.some((id) => id === tech))
        research.known.push(tech as TechId);
    const event = (params: Effect['params']): Effect => ({
      kind: 'grant',
      scope: 'civ',
      when: [],
      params,
    });
    const results = emit('person.euclid', { kind: 'civ', civ: 0 }, [
      event({ kind: 'eureka', tech: names[0] }),
      event({ kind: 'randomEureka', eras: ['era.classical'], count: 1 }),
    ]);
    expect(results.filter(({ type }) => type === 'EurekaTriggered')).toMatchObject(
      names.map((tech) => ({ tech, cause: 'greatPerson' })),
    );
    const rng = structuredClone(state.meta.rng.greatPeople);
    const fallback = emit('person.euclid', { kind: 'civ', civ: 0 }, [
      event({ kind: 'randomEureka', eras: ['era.classical'], count: 1 }),
      event({ kind: 'eureka', tech: names[0] }),
    ]);
    expect(state.meta.rng.greatPeople).toEqual(rng);
    expect(fallback.filter(({ type }) => type === 'ResearchGranted')).toHaveLength(2);
    expect(research.overflow).toBeGreaterThan(0);
    return { results, fallback, hash: hashState(state) };
  };
  expect(run()).toEqual(run());
});
