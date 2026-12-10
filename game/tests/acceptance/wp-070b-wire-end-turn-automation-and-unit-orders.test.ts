import { expect, test } from 'vitest';
import { createController } from '#host/controller.ts';
import { applyCommand, hashState, legalCommands } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { testRuleset, withRules } from '#tests/support/ruleset.ts';
import { replay } from '#tools/replay.ts';

test('WP-070b-AC1 WP-070b-AC2 UNIT-110: disband releases the tile, with no refund and no movement required', () => {
  const { state, ctx, units, tiles } = makeState(['gWgX'], {
    units: {
      W: { owner: 0, type: 'unit.warrior', moves: 0 },
      X: { owner: 0, type: 'unit.warrior' },
    },
  });
  const command = { type: 'DisbandUnit', civ: 0, unit: units.W! } as const;
  expect(legalCommands(state, 0, ctx)).toContainEqual(command);
  const gold = state.civs[0]!.gold;
  const result = applyCommand(state, command, ctx);
  expect(result.ok && result.events).toContainEqual(
    expect.objectContaining({ type: 'UnitRemoved', unit: units.W, cause: 'disbanded' }),
  );
  expect(state.civs[0]!.gold).toBe(gold);
  expect(state.units[units.W!]).toBeUndefined();
  expect(
    applyCommand(state, { type: 'MoveUnit', civ: 0, unit: units.X!, path: [tiles.W!] }, ctx).ok,
  ).toBe(true);
});

test('WP-070b-AC4 UNIT-110: an active levy refuses disbanding without a partial write', () => {
  const { state, ctx, units } = makeState(['gW'], {
    units: { W: { owner: 0, type: 'unit.warrior' } },
  });
  state.cityStates.states[1] = {
    type: 'cs.militaristic',
    city: null,
    envoys: {},
    suzerain: null,
    quests: {},
    firstMet: null,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: { by: 0, until: state.meta.turn + 1, units: [units.W!] },
    levyReadyTurn: 0,
  };
  const command = { type: 'DisbandUnit', civ: 0, unit: units.W! } as const;
  const before = hashState(state);
  expect(applyCommand(state, command, ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_CS_LEVIED_UNIT',
  });
  expect(hashState(state)).toBe(before);
  expect(legalCommands(state, 0, ctx)).not.toContainEqual(command);
});

test('WP-070b-AC1 TILE-680 AI-410: automation orders match unit roles and survive movement', () => {
  const { state, ctx, units, tiles } = makeState(['gBgTgSgW~G'], {
    units: {
      B: { owner: 0, type: 'unit.builder' },
      S: { owner: 0, type: 'unit.scout' },
      W: { owner: 0, type: 'unit.warrior' },
      G: { owner: 0, type: 'unit.galley' },
    },
  });
  const order = (unit: number, order: 'automate' | 'explore' | 'sleep' | 'none') =>
    applyCommand(state, { type: 'SetUnitOrder', civ: 0, unit, order }, ctx);
  expect(order(units.B!, 'automate').ok).toBe(true);
  expect(order(units.S!, 'explore').ok).toBe(true);
  expect(order(units.G!, 'explore').ok).toBe(true);
  expect(order(units.W!, 'explore')).toMatchObject({ reason: 'ERR_UNITS_ORDER_INVALID' });
  expect(order(units.S!, 'automate')).toMatchObject({ reason: 'ERR_UNITS_ORDER_INVALID' });
  expect(
    applyCommand(state, { type: 'MoveUnit', civ: 0, unit: units.B!, path: [tiles.T!] }, ctx).ok,
  ).toBe(true);
  expect(state.units[units.B!]!.order).toEqual({ kind: 'automate' });
  expect(order(units.B!, 'sleep').ok).toBe(true);
  expect(order(units.B!, 'none').ok).toBe(true);
  expect(state.units[units.B!]!.order).toBeNull();
});

test('WP-070b-AC1 WP-070b-AC3 WP-070b-AC5 WP-070b-AC6 ARCH-510: both end-turn paths dispatch and replay automation first', async () => {
  const rules = withRules(testRuleset(), {
    'units.json': { 'unit.warrior': { class: 'uclass.recon' } },
  });
  const setup = {
    ...makeState(['g.']).state.meta.setup,
    mapSize: 'mapsize.small',
    barbarians: 'off',
    villages: false,
  } as const;
  const run = async (asyncDispatch: boolean) => {
    const controller = createController(setup, rules, undefined, (state, civ, ctx) => {
      expect(state.meta.activeCiv).toBe(civ);
      const action = legalCommands(state, civ, ctx).find(
        (command) =>
          command.type === 'MoveUnit' && state.units[command.unit]?.order?.kind === 'explore',
      );
      return action ? [action] : [];
    });
    const scout = Object.values(controller.state.units).find(
      (unit) => unit.owner === 0 && unit.type === 'unit.warrior',
    )!;
    expect(
      controller.dispatch({ type: 'SetUnitOrder', civ: 0, unit: scout.id, order: 'explore' }).ok,
    ).toBe(true);
    const end = { type: 'EndTurn', civ: 0, force: true } as const;
    const result = asyncDispatch ? await controller.dispatchAsync(end) : controller.dispatch(end);
    expect(result.ok).toBe(true);
    if (!result.ok) throw new Error(result.reason);
    const move = result.events.findIndex(({ type }) => type === 'UnitMoved');
    const endTurn = result.events.findIndex(({ type }) => type === 'CivTurnEnded');
    expect(result.events[move]).toMatchObject({ unit: scout.id });
    expect(move).toBeLessThan(endTurn);
    const log = controller.commandLog('test');
    expect(log.commands.map(({ type }) => type)).toEqual(['SetUnitOrder', 'MoveUnit', 'EndTurn']);
    const hash = hashState(controller.state);
    expect(await replay(log, rules)).toEqual({ turn: 2, hash });
    return hash;
  };
  expect(await run(true)).toBe(await run(false));
}, 20_000);
