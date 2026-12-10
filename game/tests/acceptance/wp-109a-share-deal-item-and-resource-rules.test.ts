import { expect, test } from 'vitest';
import {
  canGrantBorders,
  canOfferResource,
  incomeScale,
  netIncome,
} from '#rules/diplomacy/dealItems.ts';
import { availableCopies } from '#rules/tiles/resources.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const setup = makeState(['gAgB']);
  const { state } = setup;
  const source = state.map.tiles[0]!;
  Object.assign(source, { owner: 0, resource: 'res.silk', improvement: 'imp.plantation' });
  state.diplomacy.deals[7] = {
    id: 7,
    a: 0,
    b: 1,
    start: 1,
    end: 21,
    origin: 'trade',
    missingTurns: {},
    items: [
      { from: 0, item: { kind: 'resource', resource: 'res.silk' } },
      { from: 1, item: { kind: 'goldPerTurn', amount: 50 } },
    ],
  };
  return { ...setup, source };
}

test('WP-109a-AC1 TILE-450: only a delivering source changes available copies', () => {
  const { state, ctx, source } = fixture();
  const copies = () => [0, 1].map((civ) => availableCopies(state, ctx, civ)['res.silk']);
  expect(copies()).toEqual([0, 1]);
  source.pillaged = true;
  expect(copies()).toEqual([0, 0]);
});

test('WP-109a-AC2 DIP-640: no re-export and both sides need Writing', () => {
  const { state, ctx } = fixture();
  expect(canOfferResource(state, ctx, 1, 'res.silk')).toBe(false);
  expect(canOfferResource(state, ctx, 0, 'res.silk')).toBe(false);
  delete state.diplomacy.deals[7];
  expect(canOfferResource(state, ctx, 0, 'res.silk')).toBe(true);
  const tech = {
    known: ['tech.writing'] as const,
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  state.tech.civs[0] = { ...tech, known: [...tech.known] };
  expect(canGrantBorders(state, 0, 1)).toBe(false);
  state.tech.civs[1] = { ...tech, known: [...tech.known] };
  expect(canGrantBorders(state, 0, 1)).toBe(true);
});

test('WP-109a-AC3 DIP-720: net income excludes deals and the scale is floored', () => {
  const { state, ctx } = fixture();
  expect(netIncome(state, ctx, 0)).toBe(0);
  expect(incomeScale(state, ctx, 0)).toBe(5);
});
