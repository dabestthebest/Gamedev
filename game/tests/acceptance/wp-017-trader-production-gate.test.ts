import { expect, test } from 'vitest';
import { applyCommand, legalCommands } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-065-AC2 WP-017 CITY-580 TRADE-100 TRADE-110 TRADE-120: the Trader roster unlocks at The Wheel and respects capacity', () => {
  const { state, ctx, units } = makeState(['gSg.'], {
    units: { S: { owner: 0, type: 'unit.settler' } },
    gold: { 0: 3000 },
  });
  expect(ctx.rules.records['unit.trader']).toMatchObject({ trader: true, tech: 'tech.the_wheel' });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
  state.tech.civs[0] = {
    known: [],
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
  state.tech.civs[0]!.known.push('tech.the_wheel');
  expect(legalCommands(state, 0, ctx)).toContainEqual({
    type: 'SetQueue',
    civ: 0,
    city,
    items: [item],
    repeat: false,
  });
  expect(
    applyCommand(state, { type: 'SetQueue', civ: 0, city, items: [item], repeat: false }, ctx).ok,
  ).toBe(true);
  expect(
    applyCommand(state, { type: 'PurchaseItem', civ: 0, city, item, currency: 'gold' }, ctx).ok,
  ).toBe(true);
  expect(state.civs[0]!.gold).toBe(28800);
  expect(Object.values(state.units)).toContainEqual(
    expect.objectContaining({
      type: 'unit.trader',
      homeCity: city,
      tile: state.cities[city]!.tile,
      order: null,
    }),
  );
  expect(
    applyCommand(state, { type: 'PurchaseItem', civ: 0, city, item, currency: 'gold' }, ctx),
  ).toMatchObject({
    ok: false,
    reason: 'ERR_TRADE_TRADER_LIMIT',
    params: { owned: 1, max: 1 },
  });
});
