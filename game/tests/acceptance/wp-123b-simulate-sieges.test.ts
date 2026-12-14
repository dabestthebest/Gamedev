import { expect, test } from 'vitest';
import { simulateSiege } from '#ai/siege.ts';
import { makeState } from '#tests/support/makeState.ts';

const army = (...types: string[]) =>
  types.map((type, i) => ({ id: i + 1, type: 'unit.' + type, hp: 100 }));
const target = { base: 37, strike: 25, hp: 200, wallHp: 75, wallTier: 1, waterNeighbours: 0 };

test('WP-123b-AC1: AI-510 scenario 4 captures the Ancient-walled city in three turns', () => {
  const { ctx } = makeState(['g.']);
  const units = army('swordsman', 'swordsman', 'swordsman', 'archer', 'catapult', 'catapult');
  const result = simulateSiege(ctx.rules, target, units, []);
  expect(result).toMatchObject({ captureTurn: 3, losses: 0, wallHp: 0 });
  expect(
    result.history
      .slice(0, 2)
      .map(({ hp, units }) => [hp, ...units.slice(0, 3).map((unit) => unit.hp)]),
  ).toEqual([
    [172, 63, 63, 67],
    [8, 32, 33, 40],
  ]);
});

test('WP-123b-AC2: AI-510 scenario 5 retreats and returns a wounded Warrior before the siege fails', () => {
  const { ctx } = makeState(['g.']);
  const units = army('warrior', 'warrior', 'warrior', 'warrior', 'archer', 'archer');
  const result = simulateSiege(ctx.rules, { ...target, base: 31 }, units, []);
  expect(result.captureTurn).toBeNull();
  expect(result.history[0]!.units[0]).toMatchObject({ hp: 2, retreat: 2 });
  expect(result.history[2]!.units[0]).toMatchObject({ hp: 22, retreat: 0 });
  expect(result.history.findIndex(({ wallHp }) => wallHp === 0)).toBe(3);
  expect(result.history[7]!.hp).toBe(142);
});

test('WP-123b-AC3: AI-510 hostile defenders hit the lowest-HP active unit, with immutable inputs', () => {
  const { ctx } = makeState(['g.']);
  const unit = Object.freeze({ ...army('archer')[0]!, hp: 5 });
  const defender = Object.freeze(army('warrior')[0]!);
  const undefended = Object.freeze({ ...target, wallHp: 0 });
  const result = simulateSiege(ctx.rules, undefended, [unit], [defender]);
  expect(result).toMatchObject({ captureTurn: null, losses: 1, wallHp: 0 });
  expect(result.history[0]!.units[0]!.hp).toBe(0);
  expect(unit.hp).toBe(5);
  expect(defender.hp).toBe(100);
  expect(undefended.hp).toBe(200);
});
