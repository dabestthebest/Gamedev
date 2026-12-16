import { expect, test } from 'vitest';
import { useGreatPeople } from '#ai/greatPeople.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-124p-AC1 WP-124p-AC2 WP-124p-AC3 AI-790: a General starting in an eligible city retires at the higher-risk city', () => {
  const { state, ctx, units, tiles } = makeState(['gAgPg.g.g.g.g.g.gBg.'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      P: { owner: 0, type: 'unit.great_general' },
    },
  });
  for (const unit of [units.A!, units.B!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const cities = Object.values(state.cities);
  const [near, farther] = cities;
  expect(cities).toHaveLength(2);
  expect(aiView(state, 0, ctx).greatPeople().distance(near!.tile, farther!.tile)).toBeGreaterThan(
    ctx.rules.constants.GP!.GP_LOYALTY_RANGE!,
  );
  const general = state.units[units.P!]!;
  const person = 'person.aethelflaed';
  let currentTile = tiles.A!;
  const view = () => {
    const base = aiView(state, 0, ctx);
    return {
      ...base,
      greatPeople() {
        const people = base.greatPeople();
        const unit = { ...general, tile: currentTile };
        return {
          ...people,
          people: [{ unit, person }] as typeof people.people,
          units: [unit],
          loyalty: people.loyalty.map((entry) => ({
            ...entry,
            value: entry.city.id === near!.id ? 100 : 50,
            change: { ...entry.change, total: -30 },
            turnsToRevolt: entry.city.id === near!.id ? 4 : 2,
          })),
          reachable: () =>
            new Map([[farther!.tile, { left: 4, path: [farther!.tile] }]]) as ReturnType<
              typeof people.reachable
            >,
        };
      },
    };
  };
  const commands: Command[] = [];
  useGreatPeople(0, view, (command) => {
    commands.push(command);
    if (command.type === 'MoveUnit') currentTile = command.path.at(-1)!;
    return true;
  });
  expect(commands).toEqual([
    { type: 'MoveUnit', civ: 0, unit: general.id, path: [farther!.tile] },
    { type: 'ActivateGreatPerson', civ: 0, unit: general.id },
  ]);
});
