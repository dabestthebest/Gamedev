import { expect, test } from 'vitest';
import { applyCommand, legalCommands } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-017 CITY-580 TRADE-100: the Trader roster is not enabled for city production or purchase', () => {
  const { state, ctx, units } = makeState(['gSg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
    gold: { 0: 1000 },
  });
  expect(ctx.rules.records['unit.trader']).toMatchObject({ trader: true, tech: 'tech.the_wheel' });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: ['tech.the_wheel'],
    queue: [],
    progress: {},
    boosted: {},
    overflow: 0,
    futureTechs: 0,
    lifetime: 0,
    lastScience: 0,
  };
  const city = Object.values(state.cities)[0]!.id;
  const item = { kind: 'unit', id: 'unit.trader' } as const;
  expect(
    applyCommand(state, { type: 'SetQueue', civ: 0, city, items: [item], repeat: false }, ctx).ok,
  ).toBe(false);
  expect(
    applyCommand(state, { type: 'PurchaseItem', civ: 0, city, item, currency: 'gold' }, ctx).ok,
  ).toBe(false);
  expect(
    legalCommands(state, 0, ctx).some(
      (cmd) =>
        (cmd.type === 'SetQueue' &&
          cmd.items.some((queued) => queued.kind === 'unit' && queued.id === item.id)) ||
        (cmd.type === 'PurchaseItem' && cmd.item.kind === 'unit' && cmd.item.id === item.id),
    ),
  ).toBe(false);
});
