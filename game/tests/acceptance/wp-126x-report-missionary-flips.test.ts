import { expect, test } from 'vitest';
import type { GameEvent } from '#rules/api.ts';
import { testRuleset } from '#tests/support/ruleset.ts';
import type { Record } from '#tools/sim/collectors.ts';
import religion from '#tools/sim/metrics/rel.ts';

const game = { majors: [] } as unknown as Record;
const meta = { seq: 0, seenBy: [], turn: 10 };
const purchase = (unit: number): GameEvent => ({
  ...meta,
  type: 'ItemPurchased',
  city: 1,
  item: { kind: 'unit', id: 'unit.missionary' },
  currency: 'faith',
  cost: 1000,
  unit,
});
const spread = (unit: number): GameEvent => ({
  ...meta,
  type: 'ReligionSpread',
  unit,
  civ: 0,
  city: 2,
  religion: 'religion.buddhism',
  amount: 400,
});
const flip: GameEvent = {
  ...meta,
  type: 'CityConverted',
  city: 2,
  by: 0,
  cause: 'missionary',
  from: null,
  to: 'religion.buddhism',
};
const report = (events: GameEvent[]) =>
  religion
    .collect(game, events, [], testRuleset())
    .find(({ metric }) => metric === 'Purchased Missionaries that flipped a city (%)');

test('WP-126x-AC1 WP-126x-AC2 WP-126x-AC3 TEST-490: count distinct purchases that flip to their carried religion', () => {
  expect(
    report([
      purchase(1),
      purchase(2),
      purchase(3),
      flip,
      spread(1),
      flip,
      spread(1),
      { ...flip, to: null },
      spread(2),
      spread(2),
      flip,
      spread(4),
    ]),
  ).toMatchObject({ value: 100 / 3, band: '≥ 50', warning: true });
  expect(report([purchase(1), purchase(2), flip, spread(1)])).toMatchObject({
    value: 50,
    warning: false,
  });
  expect(report([])).toMatchObject({ value: null, warning: false });
});
