import { expect, test } from 'vitest';
import { useGreatPeople } from '#ai/greatPeople.ts';
import { aiView } from '#ai/view.ts';
import { applyCommand, validateCommand } from '#rules/api.ts';
import type { Command } from '#rules/api.ts';
import { makeState } from '#tests/support/makeState.ts';

function retirementFixture(
  values: number[],
  origin: 'A' | 'B' | 'P',
  moves: number,
  blocked = false,
  loss = 30,
) {
  const { state, ctx, units, tiles } = makeState(['gAg.g.gPgBgCgD'], {
    units: {
      A: { owner: 0, type: 'unit.settler' },
      B: { owner: 0, type: 'unit.settler' },
      P: { owner: 0, type: 'unit.great_general' },
      C: { owner: 0, type: 'unit.builder' },
      D: { owner: 0, type: 'unit.builder' },
    },
  });
  for (const unit of [units.A!, units.B!])
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit }, ctx).ok).toBe(true);
  const general = state.units[units.P!]!;
  const person = 'person.aethelflaed';
  general.tile = tiles[origin]!;
  general.moves = moves;
  state.greatPeople.units[general.id] = { person };
  if (blocked) {
    state.units[units.C!]!.tile = tiles.B!;
    state.units[units.D!]!.tile = tiles.P!;
  }
  const view = () => {
    const base = aiView(state, 0, ctx);
    return {
      ...base,
      greatPeople() {
        const people = base.greatPeople();
        return {
          ...people,
          loyalty: people.loyalty.map((entry, i) => ({
            ...entry,
            value: values[i]!,
            change: { ...entry.change, total: -loss },
            turnsToRevolt: Math.ceil(values[i]! / loss),
          })),
        };
      },
    };
  };
  const activate = { type: 'ActivateGreatPerson', civ: 0, unit: general.id } as const;
  const commands: Command[] = [];
  const retire = () =>
    useGreatPeople(0, view, (command) => {
      commands.push(command);
      return applyCommand(state, command, ctx).ok;
    });
  return { activate, commands, ctx, state, general, tiles, view, retire };
}

test('WP-124p-AC1 AI-790: arriving without time to activate cannot displace a feasible loyalty rescue', () => {
  const { activate, commands, state, general, tiles, view, retire } = retirementFixture(
    [100, 20],
    'A',
    4,
  );
  expect(view().greatPeople().route(general, [tiles.B!])?.turns).toBeGreaterThan(1);
  retire();
  expect(commands).toEqual([activate]);
  expect(state.units[general.id]).toBeUndefined();

  const lastMove = retirementFixture([100, 20], 'P', 4);
  lastMove.state.map.tiles[lastMove.tiles.P!]!.city = lastMove.state.civs[0]!.capital;
  const path = lastMove.view().greatPeople().reachable(lastMove.general).get(lastMove.tiles.B!);
  expect(path?.left).toBe(0);
  expect(lastMove.view().greatPeople().route(lastMove.general, [lastMove.tiles.B!], true)).toEqual({
    turns: 2,
    path: [{ tile: lastMove.tiles.B!, turn: 1 }],
  });
  expect(
    applyCommand(
      lastMove.state,
      { type: 'MoveUnit', civ: 0, unit: lastMove.general.id, path: path!.path },
      lastMove.ctx,
    ).ok,
  ).toBe(true);
  expect(validateCommand(lastMove.state, lastMove.activate, lastMove.ctx)).toMatchObject({
    ok: false,
    reason: 'ERR_GP_NO_MOVES',
  });
});

test('WP-124p-AC1 AI-790: retirement can save an unreachable neighbor from a safe host city', () => {
  const { activate, commands, state, tiles, general, view, retire } = retirementFixture(
    [180, 60],
    'P',
    8,
    true,
  );
  general.tile = tiles.P! - 1;
  expect(view().greatPeople().cityAt(general.tile)).toBeUndefined();
  const people = view().greatPeople();
  const atRisk = Object.values(state.cities).find((city) => city.tile === tiles.B)!;
  expect(people.route(general, people.cityTiles.get(atRisk.id)!)).toBeNull();
  state.loyalty.cities[atRisk.id]!.value = 60;
  retire();
  expect(commands).toEqual([
    { type: 'MoveUnit', civ: 0, unit: general.id, path: [tiles.A! + 1] },
    activate,
  ]);
  expect(state.loyalty.cities[atRisk.id]?.value).toBe(310);
});

test('WP-124p-AC1 AI-790: an indirect grant must still save the city at arrival', () => {
  const { commands, general, tiles, view, retire } = retirementFixture(
    [480, 160],
    'P',
    4,
    true,
    80,
  );
  general.tile = tiles.P! - 1;
  expect(
    view()
      .greatPeople()
      .reachable(general)
      .get(tiles.A! + 1)?.left,
  ).toBe(0);
  retire();
  expect(commands).toEqual([]);
});

test('WP-124p-AC1 AI-790: a same-turn tie prefers the larger grant to the endangered city', () => {
  const { activate, commands, general, state, tiles, view, retire } = retirementFixture(
    [180, 60],
    'B',
    16,
  );
  expect(
    view()
      .greatPeople()
      .reachable(general)
      .get(tiles.A! + 1)?.left,
  ).toBeGreaterThan(0);
  const atRisk = Object.values(state.cities).find((city) => city.tile === tiles.B)!;
  state.loyalty.cities[atRisk.id]!.value = 60;
  retire();
  expect(commands).toEqual([activate]);
  expect(state.loyalty.cities[atRisk.id]?.value).toBe(560);
});
