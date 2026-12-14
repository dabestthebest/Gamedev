import { expect, test } from 'vitest';
import { planCivTurn } from '#ai/plan.ts';
import { initialMemory } from '#ai/posture.ts';
import { aiView } from '#ai/view.ts';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { applyCommand } from '#rules/api.ts';
import { addPair, settleContact } from '#rules/diplomacy/contact.ts';
import { transact } from '#rules/engine/transaction.ts';
import { revealTiles } from '#rules/visibility/memory.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-122 AI-740: a new war plan blocks an otherwise available trade route the same turn', () => {
  const { state, ctx, units, tiles } = makeState(['gAg.g.g.gB'], {
    turn: 60,
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: [
        { owner: 1, type: 'unit.settler' },
        { owner: 1, type: 'unit.trader' },
        { owner: 1, type: 'unit.warrior' },
      ],
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  state.meta.activeCiv = 1;
  state.meta.phase = 'ai';
  expect(
    applyCommand(
      state,
      {
        type: 'FoundCity',
        civ: 1,
        unit: Object.values(state.units).find(
          ({ type, owner }) => type === 'unit.settler' && owner === 1,
        )!.id,
      },
      ctx,
    ).ok,
  ).toBe(true);
  addPair(state, '0:1').met = 1;
  settleContact(state, ctx);
  ctx.cache.visible.get(1)!.add(tiles.A!);
  const trader = Object.values(state.units).find(({ type }) => type === 'unit.trader')!;
  trader.homeCity = state.civs[1]!.capital;
  state.tech.civs[1] = {
    known: ['tech.the_wheel'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    lifetime: 0,
    lastScience: 0,
    futureTechs: 0,
  };
  state.diplomacy.views['1>0']!.grievances = 1000;
  state.ai[1] = initialMemory(56);
  state.ai[1]!.numbers['pers.aggression'] = 130;
  transact(state, ctx, SYSTEMS, (tx) => revealTiles(state, tx, 1, [...state.map.tiles.keys()]), {
    logged: new Set(),
    depthMax: 8,
    deliver: true,
  });
  const options = aiView(state, 1, ctx).automation.trade(trader.id).options();
  expect(options).toHaveLength(1);
  const commands = planCivTurn(state, 1, ctx);
  expect(state.ai[1]!.plannedWar?.target).toBe(0);
  expect(commands.some(({ type }) => type === 'StartTradeRoute')).toBe(false);
});
