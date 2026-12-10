import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { cityYields } from '#rules/cities/economy.ts';
import { districtCapacity } from '#rules/districts/sites.ts';
import { transact } from '#rules/engine/transaction.ts';
import { recruit } from '#rules/greatpeople/recruitment.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';
import { testRuleset } from '#tests/support/ruleset.ts';

test('WP-117d-AC1 WP-117d-AC2 GP-800 GP-810: recruitment enables a named legacy only where its building is active', () => {
  const base = testRuleset();
  const { state, ctx, tiles, units } = makeState(['gSgDg.g.g.gT'], {
    rules: {
      ...base,
      records: {
        ...base.records,
        'bld.madrasa': {
          ...base.records['bld.university']!,
          id: 'bld.madrasa',
          replaces: 'bld.university',
          civ: 'civ.arabia',
        },
      },
    },
    units: {
      S: { owner: 0, type: 'unit.settler' },
      T: { owner: 1, type: 'unit.settler' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  const tile = tiles.D!;
  Object.assign(state.map.tiles[tile]!, { city: city.id, owner: 0 });
  const library = { id: 'bld.library', builtAs: 'bld.library', pillaged: false, turn: 1 } as const;
  const madrasa = { id: 'bld.madrasa', builtAs: 'bld.madrasa', pillaged: false, turn: 1 } as const;
  state.districts.byTile[tile] = {
    tile,
    city: city.id,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    pillaged: false,
    hp: 0,
    progress: 0,
    cost: 0,
    strikeTurn: null,
    buildings: [{ ...library }, { ...madrasa }],
  };
  const bonuses = () =>
    cityYields(state, ctx, city).science.parts.filter(
      ({ source }) => source?.kind === 'greatPerson',
    );
  expect(bonuses()).toEqual([]);
  transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      recruit(state, tx, 0, 'person.hypatia', 'free');
      recruit(state, tx, 0, 'person.isaac_newton', 'free');
    },
    { logged: new Set(), depthMax: 8, deliver: true },
  );
  expect(bonuses()).toMatchObject([
    { label: 'person.hypatia', value: 10 },
    { label: 'person.isaac_newton', value: 20 },
  ]);
  for (const unit of Object.keys(state.greatPeople.units).map(Number)) {
    expect(applyCommand(state, { type: 'DisbandUnit', civ: 0, unit }, ctx).ok).toBe(true);
  }
  expect(bonuses()).toHaveLength(2);
  state.districts.byTile[tile]!.buildings[1]!.pillaged = true;
  expect(bonuses()).toMatchObject([{ label: 'person.hypatia', value: 10 }]);
  state.districts.byTile[tile]!.pillaged = true;
  expect(bonuses()).toEqual([]);
  expectInvariants(state, ctx);
});

test('WP-117d-AC3 GP-800: capital and embarked legacies use their claimed owner and scope', () => {
  const { state, ctx, units } = makeState(['gS~E~F'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      E: { owner: 0, type: 'unit.swordsman', embarked: true },
      F: { owner: 1, type: 'unit.swordsman', embarked: true },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const capital = state.cities[state.civs[0]!.capital!]!;
  state.greatPeople.claimed['person.bi_sheng'] = { civ: 0, turn: 1, city: null };
  state.greatPeople.claimed['person.leif_erikson'] = { civ: 0, turn: 1, city: null };
  expect(districtCapacity(state, ctx, capital).max).toBe(2);
  expect(maxMovement(state, ctx, state.units[units.E!]!)).toBe(12);
  expect(maxMovement(state, ctx, state.units[units.F!]!)).toBe(8);
  state.civs[0]!.capital = null;
  expect(districtCapacity(state, ctx, capital).max).toBe(1);
  state.civs[0]!.alive = false;
  expect(maxMovement(state, ctx, state.units[units.E!]!)).toBe(8);
});
