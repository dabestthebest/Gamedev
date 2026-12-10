import { expect, test } from 'vitest';
import { applyCommand, reachablePaths } from '#rules/api.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import { expectInvariants, makeState } from '#tests/support/makeState.ts';

test('WP-117c-AC1 GP-850 UNIT-330: port embarkation uses the General aura at the destination', () => {
  for (const { row, expected } of [
    { row: 'gGgS~W', expected: 12 },
    { row: 'gGg.gS~W', expected: 8 },
  ]) {
    const { state, ctx, units, tiles } = makeState([row], {
      units: {
        G: { owner: 0, type: 'unit.great_general' },
        S: [
          { owner: 0, type: 'unit.settler' },
          { owner: 0, type: 'unit.knight' },
        ],
      },
    });
    expect(applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx).ok).toBe(true);
    state.tech.civs[0] = {
      known: ['tech.shipbuilding'],
      queue: [],
      progress: {},
      boosted: {},
      overflow: 0,
      lastScience: 0,
      futureTechs: 0,
      lifetime: 0,
    };
    state.greatPeople.units[units.G!] = { person: 'person.hannibal_barca' };
    const knight = state.units[units.S1!]!;
    knight.moves = knight.maxMoves = maxMovement(state, ctx, knight);
    expect(knight.maxMoves).toBe(20);
    const preview = reachablePaths(state, ctx, knight.id).get(tiles.W!);
    expect(knight).toMatchObject({ tile: tiles.S, embarked: false, moves: 20 });
    expect(
      applyCommand(state, { type: 'MoveUnit', civ: 0, unit: knight.id, path: [tiles.W!] }, ctx).ok,
    ).toBe(true);
    expect(knight).toMatchObject({
      tile: tiles.W,
      embarked: true,
      moves: expected,
      maxMoves: expected,
    });
    expect(preview?.left).toBe(expected);
    expectInvariants(state, ctx);
  }
});
