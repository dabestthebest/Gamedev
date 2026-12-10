import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, cityStateBonuses, cityYields, hashState } from '#rules/api.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-111b-AC1 WP-111b-AC2 WP-111b-AC3 UI-560 CS-410 CS-520: project actual tier eligibility and conditional suzerain bonuses', () => {
  const { state, ctx, units, tiles } = makeState(['gAgPg.g.g.gBgQg.g.g.gCg.g.g.g.gDg.g.g.g.gE'], {
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
      { kind: 'cityState', cityStateType: 'cs.antananarivo' },
      { kind: 'cityState', cityStateType: 'cs.kabul' },
    ],
    units: { A: { owner: 0, type: 'unit.settler' }, B: { owner: 0, type: 'unit.settler' } },
  });
  for (const label of ['A', 'B'])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units[label]! }, ctx).ok).toBe(
      true,
    );
  const capital = state.civs[0]!.capital!;
  const colony = state.map.tiles[tiles.B!]!.city!;
  for (const [tile, city, pillaged] of [
    [tiles.P!, capital, false],
    [tiles.Q!, colony, true],
  ] as const) {
    state.map.tiles[tile]!.city = city;
    state.districts.byTile[tile] = {
      tile,
      city,
      type: 'dist.campus',
      builtAs: 'dist.campus',
      complete: true,
      progress: 0,
      cost: 0,
      pillaged,
      hp: 0,
      strikeTurn: null,
      buildings: [],
    };
  }
  for (const [id, type, tile] of [
    [2, 'cs.geneva', tiles.C!],
    [3, 'cs.antananarivo', tiles.D!],
    [4, 'cs.kabul', tiles.E!],
  ] as const) {
    transact(state, ctx, SYSTEMS, (tx) => createCityStateCity(state, tx, id, tile, []), {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    });
    state.cityStates.states[id] = {
      city: state.civs[id]!.capital,
      type,
      envoys: { 0: 3 },
      suzerain: null,
      quests: {},
      firstMet: null,
      questEmptied: {},
      directWars: [],
      envoysAtConquest: {},
      levy: null,
      levyReadyTurn: 0,
    };
  }
  const contact = addPair(state, pairKey(0, 2));
  contact.met = null;
  const project = (id = 2) => cityStateBonuses(state, ctx, 0, id);
  expect(project()).toBeNull();
  contact.met = 1;
  const before = hashState(state);
  const projection = project();
  expect(projection).toMatchObject({
    current: 40,
    tiers: [
      { envoys: 1, unlocked: true, cities: [capital], projected: 20 },
      { envoys: 3, unlocked: true, cities: [capital], projected: 20 },
      { envoys: 6, unlocked: false, cities: [capital], projected: 20 },
    ],
    unique: [{ percentage: 10, active: false }],
  });
  const actual = [capital, colony]
    .flatMap((id) =>
      cityYields(state, ctx, state.cities[id]!).science.parts.filter(
        ({ label }) => label === 'BD_CITY_STATE_ENVOYS',
      ),
    )
    .reduce((sum, { value }) => sum + value, 0);
  expect(actual).toBe(projection?.current);
  expect(project()).toEqual(projection);
  expect(hashState(state)).toBe(before);

  state.cityStates.states[2]!.suzerain = 0;
  expect(project()?.unique).toMatchObject([{ percentage: 10, active: true }]);
  addPair(state, pairKey(0, 1)).status = 'war';
  expect(project()?.unique).toMatchObject([{ percentage: 10, conditionMet: false, active: false }]);
  contact.status = 'war';
  expect(project()).toMatchObject({ paused: true, current: 0 });

  addPair(state, pairKey(0, 3)).met = 1;
  state.cityStates.states[3]!.suzerain = 0;
  state.greatPeople.recruited[0] = 6;
  expect(project(3)?.unique).toMatchObject([{ percentage: 18, active: true }]);
  state.greatPeople.recruited[0] = 12;
  expect(project(3)?.unique).toMatchObject([{ percentage: 30, active: true }]);

  addPair(state, pairKey(0, 4)).met = 1;
  expect(project(4)).toMatchObject({ current: 0, unitsOnly: true });
  state.cities[capital]!.queue = [{ kind: 'unit', id: 'unit.archer' }];
  expect(project(4)).toMatchObject({
    current: 20,
    tiers: [{ projected: 20 }, { projected: 0 }, { projected: 0 }],
  });
  state.cities[capital]!.queue = [{ kind: 'unit', id: 'unit.builder' }];
  expect(project(4)).toMatchObject({ current: 0 });
});
