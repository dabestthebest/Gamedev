import { expect, test } from 'vitest';
import { initialMemory } from '#ai/posture.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand, rebuildVisibility } from '#rules/api.ts';
import type { GameEvent } from '#rules/api.ts';
import { placeEnvoys } from '#rules/citystates/envoys.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';
import { playRounds } from '#tools/lib/drive.ts';
import { cityStateWatch } from '#tools/sim/city-state-watch.ts';
import type { Record as GameRecord } from '#tools/sim/collectors.ts';
import { pct, row } from '#tools/sim/measure.ts';
import cs, { clearCampMetric } from '#tools/sim/metrics/cs.ts';
import gp from '#tools/sim/metrics/gp.ts';
import pol from '#tools/sim/metrics/pol.ts';
import { militaristicQuestRate } from '#tools/sim/summary.ts';
import { economicWatch } from '#tools/sim/watch-economy.ts';
import { loadRuleset } from '#tools/validate-data.ts';

const rules = loadRuleset();

test('WP-178-AC1 TEST-490 POL-540 scenario 11: count only Honor kill grants in lifetime culture for a domination AI', () => {
  const game = {
    majors: [
      { civ: 0, metrics: {}, focus: [{ focus: 'domination', focusTurn: 1 }] },
      { civ: 1, metrics: {}, focus: [{ focus: 'science', focusTurn: 1 }] },
    ],
    lifetimeCulture: { 0: 500, 1: 500 },
  } as unknown as GameRecord;
  const kill = {
    type: 'EffectGranted',
    seq: 1,
    turn: 14,
    seenBy: [],
    target: { kind: 'civ', civ: 0 },
    effect: { kind: 'culture', scope: 'civ', params: { amount: 175 }, when: [] },
    source: { kind: 'policy', id: 'pol.honor_opener', civ: 0, city: null },
  } satisfies GameEvent;
  const other = { ...kill, seq: 2, source: { ...kill.source, id: 'pol.test_other' } };
  const rows = pol
    .collect(game, [kill, other], [], rules)
    .filter(({ metric }) => metric.includes('Honor kill culture'));
  expect(rows).toEqual([row('Seat 0: Honor kill culture share (%)', 35, undefined, 25)]);
});

test('WP-178-AC2 TEST-490 GP-920 scenario 14: T150 Great Work income counts only active works for culture seats', () => {
  const { state, ctx, tiles, units } = makeState(['gSgTg.g.g.g.gY'], {
    turn: 150,
    units: { S: { owner: 0, type: 'unit.settler' }, Y: { owner: 1, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.ai[0] = { ...initialMemory(150), focus: 'culture' };
  const city = state.civs[0]!.capital!;
  const tile = tiles.T!;
  const building = {
    id: 'bld.amphitheater',
    builtAs: 'bld.amphitheater',
    pillaged: false,
    turn: 1,
  } as const;
  const district = {
    tile,
    city,
    type: 'dist.theater_square',
    builtAs: 'dist.theater_square',
    complete: true,
    cost: 750,
    progress: 750,
    hp: 100,
    strikeTurn: null,
    pillaged: false,
    buildings: [{ ...building }],
  } satisfies (typeof state.districts.byTile)[number];
  state.districts.byTile[tile] = district;
  const id = state.meta.nextId++;
  state.culture.greatWorks[id] = {
    id,
    person: 'person.valmiki',
    owner: 0,
    city,
    tile,
    created: 149,
    building: building.id,
  };
  const sample = () => {
    const watch = economicWatch();
    watch.round(state, ctx);
    return watch.greatWorkCulture;
  };
  const greatWorkCulture = sample();
  expect(greatWorkCulture).toEqual([{ civ: 0, amount: 30, total: expect.any(Number) }]);
  expect(
    gp.collect({ majors: [], greatWorkCulture } as unknown as GameRecord, [], [], rules),
  ).toContainEqual(
    row(
      'T150 seat 0: Great Work culture income share (%)',
      pct(30, greatWorkCulture[0]!.total),
      10,
      20,
    ),
  );
  state.districts.byTile[tile]!.buildings[0]!.pillaged = true;
  expect(sample()[0]?.amount).toBe(0);
  state.meta.turn = 151;
  expect(sample()).toEqual([]);
});

test('WP-178-AC3 TEST-490 CS-330 CS-340: observe current envoy totals and focus at placement, not cumulative placements', () => {
  const { state, ctx } = makeState(['g.g.'], { turn: 60 });
  const watch = cityStateWatch(ctx);
  state.ai[0] = { ...initialMemory(60), focus: 'science' };
  const record = (type: 'cs.kabul' | 'cs.geneva') => ({
    type,
    city: null,
    envoys: {},
    suzerain: null,
    quests: {},
    firstMet: null,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: null,
    levyReadyTurn: 0,
  });
  state.cityStates.states[4] = record('cs.kabul');
  state.cityStates.states[5] = record('cs.geneva');
  const place = (cityState: number, count: number) =>
    transact(state, ctx, SYSTEMS, (active) => placeEnvoys(state, active, 0, cityState, count), {
      logged: new Set<GameEvent['type']>(),
      depthMax: 8,
      deliver: true,
    });
  place(4, 6);
  place(5, 4);
  state.cityStates.states[5]!.envoys[0] = 0;
  place(5, 3);
  expect(watch.result(state)).toEqual({ firstMatchingSix: null, militaristic: true });
  state.meta.turn = 66;
  place(5, 4);
  state.meta.turn = 91;
  place(5, 1);
  const game = { setup: { cityStateCount: 2 }, majors: [], cityStateWatches: watch.result(state) };
  expect(cs.collect(game as unknown as GameRecord, [], [], rules)).toContainEqual(
    row('First six envoys in a matching city-state (turn)', 66, 65, 90),
  );
});

test.each([
  ['cs.geneva', 66],
  ['cs.kabul', null],
] as const)(
  'WP-178-AC3 TEST-490 CS-330 AI-870: sixth envoy in %s uses the focus chosen for this AI turn',
  async (cityStateType, expected) => {
    const { state, ctx, units, tiles } = makeState(['gAg.g.g.gCg.g.g.gBg.'], {
      turn: 66,
      civs: [
        { civType: 'civ.korea' },
        { civType: 'civ.rome' },
        { kind: 'cityState', cityStateType },
      ],
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 1, type: 'unit.settler' },
      },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
    state.meta.activeCiv = 1;
    expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.B! }, ctx).ok).toBe(true);
    state.meta.activeCiv = 0;
    transact(state, ctx, SYSTEMS, (active) => createCityStateCity(state, active, 2, tiles.C!, []), {
      logged: new Set(),
      depthMax: 16,
      deliver: true,
    });
    state.cityStates.states[2] = {
      type: cityStateType,
      city: state.civs[2]!.capital,
      envoys: { 0: 5 },
      suzerain: 0,
      quests: {},
      firstMet: 0,
      questEmptied: {},
      directWars: [],
      envoysAtConquest: {},
      levy: null,
      levyReadyTurn: 0,
    };
    state.diplomacy.pairs['0:2']!.met = 66;
    state.cityStates.influence[0] = { points: 0, unspent: 1 };
    state.ai[0] = { ...initialMemory(1), focus: 'domination' };
    rebuildVisibility(state, ctx);
    const watch = cityStateWatch(ctx);
    const focuses: (string | null | undefined)[] = [];
    await playRounds(state, ctx, {
      rounds: 1,
      onPlan: (civ, _milliseconds, commands, turn) => watch.plan(civ, turn, commands),
      onCommand: (command, current) => {
        if (command.civ === 0 && command.type === 'SendEnvoy') focuses.push(current.ai[0]?.focus);
      },
    });
    expect(focuses).toEqual(['domination']);
    expect(state.ai[0]?.focus).toBe('science');
    expect(watch.result(state).firstMatchingSix).toBe(expected);
  },
);

test('WP-178-AC4 TEST-490 CS-620 scenario 7: the Clear Camp rate counts eligible games, not quests', () => {
  const issued = {
    type: 'QuestIssued',
    seq: 0,
    turn: 16,
    seenBy: [],
    civ: 0,
    cityState: 4,
    quest: { kind: 'quest.clear_camp', target: '1', issued: 16 },
  } satisfies GameEvent;
  const game = (
    militaristic: boolean,
    events: readonly GameEvent[],
    outcome: 'timeout' | 'error' = 'timeout',
  ) => ({
    outcome,
    collectors: [
      {
        id: 'cs',
        doc: cs.doc,
        rows: cs.collect(
          {
            setup: { cityStateCount: 2 },
            majors: [],
            cityStateWatches: { militaristic, firstMatchingSix: null },
          } as unknown as GameRecord,
          events,
          [],
          rules,
        ),
      },
    ],
  });
  expect(game(false, [issued]).collectors[0]?.rows).toContainEqual(row(clearCampMetric, null));
  expect(
    militaristicQuestRate(
      [
        game(true, [issued, { ...issued, seq: 1 }]),
        game(true, []),
        game(true, []),
        game(true, []),
        game(false, [issued]),
        game(true, [issued], 'error'),
      ],
      rules,
    ),
  ).toEqual({
    ...row('Clear Camp issued among games with a militaristic city-state (%)', 25, 30),
    games: 4,
  });
});
