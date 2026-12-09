import { expect, test } from 'vitest';
import { planCivTurn } from '#ai/plan.ts';
import { hashState, villageOfferPreview } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-076-AC5 WORLD-550 AI-060: AI takes the better village reward before ending its turn', () => {
  const { state, ctx, tiles, units } = makeState(['gVg.'], {
    activeCiv: 1,
    units: { V: { owner: 1, type: 'unit.warrior' } },
  });
  state.world.villageOffers[1] = {
    tile: tiles.V!,
    unit: units.V!,
    options: ['reward.culture', 'reward.gold'],
  };
  const before = hashState(state);
  expect(villageOfferPreview(state, ctx, 1, 'reward.gold')).toMatchObject({
    kind: 'gold',
    amount: 500,
  });
  expect(hashState(state)).toBe(before);
  const plan = planCivTurn(state, 1, ctx);
  expect(plan[0]).toEqual({ type: 'ChooseVillageReward', civ: 1, reward: 'reward.gold' });
  expect(plan.at(-1)).toEqual({ type: 'EndTurn', civ: 1, force: false });
  expect(state.world.villageOffers[1]).toBeNull();
});

test('WP-076-AC5 WORLD-550 AI-030 AI-060: a tied level-up and faith grant use registry order', () => {
  const { state, ctx, tiles, units } = makeState(['gVg.'], {
    activeCiv: 1,
    units: { V: { owner: 1, type: 'unit.warrior', xp: 9 } },
  });
  state.world.villageOffers[1] = {
    tile: tiles.V!,
    unit: units.V!,
    options: ['reward.experience', 'reward.faith'],
  };
  expect(villageOfferPreview(state, ctx, 1, 'reward.experience')).toMatchObject({
    kind: 'xp',
    amount: 10,
    level: true,
  });
  expect(planCivTurn(state, 1, ctx)[0]).toEqual({
    type: 'ChooseVillageReward',
    civ: 1,
    reward: 'reward.faith',
  });
});
