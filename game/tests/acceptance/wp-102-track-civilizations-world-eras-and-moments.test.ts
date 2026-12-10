import { expect, test } from 'vitest';
import { ROUND_STEPS, SYSTEMS } from '#rules/_generated/registry.ts';
import type { EventPayload } from '#rules/engine/types.ts';
import { transact } from '#rules/engine/transaction.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { lifetimeEraScore } from '#rules/eras/selectors.ts';
import { processRound } from '#rules/turn/order.ts';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

const scope = { tiles: [], civs: [0, 1], global: false };

function fixture(turn = 40, goldenScorePct?: number) {
  const test = makeState(['gAg.g.g.gBg.g.g.g.g.gC'], {
    turn,
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      C: { owner: 1, type: 'unit.settler' },
    },
  });
  const { state } = test;
  const ctx =
    goldenScorePct === undefined
      ? test.ctx
      : {
          ...test.ctx,
          rules: {
            ...test.ctx.rules,
            constants: {
              ...test.ctx.rules.constants,
              ERA: { ...test.ctx.rules.constants.ERA, DEDICATION_GOLDEN_SCORE_PCT: goldenScorePct },
            },
          },
        };
  for (const label of ['A', 'B', 'C']) {
    const civ = label === 'C' ? 1 : 0;
    state.meta.activeCiv = civ;
    state.meta.phase = state.civs[civ]!.isHuman ? 'player' : 'ai';
    expect(
      applyCommand(state, { type: 'FoundCity', civ, unit: test.units[label]! }, ctx),
    ).toMatchObject({ ok: true });
  }
  const emit = (...events: EventPayload[]) =>
    transact(
      state,
      ctx,
      SYSTEMS,
      (active) => {
        for (const event of events) active.emit(event, scope);
      },
      { logged: new Set(), depthMax: 8, deliver: true },
    ).filter((event) => event.type === 'MomentEarned');
  return {
    ...test,
    ctx,
    emit,
    city: (label: string) => state.map.tiles[test.tiles[label]!]!.city!,
  };
}

test('WP-102-AC1 WP-102-AC2 WP-102-AC3 WP-102-AC4 WP-102-AC5 ERA-100 ERA-130 ERA-200 ERA-210 ERA-220 ERA-280 ERA-600: moments straddling the transition keep separate world eras', () => {
  const { state, ctx, city, tiles } = fixture();
  state.eras.civs[0] = { ...initialEra(ctx.rules), score: 20 };
  state.eras.countdown = { era: 'era.classical', startsTurn: 41 };
  const events = processRound(
    state,
    ctx,
    SYSTEMS,
    {
      production: (_state, active) =>
        active.emit(
          {
            type: 'WonderCompleted',
            city: city('A'),
            civ: 0,
            tile: tiles.A!,
            wonder: 'won.pyramids',
          },
          scope,
        ),
      eras: ROUND_STEPS.eras,
      victory: (_state, active) =>
        active.emit(
          {
            type: 'NaturalWonderDiscovered',
            civ: 0,
            wonder: 'nw.uluru',
            first: true,
            unit: null,
          },
          scope,
        ),
    },
    {},
  );
  expect(
    events.filter(({ type }) => type === 'MomentEarned' || type === 'WorldEraStarted'),
  ).toMatchObject([
    { type: 'MomentEarned', era: 'era.ancient', turn: 40, score: 4 },
    { type: 'WorldEraStarted', era: 'era.classical' },
    { type: 'MomentEarned', era: 'era.classical', turn: 40, score: 1 },
    { type: 'MomentEarned', era: 'era.classical', turn: 40, score: 2 },
  ]);
  expect(state.history.moments.map(({ era }) => era)).toEqual([
    'era.ancient',
    'era.classical',
    'era.classical',
  ]);
  expect(state.eras.civs[0]).toMatchObject({
    age: 'golden',
    score: 3,
    ages: [{ age: 'normal' }, { age: 'golden', score: 24 }],
  });
  expect(lifetimeEraScore(state, 0)).toBe(7);
});

test('WP-102-AC5 WP-102-AC6 ERA-050 ERA-230 ERA-240 ERA-260 ERA-270: world-first ties, civ-major order and validated one-off grants', () => {
  const { state, emit } = fixture(31);
  const meet = { type: 'CivsMet', a: 1, b: 0 } as const;
  state.diplomacy.pairs['0:1'] = { met: 31 } as (typeof state.diplomacy.pairs)['0:1'];
  expect(emit(meet).map(({ civ, moment }) => [civ, moment])).toEqual([
    [0, 'moment.civ_met'],
    [0, 'moment.all_civs_met'],
    [1, 'moment.civ_met'],
    [1, 'moment.all_civs_met'],
  ]);
  const entered = { type: 'CivEraEntered', era: 'era.classical' } as const;
  expect(emit({ ...entered, civ: 0 }, { ...entered, civ: 1 })).toHaveLength(2);
  const third = { ...state.civs[1]!, id: state.civs.length };
  state.civs.push(third);
  state.meta.turn = 33;
  expect(emit({ ...entered, civ: third.id })).toEqual([]);
  const grant = (amount: number): EventPayload => ({
    type: 'EffectGranted',
    target: { kind: 'civ', civ: 0 },
    effect: { kind: 'grant', scope: 'civ', params: { eraScore: amount }, when: [] },
    source: { kind: 'policy', id: 'pol.liberty_representation', civ: 0, city: null },
  });
  expect(emit(grant(3), grant(-3))).toMatchObject([
    { civ: 0, subject: 'pol.liberty_representation', score: 3 },
  ]);
});

test('WP-102-AC5 ERA-210 ERA-230: high adjacency uses the completion snapshot and the district type limit', () => {
  const { emit, city, tiles } = fixture();
  const completion = {
    type: 'DistrictCompleted',
    city: city('A'),
    district: 'dist.campus',
    tile: tiles.A!,
  } as const;
  expect(emit({ ...completion, adjacency: 39 })).toEqual([]);
  expect(emit({ ...completion, adjacency: 40 }, { ...completion, adjacency: 60 })).toMatchObject([
    { moment: 'moment.district_high_adjacency', subject: 'dist.campus', score: 2 },
  ]);
});

test.each([
  ['normal', 0, true],
  ['golden', 0, false],
  ['golden', 100, true],
] as const)(
  'WP-102-AC6 WP-102-AC7 ERA-230 ERA-250 ERA-290: To Arms! in %s with %i percent scoring still caps tallies',
  (age, pct, scores) => {
    const { state, ctx, city, emit, tiles } = fixture(90, pct);
    state.eras.world = 'era.renaissance';
    state.eras.civs[0] = { ...initialEra(ctx.rules), age, dedications: ['ded.to_arms'] };
    const kill = (unit: number, owner = 1) =>
      ({
        type: 'UnitRemoved',
        unit,
        owner,
        unitType: 'unit.warrior',
        tile: tiles.A!,
        cause: 'killed',
        by: 0,
      }) as const;
    const moments = emit(...[1, 2, 3, 4].map((unit) => kill(unit)), kill(5, 3), {
      type: 'CityTransferred',
      city: city('B'),
      from: 1,
      to: 0,
      how: 'captured',
      originalCapital: false,
    });
    expect(moments.map(({ score }) => score)).toEqual(scores ? [1, 1, 1, 2] : []);
    expect(state.eras.civs[0]!.tally).toMatchObject({ kills: 3, captures: 1 });
    expect(state.eras.civs[0]!.turnCounts.counts['moment.ded_kill']).toBe(scores ? 3 : undefined);
  },
);

test('WP-102-AC1 WP-102-AC7 ERA-230 ERA-280 ERA-290: repeated and changed routes share the destination tally limit', () => {
  const { state, ctx, emit, city } = fixture();
  state.eras.world = 'era.medieval';
  state.eras.civs[0] = { ...initialEra(ctx.rules), dedications: ['ded.reform_the_coinage'] };
  const route = {
    type: 'TradeRouteStarted',
    route: 1,
    owner: 0,
    origin: city('A'),
    destination: city('B'),
  } as const;
  state.trade.routes[1] = {
    id: 1,
    trader: 0,
    owner: 0,
    origin: city('A'),
    destination: city('C'),
    path: [],
    started: 40,
    lockedUntil: 40,
    pathPos: 0,
    dir: 1,
  };
  expect(emit(route, route)).toMatchObject([{ moment: 'moment.ded_trade_route' }]);
  expect(emit({ type: 'TradeRouteChanged', route: 1, destination: city('C') })).toMatchObject([
    { moment: 'moment.trade_route_new_partner' },
    { moment: 'moment.ded_trade_route' },
  ]);
  expect(state.eras.civs[0]!.tally.routes).toBe(2);
  expect(lifetimeEraScore(state, 0)).toBe(3);
});
