import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-061-AC2 WP-076-AC5 WORLD-550 TECH-330 TECH-420: a village eureka completes unqueued research immediately', () => {
  const { state, ctx, tiles, units } = makeState(['gAgV'], {
    units: { A: { owner: 0, type: 'unit.warrior' } },
  });
  const tech = 'tech.writing';
  state.tech.civs[0] = {
    known: [],
    queue: ['tech.pottery'],
    progress: { [tech]: 380 },
    boosted: Object.fromEntries(
      (ctx.rules.order.tech ?? [])
        .filter((id) => id !== tech && id !== 'tech.future_tech')
        .map((id) => [id, 30]),
    ),
    overflow: 25,
    futureTechs: 0,
    lifetime: 380,
    lastScience: 10,
  };
  state.world.villageOffers[0] = { tile: tiles.V!, unit: units.A!, options: ['reward.eureka'] };
  const result = applyCommand(
    state,
    { type: 'ChooseVillageReward', civ: 0, reward: 'reward.eureka' },
    ctx,
  );
  if (!result.ok) throw new Error(result.reason);
  expect(state.tech.civs[0]).toMatchObject({
    known: [tech],
    queue: ['tech.pottery'],
    progress: {},
    overflow: 125,
  });
  expect(
    result.events.filter(
      (event) =>
        event.type === 'EurekaTriggered' ||
        event.type === 'TechResearched' ||
        event.type === 'CivEraEntered',
    ),
  ).toMatchObject([
    { type: 'EurekaTriggered', civ: 0, tech, cause: 'village' },
    { type: 'TechResearched', civ: 0, tech, cause: 'eureka' },
    { type: 'CivEraEntered', civ: 0, era: 'era.ancient' },
  ]);
});
