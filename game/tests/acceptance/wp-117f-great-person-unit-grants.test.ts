import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import type { Effect, EffectTarget } from '#rules/effects/types.ts';
import { transact } from '#rules/engine/transaction.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function fixture() {
  const f = makeState(['gSg.g.g.g.g.g.gT'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      T: { owner: 1, type: 'unit.settler' },
    },
  });
  const { state, ctx, units } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const grant = (
    params: Effect['params'],
    target: EffectTarget = { kind: 'city', city: city.id },
  ) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) =>
        tx.emit(
          {
            type: 'EffectGranted',
            target,
            source: { kind: 'greatPerson', id: 'person.hannibal_barca', city: city.id, civ: 0 },
            effect: {
              kind: 'grant',
              params: { kind: 'unit', promotionLevels: 0, ...params },
              scope: 'thisCity',
              when: [],
            },
          },
          { civs: [0], tiles: [city.tile], global: false },
        ),
      {
        logged: new Set(),
        depthMax: 8,
        deliver: true,
      },
    );
  return { ...f, city, grant };
}

test('WP-117f-AC1 GP-750: newest available line member respects tech and supply and gets its promotion', () => {
  const { state, ctx, grant } = fixture();
  state.tech.civs[0] = {
    known: ['tech.iron_working'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    lastScience: 0,
    futureTechs: 0,
    lifetime: 0,
  };
  const events = grant({ line: 'uclass.melee', promotionLevels: 1 });
  expect(events).toContainEqual(
    expect.objectContaining({ type: 'UnitCreated', unitType: 'unit.warrior' }),
  );
  expect(events).toContainEqual(expect.objectContaining({ type: 'PromotionAvailable' }));
  expectInvariants(state, ctx);
});

test('WP-117f-AC2 GP-750: named Trader appears at its home city; other grants search past production radius', () => {
  const { state, ctx, grant, city } = fixture();
  grant({ type: 'unit.trader' });
  expect(Object.values(state.units)).toContainEqual(
    expect.objectContaining({ type: 'unit.trader', tile: city.tile, homeCity: city.id }),
  );
  for (let i = 0; i < 5; i++) grant({ type: 'unit.warrior' });
  expect(Object.values(state.units)).toContainEqual(
    expect.objectContaining({ type: 'unit.warrior', tile: city.tile + 4 }),
  );
  expectInvariants(state, ctx);
});

test('WP-117f-AC3 GP-750: a civic target and an unavailable line pay the correct base gold fallback', () => {
  const { state, ctx, grant } = fixture();
  const before = state.civs[0]!.gold;
  grant({ type: 'unit.warrior' }, { kind: 'civ', civ: 0 });
  expect(state.civs[0]!.gold - before).toBe(1200);
  grant({ line: 'uclass.siege' });
  expect(state.civs[0]!.gold - before).toBe(
    1200 + Number(ctx.rules.records['unit.catapult']!.cost) * 4,
  );
  expectInvariants(state, ctx);
});
