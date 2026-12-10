import { expect, test } from 'vitest';
import { applyCommand, hashState, religionDashboard, validateCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-133b-AC1 WP-133b-AC2 WP-133b-AC3 UI-530: forecast Faith, quote purchases, and mask unknown founder and city data', () => {
  const { state, ctx, tiles, units } = makeState(['gSgHg.g.g.g.g.g.g.g.gY'], {
    units: {
      S: { owner: 0, type: 'unit.settler' },
      Y: { owner: 1, type: 'unit.settler' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.Y! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  const city = state.civs[0]!.capital!;
  const foreign = state.civs[1]!.capital!;
  state.cities[foreign]!.customName = 'Uncharted';
  const tile = tiles.H!;
  state.districts.byTile[tile] = {
    tile,
    city,
    type: 'dist.holy_site',
    builtAs: 'dist.holy_site',
    complete: true,
    cost: 540,
    progress: 540,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    buildings: [{ id: 'bld.shrine', builtAs: 'bld.shrine', pillaged: false, turn: 1 }],
  };
  state.religion.pantheons = { 0: 'bel.fertility_rites', 1: 'bel.divine_spark' };
  for (const [id, founder, holyCity] of [
    ['religion.buddhism', 0, city],
    ['religion.islam', 1, foreign],
  ] as const) {
    state.religion.religions[id] = {
      id,
      founder,
      holyCity,
      beliefs: [],
      customName: null,
      enhanced: false,
      founded: 1,
    };
    state.religion.cities[holyCity]!.majority = id;
  }
  state.greatPeople.prophetsClaimed = 2;
  state.greatPeople.points[1] = { 'gp.great_prophet': 125 };
  const before = hashState(state);
  const view = religionDashboard(state, ctx, 0);
  expect(view).toMatchObject({
    faith: 0,
    conversion: 20,
    religions: [
      { id: 'religion.buddhism', founder: 0, following: 1 },
      { id: 'religion.islam', founder: null, holyCity: null, following: 0 },
    ],
    prophetRace: [{ civ: 0, points: 0 }],
    pantheons: [{ civ: 0, belief: 'bel.fertility_rites' }],
  });
  expect(view.income).toBe(view.cityParts[0]!.value.total + view.conversion);
  const missionary = view.purchases.find(({ item }) => item === 'unit.missionary')!;
  expect(validateCommand(state, missionary.command, ctx)).toMatchObject({
    reason: 'ERR_CITY_NOT_ENOUGH_FAITH',
  });
  expect(religionDashboard(state, ctx, 0)).toEqual(view);
  expect(hashState(state)).toBe(before);
  state.civs[0]!.faith = missionary.price;
  expect(applyCommand(state, missionary.command, ctx).ok).toBe(true);
  expect(state.civs[0]!.faith).toBe(0);
  addPair(state, pairKey(0, 1)).met = 1;
  expect(religionDashboard(state, ctx, 0)).toMatchObject({
    prophetRace: [
      { civ: 0, points: 0 },
      { civ: 1, points: 125 },
    ],
    religions: [{ founder: 0 }, { founder: 1, holyCity: null, following: 0 }],
  });
});
