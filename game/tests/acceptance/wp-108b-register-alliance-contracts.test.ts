import { expect, test } from 'vitest';
import { allianceLevel } from '#rules/api.ts';
import { addPair } from '#rules/diplomacy/contact.ts';
import { conditionEvaluators } from '#rules/effects/_generated/kinds.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-108b-AC1 DIP-555: the public selector reports progress only for an alliance', () => {
  const { state, ctx } = makeState(['g.g.'], { turn: 60 });
  expect(allianceLevel(state, ctx.rules, 0, 1)).toBeNull();
  addPair(state, '0:1').alliance = {
    since: 60,
    level: 1,
    points: 0,
    endsTurn: null,
    noticeBy: null,
    lastEurekaTurn: null,
  };
  expect(allianceLevel(state, ctx.rules, 1, 0)).toMatchObject({
    level: 1,
    points: 0,
    next: 200,
    perTurn: { total: 10 },
    turnsToNext: 21,
  });
});

test('WP-108b-AC2 DIP-560: the registered condition requires a shared living major opponent', () => {
  const evaluate = conditionEvaluators['combat.opponentCommonEnemy'];
  const atWar = (a: number, b: number) => b === 4 && (a === 0 || a === 2);
  expect(evaluate(4, true, 0, [1, 2], atWar)).toBe(true);
  expect(evaluate(4, true, 0, [1], atWar)).toBe(false);
  expect(evaluate(4, true, 1, [2], atWar)).toBe(false);
});

test('WP-108b-AC3 DIP-560: the condition excludes non-majors and requires a current opponent', () => {
  const evaluate = conditionEvaluators['combat.opponentCommonEnemy'];
  const atWar = () => true;
  expect(evaluate(4, false, 0, [2], atWar)).toBe(false);
  expect(evaluate(null, true, 0, [2], atWar)).toBe(false);
});
