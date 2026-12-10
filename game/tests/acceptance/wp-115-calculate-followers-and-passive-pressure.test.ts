import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import type { GameEvent } from '#rules/_generated/registry.ts';
import { applyCommand, pressureBreakdown } from '#rules/api.ts';
import { setPopulation } from '#rules/cities/economy.ts';
import { transact } from '#rules/engine/transaction.ts';
import { recomputeFollowers } from '#rules/religion/followers.ts';
import { makeState } from '#tests/support/makeState.ts';

const buddhism = 'religion.buddhism';
const islam = 'religion.islam';
const transaction = { logged: new Set<GameEvent['type']>(), depthMax: 8, deliver: true };

function fixture() {
  const { state, ctx, units, tiles } = makeState(
    ['gHgA' + 'g.'.repeat(4) + 'gCgT' + 'g.'.repeat(13) + 'gY'],
    {
      units: {
        H: { owner: 0, type: 'unit.settler' },
        C: { owner: 0, type: 'unit.settler' },
        Y: { owner: 0, type: 'unit.settler' },
      },
    },
  );
  for (const label of ['H', 'C', 'Y'])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units[label]! }, ctx).ok).toBe(
      true,
    );
  const [holy, city, partner] = Object.values(state.cities).map(({ id }) => id);
  return { state, ctx, tiles, holy: holy!, city: city!, partner: partner! };
}

test('WP-115-AC1 WP-115-AC3 WP-115-AC4 WP-115-AC5 WP-115-AC6 REL-560 REL-570 REL-580 REL-590 REL-595: round spread matches its breakdown and uses start-of-step majorities', () => {
  const run = () => {
    const { state, ctx, tiles, holy, city, partner } = fixture();
    state.cities[city]!.population = 3;
    state.religion.cities[city]!.pressure.none = 300;
    state.religion.cities[city]!.followers.none = 3;
    state.districts.byTile[tiles.A!] = {
      tile: tiles.A!,
      city: holy,
      type: 'dist.holy_site',
      builtAs: 'dist.holy_site',
      complete: true,
      cost: 540,
      progress: 540,
      hp: 100,
      strikeTurn: null,
      pillaged: false,
      buildings: [],
    };
    state.religion.religions[buddhism] = {
      id: buddhism,
      holyCity: holy,
      founder: 0,
      customName: null,
      beliefs: ['bel.tithe', 'bel.work_ethic', 'bel.wat', 'bel.scripture'],
      enhanced: true,
      founded: 1,
    };
    state.tech.civs[0] = {
      known: ['tech.printing_press'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
    Object.assign(state.religion.cities[holy]!, {
      pressure: { none: 100, [buddhism]: 300 },
      followers: { none: 0, [buddhism]: 1 },
      majority: buddhism,
      immuneUntil: 2,
      inquisitionReadyTurn: 3,
    });
    Object.assign(state.religion.cities[partner]!, {
      pressure: { [islam]: 1000 },
      followers: { [islam]: 1 },
      majority: islam,
    });
    state.trade.routes[99] = {
      id: 99,
      owner: 0,
      trader: 99,
      origin: city,
      destination: partner,
      path: [],
      started: 1,
      lockedUntil: 5,
      pathPos: 0,
      dir: 1,
    };
    const detail = pressureBreakdown(state, ctx, city);
    expect(Object.keys(detail)).toEqual([buddhism, islam]);
    expect(detail).toEqual({
      [buddhism]: {
        unit: 'int',
        total: 48,
        hints: [{ label: 'BD_REL_PCT', params: { source: 'bel.scripture', pct: 50 } }],
        parts: [
          {
            label: 'BD_REL_CITY',
            op: 'add',
            params: { city: holy, religion: buddhism, holySite: 1, holyCity: 1, pct: 50 },
            value: 48,
            pct: null,
            source: null,
          },
        ],
      },
      [islam]: {
        unit: 'int',
        total: 8,
        hints: [],
        parts: [
          {
            label: 'BD_REL_ROUTE',
            op: 'add',
            params: { city: partner, religion: islam, pct: 0 },
            value: 8,
            pct: null,
            source: null,
          },
        ],
      },
    });
    expect(pressureBreakdown(state, ctx, holy)[buddhism]?.parts).toMatchObject([
      { label: 'BD_REL_HOLY_CITY', params: { religion: buddhism }, value: 40 },
    ]);
    expect(pressureBreakdown(state, ctx, partner)[islam]).toEqual({
      unit: 'int',
      total: 0,
      parts: [],
      hints: [],
    });
    expect(pressureBreakdown(state, ctx, -1)).toEqual({});
    state.culture.civs[0] = {
      culture: 0,
      lifetime: 0,
      freePolicies: 0,
      policies: ['pol.piety_theocracy'],
      treesCompleted: [],
    };
    expect(pressureBreakdown(state, ctx, city)[buddhism]).toMatchObject({
      total: 56,
      parts: [{ params: { pct: 75 } }],
      hints: [
        { label: 'BD_REL_PCT', params: { source: 'bel.scripture', pct: 50 } },
        { label: 'BD_REL_PCT', params: { source: 'pol.piety_theocracy', pct: 25 } },
      ],
    });
    expect(pressureBreakdown(state, ctx, city)[islam]?.total).toBe(8);
    state.culture.civs[0].policies = [];
    const step = () =>
      transact(
        state,
        ctx,
        SYSTEMS,
        (active) => ROUND_STEPS.religionSpread(state, active),
        transaction,
      );
    step();
    const target = state.religion.cities[city]!;
    expect(target.pressure).toEqual({ none: 300, [buddhism]: 48, [islam]: 8 });
    expect(state.religion.cities[holy]).toMatchObject({
      immuneUntil: null,
      inquisitionReadyTurn: 3,
    });
    for (let i = 1; i < 6; i++) step();
    expect(target.majority).toBeNull();
    expect(step().filter(({ type }) => type === 'CityConverted')).toMatchObject([
      { city, from: null, to: buddhism, cause: 'pressure', by: null },
    ]);
    expect(state.religion.cities[partner]!.pressure[buddhism]).toBeUndefined();
    step();
    expect(state.religion.cities[partner]!.pressure[buddhism]).toBe(12);
    return state.religion;
  };
  expect(run()).toEqual(run());
});

test('WP-115-AC2 WP-115-AC3 REL-500 REL-520 REL-550: growth uses the previous citizen majority and population loss adds no pressure', () => {
  const { state, ctx, city } = fixture();
  const record = state.religion.cities[city]!;
  record.pressure = { none: 150, [buddhism]: 450 };
  const target = state.cities[city]!;
  target.population = 4;
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => recomputeFollowers(state, active, city, 'pressure'),
    transaction,
  );
  const change = (to: number, cause: 'grant' | 'starvation') =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (active) => setPopulation(state, active, target, to, cause),
      transaction,
    );
  change(6, 'grant');
  expect(record.pressure).toEqual({ none: 150, [buddhism]: 650 });
  expect(record.followers).toEqual({ none: 1, [buddhism]: 5 });

  target.population = 3;
  record.pressure = { none: 50, [buddhism]: 150, [islam]: 100 };
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => recomputeFollowers(state, active, city, 'pressure'),
    transaction,
  );
  expect(change(2, 'starvation').filter(({ type }) => type === 'CityConverted')).toMatchObject([
    { city, from: buddhism, to: null, cause: 'population', by: null },
  ]);
  expect(record.pressure).toEqual({ none: 50, [buddhism]: 150, [islam]: 100 });
  expect(record.followers).toEqual({ none: 0, [buddhism]: 1, [islam]: 1 });
});
