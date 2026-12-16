import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import type { Record } from '#tools/sim/collectors.ts';
import era from '#tools/sim/metrics/era.ts';
import trade from '#tools/sim/metrics/trade.ts';

const meta = { seq: 0, seenBy: [] };
const rules = testRuleset();

test('WP-126u-AC1 WP-126u-AC2 TEST-490: Ancient medians and max-length shares exclude incomplete eras', () => {
  const game = {
    setup: { difficulty: 'diff.prince' },
    ancientScores: [15, 17, 21],
  } as unknown as Record;
  const events: GameEvent[] = [
    { ...meta, type: 'WorldEraStarted', era: 'era.classical', turn: 60 },
    { ...meta, type: 'WorldEraStarted', era: 'era.medieval', turn: 85 },
  ];
  expect(era.collect(game, events, [], rules)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ metric: 'Ancient median score', value: 17, warning: false }),
      expect.objectContaining({
        metric: 'Completed world eras ending at maximum length (%)',
        value: 50,
        warning: true,
      }),
    ]),
  );
  expect(era.collect({ ...game, ancientScores: [] }, [], [], rules)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ metric: 'Ancient median score', value: null }),
      expect.objectContaining({
        metric: 'Completed world eras ending at maximum length (%)',
        value: null,
      }),
    ]),
  );
});

test('WP-126u-AC3 TEST-490: plunders belong only to the active major war, including joined allies', () => {
  const game = { majors: [{ civ: 0 }, { civ: 1 }, { civ: 2 }] } as unknown as Record;
  const declaration = {
    ...meta,
    type: 'WarDeclared',
    aggressor: 0,
    casusBelli: 'casus.justified',
    reason: null,
  } as const;
  const plunder = {
    ...meta,
    type: 'TraderPlundered',
    owner: 0,
    by: 2,
    unit: 1,
    gold: 500,
  } as const;
  const events: GameEvent[] = [
    { ...declaration, turn: 30, target: 1, joined: [2] },
    { ...plunder, turn: 31 },
    { ...meta, type: 'PeaceMade', a: 0, b: 2, turn: 32 },
    { ...plunder, turn: 33 },
    { ...declaration, turn: 50, target: 2, joined: [] },
    { ...plunder, turn: 51, owner: 2, by: 0 },
  ];
  expect(trade.collect(game, events, [], rules)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ metric: 'Traders plundered', value: 3 }),
      expect.objectContaining({ metric: 'Major war 0/1 from T30: Trader plunders', value: 0 }),
      expect.objectContaining({ metric: 'Major war 0/2 from T30: Trader plunders', value: 1 }),
      expect.objectContaining({ metric: 'Major war 0/2 from T50: Trader plunders', value: 1 }),
    ]),
  );
});
