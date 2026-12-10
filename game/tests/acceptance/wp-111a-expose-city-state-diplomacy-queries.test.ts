import { expect, test } from 'vitest';
import { SYSTEMS } from '#rules/_generated/registry.ts';
import { hashState, heldEnvoysBeforeConquest, peaceAnswer, warTargets } from '#rules/api.ts';
import { createCityStateCity } from '#rules/cities/founding.ts';
import { pairOf } from '#rules/diplomacy/selectors.ts';
import { beginWar } from '#rules/diplomacy/warLifecycle.ts';
import { transact } from '#rules/engine/transaction.ts';
import { makeState } from '#tests/support/makeState.ts';

test('WP-111a-AC1 WP-111a-AC2 WP-111a-AC3 CS-800 CS-830 CS-900: public queries read wars, recent combat and saved envoys', () => {
  const { state, ctx } = makeState(['g.'], {
    turn: 70,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
    ],
  });
  state.cityStates.states[3] = {
    type: 'cs.geneva',
    city: null,
    envoys: { 0: 6, 1: 0 },
    suzerain: 0,
    quests: {},
    firstMet: 0,
    questEmptied: {},
    directWars: [2],
    envoysAtConquest: { 1: 4 },
    levy: null,
    levyReadyTurn: 0,
  };
  transact(
    state,
    ctx,
    SYSTEMS,
    (active) => {
      state.cityStates.states[3]!.city = createCityStateCity(state, active, 3, 0, []);
      beginWar(state, active, 0, 1, 'casus.surprise');
      beginWar(state, active, 2, 3, 'casus.surprise');
    },
    { logged: new Set(), depthMax: 16, deliver: true },
  );
  pairOf(state, 2, 3)!.war!.lastCombatTurn = 68;
  const before = hashState(state);
  expect(warTargets(state, 3)).toEqual([1, 2]);
  expect(peaceAnswer(state, ctx.rules, 3, 1)).toBe('CS_PEACE_SUZERAIN_WAR');
  expect(peaceAnswer(state, ctx.rules, 3, 2)).toBe('CS_PEACE_RECENT_COMBAT');
  expect(heldEnvoysBeforeConquest(state, 3, 1)).toBe(4);
  expect(heldEnvoysBeforeConquest(state, 3, 0)).toBe(0);
  expect(hashState(state)).toBe(before);
});
