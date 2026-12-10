import { expect, test } from 'vitest';
import { chooseAIPantheon } from '#ai/pantheons.ts';
import { planBatch } from '#host/syncAIHost.ts';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-124b-AC1 WP-124b-AC3 AI-710 AI-730 AI-060: AI values a coastal city, skips taken beliefs and still ends its turn', () => {
  const { state, ctx, units } = makeState(['~AgS~Bg.g.'], {
    activeCiv: 1,
    turn: 20,
    units: { S: { owner: 1, type: 'unit.settler' } },
    tiles: {
      A: { resource: 'res.fish', improvement: 'imp.fishing_boats' },
      B: { resource: 'res.fish', improvement: 'imp.fishing_boats' },
    },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.S! }, ctx).ok).toBe(true);
  state.civs[1]!.faith = 200;
  const choice = () =>
    planBatch(state, ctx.rules).commands.find(({ type }) => type === 'FoundPantheon');
  expect(choice()).toMatchObject({ belief: 'bel.fertility_rites' });
  state.religion.pantheons[0] = 'bel.fertility_rites';
  expect(choice()).toMatchObject({ belief: 'bel.god_of_the_sea' });
  const batch = planBatch(state, ctx.rules);
  expect(batch).toEqual(planBatch(state, ctx.rules));
  expect(batch.commands.at(-1)).toMatchObject({ type: 'EndTurn', force: false });
  for (const command of batch.commands) expect(applyCommand(state, command, ctx).ok).toBe(true);
  expect(state.religion.pantheons[1]).toBe('bel.god_of_the_sea');
});

test('WP-124b-AC2 AI-710 AI-030: ties preserve the legal roster order', () => {
  const first = { type: 'FoundPantheon', civ: 1, belief: 'bel.earth_spirits' } as const;
  const second = { type: 'FoundPantheon', civ: 1, belief: 'bel.sacred_path' } as const;
  expect(chooseAIPantheon([first, second], () => ({}))).toBe(first);
  expect(
    chooseAIPantheon([], () => {
      throw new Error('No legal choice to score');
    }),
  ).toBeUndefined();
});
