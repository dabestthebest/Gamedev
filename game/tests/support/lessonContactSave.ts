import { createSave } from '#host/persistence/save.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function lessonContactSave() {
  const { state } = makeState(['gAg.g.g.gBgCg.g.'], {
    seed: 'wp-160-contact',
    rules: loadRuleset(),
    turn: 4,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
    ],
    units: {
      A: { owner: 0, type: 'unit.scout' },
      B: { owner: 1, type: 'unit.warrior' },
      C: { owner: 2, type: 'unit.archer' },
    },
  });
  state.cityStates.states[2] = {
    city: null,
    type: 'cs.geneva',
    envoys: {},
    suzerain: null,
    quests: {},
    firstMet: null,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: null,
    levyReadyTurn: 0,
  };
  return createSave(
    state,
    { name: 'Lesson contact', gameId: 'lesson-contact', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}
