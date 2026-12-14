import { expect, test } from 'vitest';
import { sciencePreparation } from '#ai/civicEconomy.ts';
import { reviewFocus } from '#ai/focus.ts';
import { planCivTurn } from '#ai/plan.ts';
import { initialMemory, planPosture, warAction } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand, hashState } from '#rules/api.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-122-AC1 WP-122-AC2 WP-122-AC6 AI-100 AI-110 AI-115 AI-120: forced Seondeok focus and seeded traits repeat', () => {
  function run() {
    const { state, ctx } = makeState(['g.g.'], {
      activeCiv: 1,
      seed: 'seondeok',
      flags: { aiFocusPreferred: true },
    });
    const commands = planCivTurn(state, 1, ctx);
    const memory = state.ai[1]!;
    expect(memory.focus).toBe('science');
    expect(memory.focusTurn).toBe(1);
    expect(memory.timers.focusReview).toBeUndefined();
    expect(memory.numbers['pers.science']).toBeGreaterThanOrEqual(123);
    expect(memory.numbers['pers.science']).toBeLessThanOrEqual(130);
    return { commands, hash: hashState(state) };
  }
  expect(run()).toEqual(run());
});

test('WP-122-AC2 AI-110: review switches only at the turn-41 margin', () => {
  const { ctx } = makeState(['g.g.']);
  const base = ctx.rules.aiProfiles!.leaders['ldr.seondeok']!;
  const profile = { ...base, focusPref: { domination: 70, science: 140, culture: 120 } };
  const memory = {
    ...initialMemory(1),
    focus: 'culture' as const,
    timers: { focusReview: 41 },
  };
  const input = {
    seed: 'margin',
    civ: 1,
    turn: 41,
    forced: false,
    techs: 4,
    policies: 4,
    power: 100,
    foreignCapitals: 0,
    rivals: [{ techs: 4, policies: 4, power: 100, reachable: true }],
  };
  const tuning = ctx.rules.constants.AIPLANNING!;
  const below = structuredClone(memory);
  reviewFocus(below, profile, tuning, input);
  expect(below).toMatchObject({ focus: 'culture', focusTurn: 1, timers: { focusReview: 61 } });
  const at = structuredClone(memory);
  reviewFocus(at, profile, tuning, { ...input, techs: 5 });
  expect(at).toMatchObject({ focus: 'science', focusTurn: 41 });
});

test('WP-122-AC3 AI-130: Industrialization adds science-preparation utility only to the three best cities', () => {
  const { state, ctx, units } = makeState(['gCg.g.g.g.'], {
    units: { C: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.C! }, ctx).ok).toBe(true);
  const city = state.cities[state.civs[0]!.capital!]!;
  state.tech.civs[0] = {
    known: ['tech.industrialization'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const cities = [4, 3, 2, 1].map((id) => ({ ...city, id }));
  for (const copy of cities) state.cities[copy.id] = copy;
  const center = state.districts.byTile[city.tile]!;
  state.districts.byTile[city.tile + 1] = {
    ...center,
    city: 1,
    tile: city.tile + 1,
    type: 'dist.industrial_zone',
    buildings: [],
  };
  const bonus = sciencePreparation(state, ctx, cities, 'science');
  expect(
    cities.map(({ id }) => [bonus(id, 'dist.industrial_zone'), bonus(id, 'bld.factory')]),
  ).toEqual([
    [0, 0],
    [20, 0],
    [20, 0],
    [0, 20],
  ]);
});

test('WP-122-AC4 WP-122-AC5 AI-440 AI-450 AI-460 AI-470 AI-480: hostile plan, profile grace, and defensive wars', () => {
  const { state, ctx } = makeState(['g.g.'], { turn: 60, activeCiv: 1 });
  addPair(state, '0:1').met = 1;
  settleContact(state, ctx);
  const view = aiView(state, 1, ctx).strategy();
  const rival = {
    ...view.rivals[0]!,
    reachable: true,
    nearby: 9,
    power: 100,
    band: 'unfriendly' as const,
  };
  const quiet = { active: false, quiet: true };
  const scenario = { ...view, power: 250, defense: quiet, rivals: [rival] };
  const memory = initialMemory(1);
  memory.numbers['pers.aggression'] = 130;
  planPosture(scenario, memory);
  expect(memory).toMatchObject({ motivation: { 0: 10 }, posture: 'peace' });
  const hostile = { ...rival, band: 'hostile' as const, warned: 12 };
  planPosture({ ...scenario, rivals: [hostile] }, memory);
  expect(memory).toMatchObject({
    motivation: { 0: 15 },
    posture: 'buildup',
    plannedWar: { target: 0, declareTurn: 69, reason: 'AI_REASON_HOSTILITY' },
  });
  memory.plannedWar!.declareTurn = 16;
  memory.operation = {
    kind: 'siege',
    target: 0,
    targetCity: null,
    stage: 'march',
    units: [],
    rally: 0,
    started: 12,
    startPower: 250,
    lastProgressTurn: 16,
  };
  const atBoundary = { ...scenario, turn: 16, rivals: [hostile] };
  expect(warAction(atBoundary, memory, memory)).toBeUndefined();
  const king = ctx.rules.aiProfiles!.difficulties['diff.king']!;
  expect(warAction({ ...atBoundary, difficulty: king }, memory, memory)).toEqual({
    type: 'DeclareWar',
    civ: 1,
    target: 0,
  });
  const war = {
    since: 60,
    aggressor: 0,
    casusBelli: 'casus.surprise' as const,
    points: {},
    cities: {},
    lastCityChangeTurn: 60,
    lastCombatTurn: null,
    lastKillTurn: null,
    jointPartners: {},
    separatePeaceAfter: null,
  };
  planPosture(
    { ...scenario, defense: { active: true, quiet: false }, rivals: [{ ...hostile, war }] },
    memory,
  );
  expect(memory.defensiveWars).toEqual([0]);
  expect(memory).toMatchObject({ posture: 'defend', postureBeforeDefend: 'buildup' });
  for (const turn of [61, 62]) {
    planPosture({ ...scenario, turn }, memory);
    expect(memory.posture).toBe('defend');
  }
  planPosture({ ...scenario, turn: 63 }, memory);
  expect(memory.posture).toBe('buildup');
  expect(memory.defensiveWars).toEqual([]);
});

test('WP-122-AC4 AI-440 AI-460: a reachable Free City needs a target but no declaration', () => {
  const { state, ctx } = makeState(['g.g.'], { activeCiv: 1, turn: 60 });
  const view = aiView(state, 1, ctx).strategy();
  const memory = initialMemory(1);
  const freeCity = { id: 3, owner: 4, reachable: true, motivation: 35 };
  planPosture({ ...view, freeCity }, memory);
  expect(memory).toMatchObject({
    motivation: { 4: 35 },
    posture: 'buildup',
    warTarget: 4,
    plannedWar: null,
  });
  expect(warAction({ ...view, freeCity }, memory, memory)).toBeUndefined();
});
