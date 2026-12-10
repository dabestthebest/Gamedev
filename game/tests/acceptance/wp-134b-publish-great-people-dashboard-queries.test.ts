import { expect, test } from 'vitest';
import { applyCommand, greatPeopleDashboard, hashState } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { recomputeOffers } from '#rules/greatpeople/offers.ts';
import { patronagePrice } from '#rules/greatpeople/recruitment.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-134b-AC1 WP-134b-AC2 WP-134b-AC3 GP-300 UI-540: read yields, quotes and public history without mutation', () => {
  const { state, ctx, tiles, units } = makeState(['gSgAg.g.g.'], {
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.england' },
    ],
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  const city = state.civs[0]!.capital!;
  state.districts.byTile[tiles.A!] = {
    tile: tiles.A!,
    city,
    type: 'dist.campus',
    builtAs: 'dist.campus',
    complete: true,
    cost: 540,
    progress: 540,
    hp: 100,
    pillaged: false,
    strikeTurn: null,
    buildings: [],
  };
  const cls = 'gp.great_scientist';
  state.greatPeople.points = { 0: { [cls]: 180 }, 1: { [cls]: 300 }, 2: { [cls]: 900 } };
  state.greatPeople.claimed['person.imhotep'] = { civ: 2, turn: 1, city };
  state.greatPeople.passed[1] = ['person.hypatia'];
  addPair(state, pairKey(0, 1)).met = 1;
  recomputeOffers(state, ctx, false);
  const before = hashState(state);
  const dashboard = greatPeopleDashboard(state, ctx, 0);
  const row = dashboard.rows.find((entry) => entry.cls === cls)!;
  expect(row).toMatchObject({
    banked: 180,
    perTurn: 10,
    cityPoints: [{ city, breakdown: { total: 10 } }],
    rivals: [{ civ: 1, points: 300 }],
  });
  expect(row.offers).toMatchObject([
    { person: 'person.euclid', turns: 7, priority: [1] },
    { person: 'person.hypatia', turns: 7, priority: [] },
  ]);
  expect(row.offers[0]!.gold).toMatchObject(patronagePrice(state, ctx, 0, 'person.euclid', 'gold'));
  expect(dashboard.history).toEqual([{ person: 'person.imhotep', turn: 1, civ: null, city: null }]);
  expect(greatPeopleDashboard(state, ctx, 0)).toEqual(dashboard);
  expect(hashState(state)).toBe(before);
});
