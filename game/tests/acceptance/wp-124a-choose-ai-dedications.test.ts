import { expect, test } from 'vitest';
import { planBatch } from '#host/syncAIHost.ts';
import { applyCommand } from '#rules/api.ts';
import { chooseAIDedication } from '#ai/dedications.ts';
import { initialEra } from '#rules/eras/ages.ts';
import { dedicationForecast } from '#rules/eras/selectors.ts';
import { legalCommands } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

function fixture() {
  const { state, ctx } = makeState(['g.g.g.']);
  state.meta.activeCiv = 1;
  state.meta.phase = 'ai';
  const era = (state.eras.civs[1] = initialEra(ctx.rules));
  return { state, ctx, era };
}

test('WP-127a-AC1 WP-127a-AC2 WP-127a-AC3 ERA-730: previous tallies use full moment scores including captures', () => {
  const { state, ctx, era } = fixture();
  expect(Object.values(dedicationForecast(state, ctx, 1))).toEqual([0, 0, 0, 0]);
  era.tally.eurekas = 10;
  era.lastTally = { districts: 3, eurekas: 5, routes: 1, kills: 6, captures: 2 };
  expect(Object.values(dedicationForecast(state, ctx, 1))).toEqual([3, 5, 1, 10]);
  expect(era.tally.eurekas).toBe(10);
});

test('WP-124a-AC1 WP-124a-AC2 WP-124a-AC3 AI-760: normal ties use canonical order; Heroic takes the preferred pick plus best forecast', () => {
  const { state, ctx, era } = fixture();
  era.dedicationChoice = 1;
  const choice = () => chooseAIDedication(state, ctx, 1, legalCommands(state, 1, ctx));
  expect(choice()).toMatchObject({ dedications: ['ded.monumentality'] });
  era.age = 'heroic';
  era.dedicationChoice = 2;
  era.lastTally.eurekas = 10;
  expect(choice()).toMatchObject({ dedications: ['ded.free_inquiry', 'ded.reform_the_coinage'] });
  const batch = planBatch(state, ctx.rules);
  expect(batch).toEqual(planBatch(state, ctx.rules));
  expect(batch.commands[0]).toEqual(choice());
  expect(batch.commands.at(-1)?.type).toBe('EndTurn');
  for (const cmd of batch.commands) expect(applyCommand(state, cmd, ctx).ok).toBe(true);
  expect(era.dedicationChoice).toBe(0);
});
