import { expect, test } from 'vitest';
import { planTreaties, updateDenial } from '#ai/diplomacyStrategy.ts';
import { initialMemory } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { transact } from '#rules/engine/transaction.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function fixture(human = true, third = false) {
  const f = makeState(['gAg.g.g.gBg.g.g.gCgDgE', ' g.g.g.g.g.g.g.g.g.gFgG'], {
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
    },
  });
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

test('WP-124j-AC4 WP-123-AC3 AI-840 AI-540 scenario 28: the willing neighbour joins the war at once', () => {
  const f = fixture(false, true);
  const { state, ctx, tiles } = f;
  f.attitude(0, 1, -40);
  state.ai[0] = initialMemory(80);
  state.ai[2] = initialMemory(80);
  state.ai[0]!.motivation[1] = 100;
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
      known: ['tech.currency'],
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
    (active) =>
      revealTiles(
        state,
        active,
        0,
        state.map.tiles.map((_, i) => i),
      ),
    { logged: new Set(), depthMax: 16, deliver: true },
  );
  expect(f.run({ type: 'DeclareWar', civ: 0, target: 1 })).toContainEqual({
    type: 'Propose',
    civ: 0,
    to: 2,
    terms: { kind: 'jointWar', target: 1, give: [] },
  });
  expect(f.pair.status).toBe('war');
  expect(state.diplomacy.pairs['1:2']!.status).toBe('war');
  expectInvariants(state, ctx);
});
