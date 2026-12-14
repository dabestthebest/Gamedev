import { expect, test } from 'vitest';
import { planTreaties, updateDenial } from '#ai/diplomacyStrategy.ts';
import { planLandOperation } from '#ai/operations.ts';
import { planCivTurn } from '#ai/plan.ts';
import { initialMemory, planPosture } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { transferCity } from '#rules/engine/cities.ts';
import { refreshCiv, refreshSeenTile, revealTiles } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function fixture(human = true, third = false) {
  const f = makeState(
    ['gAgHgIgQg.gBgTg.g.gCgDgE', ' gKgLgMgNg.g.g.g.g.g.gFgG', 'gJg.g.g.g.g.g.g.g.g.g.g.'],
    {
      turn: 80,
      gold: { 0: 300, 1: 300 },
      civs: [
        { civType: 'civ.rome' },
        { civType: 'civ.korea', human },
        ...(third ? [{ civType: 'civ.greece' as const }] : []),
      ],
      units: {
        A: { owner: 0, type: 'unit.settler' },
        B: { owner: 1, type: 'unit.settler' },
        ...(third ? { C: { owner: 2, type: 'unit.settler' as const } } : {}),
        ...Object.fromEntries(
          third
            ? [...'DEFG'].map((label) => [label, { owner: 2, type: 'unit.warrior' as const }])
            : [],
        ),
        H: { owner: 0, type: 'unit.warrior' },
        I: { owner: 0, type: 'unit.warrior' },
        J: { owner: 0, type: 'unit.warrior' },
        K: { owner: 0, type: 'unit.archer' },
        L: { owner: 0, type: 'unit.archer' },
        M: { owner: 0, type: 'unit.catapult', hp: 1 },
        N: { owner: 0, type: 'unit.catapult', hp: 1 },
        Q: { owner: 0, type: 'unit.heavy_chariot', hp: 1 },
        ...(third ? { T: { owner: 1, type: 'unit.tank' as const } } : {}),
      },
    },
  );
  const { state, ctx, units } = f;
  for (const [civ, unit] of [units.A!, units.B!, ...(third ? [units.C!] : [])].entries()) {
    state.meta.activeCiv = civ;
    expect(applyCommand(state, { type: 'FoundCity', civ, unit }, ctx).ok).toBe(true);
  }
  state.meta.activeCiv = 0;
  for (const pair of Object.values(state.diplomacy.pairs)) pair.met = 68;
  const memory = initialMemory(80);
  const attitude = (civ: number, target: number, value: number) => {
    state.diplomacy.views[`${civ}>${target}`]!.modifiers = [
      {
        key: value < 0 ? 'attitude.denounced_us' : 'attitude.kept_promise',
        value: value * 10,
        since: 68,
        expires: null,
        decayPerTurn: 0,
      },
    ];
  };
  const view = () => aiView(state, 0, ctx);
  const run = (declare?: Command) => {
    const commands: Command[] = [];
    const current = view();
    planTreaties(
      current,
      current.strategy(),
      memory,
      (command) => {
        if (!applyCommand(state, command, ctx).ok) return false;
        commands.push(command);
        return true;
      },
      declare,
      2,
    );
    expectInvariants(state, ctx);
    return commands;
  };
  return { ...f, attitude, memory, view, run, pair: state.diplomacy.pairs['0:1']! };
}

test('WP-124j-AC1 AI-810 scenario 21: attitude drop may trigger a denunciation', () => {
  const f = fixture();
  f.attitude(0, 1, -20);
  const relation = f.state.diplomacy.views['0>1']!;
  expect(f.run()).toEqual([]);
  relation.attitudeHistory = [40];
  expect(f.run()).toEqual([{ type: 'Denounce', civ: 0, target: 1 }]);
  expect(f.run()).toEqual([]);
});

test('WP-124j-AC1 AI-460 AI-810 scenario 21: denounce the planned war target before other rivals', () => {
  const f = fixture(false, true);
  f.attitude(0, 1, -50);
  f.memory.plannedWar = { target: 2, reason: 'AI_REASON_HOSTILITY', declareTurn: 90 };
  f.state.ai[0] = f.memory;
  expect(
    f
      .view()
      .strategy()
      .rivals.find(({ id }) => id === 2)?.band,
  ).toBe('neutral');
  expect(f.run()).toContainEqual({ type: 'Denounce', civ: 0, target: 2 });
  expect(f.state.diplomacy.views['0>1']!.denounced).toBeNull();
});

test('WP-124j-AC1 WP-124j-AC4 AI-810 AI-840 scenarios 21 and 28: denounce the Hostile war target before an unrelated rival', () => {
  const f = fixture(false, true);
  f.attitude(0, 1, -50);
  f.attitude(0, 2, -50);
  f.memory.plannedWar = { target: 2, reason: 'AI_REASON_HOSTILITY', declareTurn: 90 };
  f.state.ai[0] = f.memory;
  expect(
    f
      .view()
      .strategy()
      .rivals.find(({ id }) => id === 2)?.band,
  ).toBe('hostile');
  expect(f.run()).toContainEqual({ type: 'Denounce', civ: 0, target: 2 });
  expect(f.state.diplomacy.views['0>1']!.denounced).toBeNull();
});

test('WP-124j-AC1 AI-460 AI-810 scenario 21: an expired denunciation does not reserve the slot for a blocked target', () => {
  const f = fixture(false, true);
  f.attitude(0, 1, -50);
  f.memory.plannedWar = { target: 2, reason: 'AI_REASON_HOSTILITY', declareTurn: 90 };
  f.state.ai[0] = f.memory;
  f.state.diplomacy.views['0>2']!.denounced =
    f.state.meta.turn - f.ctx.rules.constants.DIP!.DENOUNCE_TURNS!;
  f.state.diplomacy.pairs['0:2']!.friendship = { since: 79, until: null, noticeBy: null };
  expect(f.run()).toContainEqual({ type: 'Denounce', civ: 0, target: 1 });
});

test('WP-124j-AC2 AI-830 scenario 14: stale war earns white peace and a cooldown', () => {
  const f = fixture();
  Object.assign(f.pair, {
    status: 'war',
    war: {
      since: 68,
      aggressor: 0,
      casusBelli: 'casus.formal',
      points: { 0: 2 },
      cities: {},
      lastCityChangeTurn: 68,
      lastCombatTurn: null,
      lastKillTurn: null,
      jointPartners: {},
      separatePeaceAfter: null,
    },
  });
  expect(f.run()).toEqual([
    {
      type: 'Propose',
      civ: 0,
      to: 1,
      terms: { kind: 'peace', give: [], take: [] },
    },
  ]);
  expect(f.memory.timers['peace.1']).toBe(85);
  expect(f.run()).toEqual([]);
});

test('WP-124j-AC3 AI-840 DIP-980 scenario 26: treaty notices respect keep thresholds', () => {
  const f = fixture(true, true);
  f.pair.friendship = { since: 20, until: null, noticeBy: null };
  f.pair.defensivePact = { since: 25, until: null, noticeBy: null };
  f.attitude(0, 1, -40);
  expect(f.run()).toEqual([
    { type: 'CancelTreaty', civ: 0, target: 1, kind: 'friendship' },
    { type: 'CancelTreaty', civ: 0, target: 1, kind: 'defensivePact' },
  ]);
  expect(f.run()).toEqual([]);
});

test('WP-124j-AC5 WP-124j-AC6 AI-850 scenarios 15 and 29: denial claims are capped and expire', () => {
  const f = fixture(false, true);
  const { state, memory } = f;
  f.attitude(0, 1, -40);
  state.meta.setup.victories.science = true;
  state.victory.warnings.push('1:science:components');
  state.ai[2] = initialMemory(80);
  state.ai[2]!.numbers.denialTarget = 1;
  const refresh = () => {
    const view = f.view();
    updateDenial(view.strategy(), view, memory);
  };
  refresh();
  expect(memory.numbers.denialTarget).toBeUndefined();
  delete state.ai[2]!.numbers.denialTarget;
  refresh();
  expect(memory.numbers.denialTarget).toBe(1);
  state.victory.warnings = [];
  refresh();
  expect(memory.numbers.denialTarget).toBeUndefined();
  expectInvariants(state, f.ctx);
});

test('WP-124j-AC5 AI-850: visible captured capitals are denial targets before a warning', () => {
  const f = fixture(false, true);
  const { state, ctx, memory } = f;
  state.meta.setup.players.push({ civType: 'civ.egypt', human: false });
  f.attitude(0, 1, -40);
  const city = state.civs[2]!.capital!;
  state.units[f.units.H!]!.tile = f.tiles.C! - 1;
  transact(
    state,
    ctx,
    SYSTEMS,
    (tx) => {
      transferCity(state, tx, state.cities[city]!, 1, 'captured');
      refreshCiv(state, tx, 0, f.units.H!);
    },
    { logged: new Set(), depthMax: 16, deliver: true },
  );
  expect(state.victory.warnings).toEqual([]);
  const v = f.view();
  updateDenial(v.strategy(), v, memory);
  expect(memory.numbers.denialTarget).toBe(1);
  expect(memory.numbers.denialCity).toBe(city);
});

test('WP-124j-AC4 WP-123-AC3 AI-840 AI-540 scenario 28: joint war launches a gathered army and recruits ally support', () => {
  const f = fixture(false, true);
  const { state, ctx, tiles } = f;
  f.attitude(0, 1, -40);
  state.ai[0] = initialMemory(80);
  state.ai[2] = initialMemory(80);
  state.ai[0]!.motivation[1] = 100;
  Object.assign(state.ai[0]!, {
    posture: 'buildup',
    postureSince: 72,
    warTarget: 1,
    plannedWar: { target: 1, reason: 'AI_REASON_HOSTILITY', declareTurn: 80 },
  });
  state.ai[0]!.numbers['pers.aggression'] = 250;
  state.ai[2]!.motivation[1] = 5;
  state.diplomacy.views['0>1']!.massingWarned = 72;
  state.diplomacy.views['0>1']!.denounced = 74;
  state.diplomacy.views['2>0']!.modifiers = [
    {
      key: 'attitude.denounced_us',
      value: 300,
      since: 80,
      expires: null,
      decayPerTurn: 0,
    },
  ];
  for (const civ of [0, 2])
    state.tech.civs[civ] = {
      known: ['tech.currency', 'tech.archery'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      futureTechs: 0,
      lifetime: 0,
      lastScience: 0,
    };
  const tile = tiles.B! + 1;
  Object.assign(state.map.tiles[tile]!, { owner: 2, city: null });
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      for (const civ of [0, 2])
        revealTiles(
          state,
          active,
          civ,
          state.map.tiles.map((_, i) => i),
        );
      refreshSeenTile(state, active, 0, tile);
    },
    { logged: new Set(), depthMax: 16, deliver: true },
  );
  const capital = state.cities[state.civs[1]!.capital!]!;
  state.units[f.units.T!]!.tile = capital.tile;
  for (const label of ['H', 'I', 'J', 'K', 'L']) state.units[f.units[label]!]!.hp = 10;
  state.ai[0]!.operation = {
    kind: 'siege',
    target: 1,
    targetCity: capital.id,
    stage: 'gather',
    units: [],
    rally: tiles.H!,
    started: 72,
    startPower: 0,
    lastProgressTurn: 72,
  };
  state.ai[0]!.numbers['operation.tile'] = capital.tile;
  capital.wallHp = 75;
  state.districts.byTile[capital.tile]!.buildings.push({
    id: 'bld.ancient_walls',
    builtAs: 'bld.ancient_walls',
    pillaged: false,
    turn: 79,
  });
  const preview = structuredClone(state.ai[0]!);
  let gathered = false;
  const initial = f.view();
  expect(initial.treatyPlanning().borders(2, 1)).toBe(true);
  planLandOperation(state, ctx, 0, preview, initial.management.era(), initial, () => {
    gathered = true;
  });
  expect(gathered).toBe(true);
  expect(preview.operation?.stage).toBe('gather');
  state.diplomacy.views['1>2']!.promises.push({
    kind: 'promise.no_war',
    made: 75,
    until: 100,
    state: 'active',
  });
  const jointWar: Extract<Command, { type: 'Propose' }> = {
    type: 'Propose',
    civ: 0,
    to: 2,
    terms: { kind: 'jointWar', target: 1, give: [] },
  };
  expect(f.view().treatyPlanning().accepts(jointWar)).toBe(false);
  expect(state.diplomacy.views['1>2']!.promises.pop()?.state).toBe('active');
  expect(planCivTurn(state, 0, ctx)).toContainEqual({
    type: 'Propose',
    civ: 0,
    to: 2,
    terms: { kind: 'jointWar', target: 1, give: [] },
  });
  expect(f.pair.status).toBe('war');
  expect(state.diplomacy.pairs['1:2']!.status).toBe('war');
  expectInvariants(state, ctx);
  state.meta.turn = 81;
  state.meta.activeCiv = 0;
  const proposer = state.ai[0]!;
  planPosture(f.view().strategy(), proposer);
  planLandOperation(state, ctx, 0, proposer, initial.management.era(), f.view());
  expect(proposer.posture).toBe('attack');
  expect(proposer.operation?.stage).toBe('march');
  const ally = state.ai[2]!;
  state.meta.activeCiv = 2;
  const allyView = aiView(state, 2, ctx);
  planLandOperation(state, ctx, 2, ally, allyView.management.era(), allyView);
  expect(ally.operation).toMatchObject({ kind: 'supportAlly', target: 1 });
  expect(ally.operation!.units.length).toBeGreaterThanOrEqual(2);
  expectInvariants(state, ctx);
});
