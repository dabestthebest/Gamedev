import { createSave } from '#host/persistence/save.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function diplomacySmokeSave() {
  const { state } = makeState(['g.g.g.g.'], {
    rules: loadRuleset(),
    turn: 70,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { civType: 'civ.egypt' },
    ],
  });
  const friend = addPair(state, pairKey(0, 1));
  friend.met = 60;
  friend.friendship = { since: 60, until: null, noticeBy: null };
  addPair(state, pairKey(0, 2)).met = 65;
  return createSave(
    state,
    { name: 'Diplomacy smoke', gameId: 'diplomacy-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}
