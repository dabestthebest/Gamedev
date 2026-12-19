import { expect, test } from 'vitest';
import { advisorWarnings } from '#client/state/advisor.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-160 UI-940: visible reachable hostiles contribute cumulative lethal damage', () => {
  const { state, ctx, units, tiles } = makeState(['gBg.gAgC'], {
    units: {
      A: { owner: 0, type: 'unit.warrior', hp: 40 },
      B: { owner: 1, type: 'unit.warrior' },
      C: { owner: 2, type: 'unit.warrior' },
    },
  });
  const pair = addPair(state, pairKey(0, 1));
  const warnings = () =>
    advisorWarnings(state, ctx, 0, true).filter(({ id }) => id === 'unitInDanger');
  ctx.cache.visible.set(0, new Set([tiles.A!, 1, tiles.B!, tiles.C!]));
  expect(warnings()).toEqual([]);
  pair.status = 'war';
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}`, important: true }]);
  ctx.cache.visible.get(0)?.delete(tiles.C!);
  expect(warnings()).toEqual([]);
  state.units[units.A!]!.hp = 20;
  expect(warnings()).toMatchObject([{ subject: `unit:${units.A}` }]);
  ctx.cache.visible.get(0)?.delete(1);
  expect(warnings()).toEqual([]);
});
