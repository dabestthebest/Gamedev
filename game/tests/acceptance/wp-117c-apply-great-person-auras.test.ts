import { expect, test } from 'vitest';
import { predict } from '#rules/api.ts';
import { localStrength } from '#rules/combat/math.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-117c-AC1 WP-117c-AC2 WP-117c-AC3 GP-850 GP-860: the lowest eligible General supplies one aura for movement and combat', () => {
  const { state, ctx, units, tiles } = makeState(['gAgBgWgXgN', ' g.~Eg.g.g.'], {
    units: {
      A: { owner: 0, type: 'unit.great_general' },
      B: { owner: 0, type: 'unit.great_general' },
      W: { owner: 0, type: 'unit.swordsman' },
      X: { owner: 1, type: 'unit.warrior' },
      N: { owner: 0, type: 'unit.knight' },
      E: { owner: 0, type: 'unit.man_at_arms', embarked: true },
    },
  });
  state.greatPeople.units[units.A!] = { person: 'person.hannibal_barca' };
  state.greatPeople.units[units.B!] = { person: 'person.boudica' };
  const pair = addPair(state, pairKey(0, 1));
  pair.met = state.meta.turn;
  pair.status = 'war';
  const attacker = state.units[units.W!]!;
  const attack = { type: 'MeleeAttack', civ: 0, unit: attacker.id, target: tiles.X! } as const;
  const aura = () =>
    predict(state, ctx, attack)?.strength.attacker.parts.filter(
      ({ source }) => source?.kind === 'greatPerson',
    );
  expect(aura()).toMatchObject([{ label: 'person.hannibal_barca', value: 5 }]);
  expect(maxMovement(state, ctx, attacker)).toBe(attacker.maxMoves + 4);
  const embarked = state.units[units.E!]!;
  expect(maxMovement(state, ctx, embarked)).toBe(12);
  const distant = state.units[units.N!]!;
  expect(maxMovement(state, ctx, distant)).toBe(distant.maxMoves);
  delete state.units[units.A!];
  expect(aura()).toMatchObject([{ label: 'person.boudica', value: 5 }]);
  state.greatPeople.units[units.B!] = { person: 'person.timur' };
  expect(aura()).toEqual([]);
  expect(maxMovement(state, ctx, attacker)).toBe(attacker.maxMoves);
});

test('WP-117c-AC1 GP-850: Admirals affect ships, not embarked land units', () => {
  const { state, ctx, units } = makeState(['~A~Q~E~G'], {
    units: {
      A: { owner: 0, type: 'unit.great_admiral' },
      Q: { owner: 0, type: 'unit.quadrireme' },
      E: { owner: 0, type: 'unit.swordsman', embarked: true },
      G: { owner: 0, type: 'unit.galley' },
    },
  });
  state.greatPeople.units[units.A!] = { person: 'person.themistocles' };
  const ship = state.units[units.Q!]!;
  expect(localStrength(state, ctx, ship)).toMatchObject([
    { label: 'person.themistocles', value: 5 },
  ]);
  expect(maxMovement(state, ctx, ship)).toBe(ship.maxMoves + 4);
  const embarked = state.units[units.E!]!;
  expect(localStrength(state, ctx, embarked)).toEqual([]);
  expect(maxMovement(state, ctx, embarked)).toBe(8);
  expect(localStrength(state, ctx, state.units[units.G!]!)).toEqual([]);
});
