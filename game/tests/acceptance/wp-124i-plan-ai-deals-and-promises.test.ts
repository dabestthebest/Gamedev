import { expect, test } from 'vitest';
import { planDeals } from '#ai/diplomacyDeals.ts';
import { planCivTurn } from '#ai/plan.ts';
import { initialMemory } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { transact } from '#rules/engine/transaction.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

function fixture(human = true, hp = 10) {
  const f = makeState(['gAgXgYgZgBgWg.g.'], {
    turn: 80,
    gold: { 0: 100, 1: 300 },
    civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea', human }],
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 1, type: 'unit.settler' },
      X: { owner: 0, type: 'unit.warrior' },
      Y: { owner: 0, type: 'unit.warrior' },
      Z: { owner: 0, type: 'unit.warrior', hp },
      W: { owner: 1, type: 'unit.warrior' },
    },
  });
  const { state, ctx, units } = f;
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.B! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 0;
  state.diplomacy.pairs['0:1']!.met = 80;
  const relation = state.diplomacy.views['0>1']!;
  const memory = initialMemory(80);
  const run = () => {
    const commands: Extract<Command, { type: 'Propose' }>[] = [];
    planDeals(
      0,
      () => aiView(state, 0, ctx, memory),
      memory,
      (command) => {
        if (!applyCommand(state, command, ctx).ok) return false;
        commands.push(command);
        return true;
      },
    );
    expectInvariants(state, ctx);
    return commands;
  };
  return { ...f, run, relation, memory };
}

test('WP-124i-AC1 WP-124i-AC4 WP-124i-AC6 AI-800 AI-820 scenario 27: human demands use the lower proposal threshold', () => {
  const f = fixture();
  f.relation.modifiers.push({
    key: 'attitude.denounced_us',
    value: -400,
    since: 80,
    expires: null,
    decayPerTurn: 0,
  });
  expect(f.run().filter((command) => command.terms.kind === 'demand')).toEqual([
    {
      type: 'Propose',
      civ: 0,
      to: 1,
      terms: { kind: 'demand', take: [{ kind: 'gold', amount: 750 }] },
    },
  ]);
  expect(f.run().some((command) => command.terms.kind === 'demand')).toBe(false);
  const ai = fixture(false);
  ai.relation.modifiers = [...f.relation.modifiers];
  expect(ai.run().some((command) => command.terms.kind === 'demand')).toBe(false);
  const weak = fixture(true, 10);
  delete weak.state.units[weak.units.Y!];
  weak.relation.modifiers = [...f.relation.modifiers];
  expect(weak.run().some((command) => command.terms.kind === 'demand')).toBe(false);
});

test('WP-124i-AC2 AI-820 scenario 47: one source is not a spare luxury', () => {
  const f = fixture();
  const { state, tiles } = f;
  for (const [tile, resource, owner] of [
    [tiles.A!, 'res.silk', 0],
    [tiles.B!, 'res.wine', 1],
  ] as const)
    Object.assign(state.map.tiles[tile]!, { resource, owner });
  expect(f.run().some(({ terms }) => terms.kind === 'deal' && terms.take.length)).toBe(false);
});

test('WP-124i-AC2 AI-820 scenario 47: delivered imports and exports affect the luxury swap', () => {
  const attempts = [];
  for (const exchange of ['none', 'import', 'export'] as const) {
    const f = fixture();
    const { state, tiles } = f;
    Object.assign(state.map.tiles[tiles.A!]!, { resource: 'res.silk' });
    Object.assign(state.map.tiles[tiles.X!]!, {
      resource: 'res.silk',
      improvement: 'imp.plantation',
    });
    Object.assign(state.map.tiles[tiles.B!]!, { resource: 'res.wine' });
    Object.assign(state.map.tiles[tiles.W!]!, {
      resource: 'res.wine',
      improvement: 'imp.plantation',
    });
    if (exchange !== 'none') {
      const id = state.meta.nextId++;
      state.diplomacy.deals[id] = {
        id,
        a: 0,
        b: 1,
        start: 75,
        end: 105,
        origin: 'trade',
        missingTurns: {},
        items: [
          {
            from: exchange === 'import' ? 1 : 0,
            item: {
              kind: 'resource',
              resource: exchange === 'import' ? 'res.wine' : 'res.silk',
            },
          },
        ],
      };
    }
    const proposed: Command[] = [];
    const view = () => {
      const current = aiView(state, 0, f.ctx, f.memory);
      const diplomacy = current.diplomacy();
      return {
        ...current,
        diplomacy: () => ({ ...diplomacy, accepts: () => true, missing: () => true }),
      };
    };
    planDeals(0, view, f.memory, (command) => {
      proposed.push(command);
      return false;
    });
    attempts.push(
      proposed.some(
        (command) =>
          command.type === 'Propose' &&
          command.terms.kind === 'deal' &&
          command.terms.give.some(({ kind }) => kind === 'resource') &&
          command.terms.take.some(({ kind }) => kind === 'resource'),
      ),
    );
  }
  expect(attempts).toEqual([true, false, false]);
});

test('WP-124i-AC3 AI-800 AI-820: a gift uses the scaled amount and sets its own timer', () => {
  const f = fixture();
  f.relation.modifiers.push({
    key: 'attitude.kept_promise',
    value: 150,
    since: 80,
    expires: null,
    decayPerTurn: 0,
  });
  const gifts = f.run().filter(({ terms }) => terms.kind === 'deal' && !terms.take.length);
  expect(gifts).toEqual([
    {
      type: 'Propose',
      civ: 0,
      to: 1,
      terms: { kind: 'deal', give: [{ kind: 'gold', amount: 120 }], take: [] },
    },
  ]);
  expect(f.memory.timers['gift.1']).toBe(110);
});

test('WP-124i-AC5 WP-124i-AC6 AI-825 scenario 48: request a triggered promise on its own cooldown', () => {
  const f = fixture();
  f.state.cities[f.state.civs[1]!.capital!]!.foundedTurn = 77;
  f.relation.cooldowns.proposal = 100;
  expect(f.run()).toContainEqual({
    type: 'Propose',
    civ: 0,
    to: 1,
    terms: { kind: 'promise', promise: 'promise.no_settling' },
  });
  expect(f.relation.cooldowns['promise:promise.no_settling']).toBeGreaterThan(80);
  expect(f.run()).toEqual([]);
});

test('WP-124i-AC5 AI-210 AI-825: a settler does not head toward a promised exclusion zone', () => {
  for (const promised of [false, true]) {
    const { state, ctx, units, tiles } = makeState(
      ['gAg.g.gSg.g.g.g.g.gBg.g.', ' g.g.g.g.g.g.g.g.g.g.g.g.', 'g.g.g.g.g.g.g.g.g.g.g.g.'],
      {
        turn: 80,
        civs: [{ civType: 'civ.rome' }, { civType: 'civ.korea', human: true }],
        units: {
          A: { owner: 0, type: 'unit.settler' },
          S: { owner: 0, type: 'unit.settler' },
          B: { owner: 1, type: 'unit.settler' },
        },
      },
    );
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
    state.meta.activeCiv = 1;
    expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.B! }, ctx).ok).toBe(true);
    state.meta.activeCiv = 0;
    state.diplomacy.pairs['0:1']!.met = 80;
    if (promised)
      state.diplomacy.views['1>0']!.promises.push({
        kind: 'promise.no_settling',
        made: 75,
        until: 100,
        state: 'active',
      });
    transact(
      state,
      ctx,
      SYSTEMS,
      (tx) =>
        revealTiles(
          state,
          tx,
          0,
          state.map.tiles.map((_, i) => i),
        ),
      { logged: new Set(), depthMax: 16, deliver: true },
    );
    const commands = planCivTurn(state, 0, ctx);
    const target = state.ai[0]!.numbers[`settleTarget.${units.S}`];
    const v = aiView(state, 0, ctx);
    if (!promised)
      expect(commands.some((cmd) => cmd.type === 'MoveUnit' && cmd.unit === units.S)).toBe(true);
    expect(target === undefined || v.automation.distance(target, tiles.B!) > 5).toBe(promised);
    expectInvariants(state, ctx);
  }
});
