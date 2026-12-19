import { expect, test } from 'vitest';
import { applyCommand } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';
import { loadRuleset } from '#tools/validate-data.ts';

test('WP-159 prerequisite CITY-050: Settler production reads authored population cost', () => {
  const rules = loadRuleset((raw) => {
    const city = raw['constants/city.json'] as Record<string, { value: number }>;
    city.SETTLER_POP_COST!.value = 2;
  });
  const { state, ctx, units } = makeState(['gAg.g.g.'], {
    rules,
    units: { A: { owner: 0, type: 'unit.settler' } },
  });
  expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.A! }, ctx).ok).toBe(true);
  const city = Object.values(state.cities)[0]!;
  city.population = 4;
  state.civs[0]!.gold = 10_000;
  const result = applyCommand(
    state,
    {
      type: 'PurchaseItem',
      civ: 0,
      city: city.id,
      item: { kind: 'unit', id: 'unit.settler' },
      currency: 'gold',
    },
    ctx,
  );
  expect(result.ok).toBe(true);
  expect(city.population).toBe(2);
});
