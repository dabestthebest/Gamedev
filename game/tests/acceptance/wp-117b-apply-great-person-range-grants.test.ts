import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { hashState } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-117b-AC1 WP-117b-AC2 WP-117b-AC3 GP-780 UNIT-860 UNIT-865: range grants heal and promote eligible land units in UnitId order', () => {
  const run = () => {
    const { state, ctx, tiles, units } = makeState(['gAgGgFgDgC', ' ~Bg.~Eg.g.'], {
      seed: 'wp-117b',
      units: {
        A: { owner: 0, type: 'unit.warrior', xp: 5, hp: 40, moves: 0 },
        B: { owner: 0, type: 'unit.swordsman', xp: 35, hp: 60, embarked: true, moves: 0 },
        D: { owner: 1, type: 'unit.warrior', hp: 50 },
        C: { owner: 0, type: 'unit.archer', hp: 50 },
        E: { owner: 0, type: 'unit.galley', hp: 50 },
        F: { owner: 0, type: 'unit.warrior', xp: 100 },
      },
    });
    const a = state.units[units.A!]!;
    const b = state.units[units.B!]!;
    a.order = { kind: 'skip', turn: state.meta.turn };
    const excluded = [units.C!, units.D!, units.E!, units.F!];
    const unchanged = excluded.map((id) => structuredClone(state.units[id]));
    const target = { kind: 'tile', tile: tiles.G!, civ: 0 } as const;
    const source = { kind: 'greatPerson', id: 'person.timur', city: null, civ: 0 } as const;
    const events = transact(
      state,
      ctx,
      SYSTEMS,
      (active) => {
        for (const kind of ['promote', 'heal'])
          active.emit(
            {
              type: 'EffectGranted',
              target,
              source,
              effect: {
                kind: 'grant',
                scope: 'unitsInRange',
                params: { kind, domain: 'land', levels: 1 },
                when: [],
              },
            },
            { civs: [0], tiles: [], global: false },
          );
      },
      { logged: new Set(), depthMax: 8, deliver: true },
    );
    expect(a).toMatchObject({
      xp: 10,
      hp: 100,
      moves: 0,
      order: { kind: 'skip', turn: state.meta.turn },
    });
    expect(b).toMatchObject({ xp: 60, hp: 100, moves: 0, embarked: true });
    expect(excluded.map((id) => state.units[id])).toEqual(unchanged);
    expect(events.filter(({ type }) => type === 'PromotionAvailable')).toMatchObject([
      { unit: a.id },
      { unit: b.id },
    ]);
    expect(events.filter(({ type }) => type === 'UnitHealed')).toMatchObject([
      { unit: a.id, amount: 60 },
      { unit: b.id, amount: 40 },
    ]);
    return { events, hash: hashState(state) };
  };
  expect(run()).toEqual(run());
});
