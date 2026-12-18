import { createSave } from '#host/persistence/save.ts';
import { addPair, pairKey, settleContact } from '#rules/diplomacy/contact.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function diplomacySmokeSave(confrontation = false) {
  const { state, ctx } = makeState(['g.g.g.g.'], {
    rules: loadRuleset(),
    turn: 70,
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { civType: 'civ.greece' },
      { civType: 'civ.egypt' },
    ],
  });
  settleContact(state, ctx);
  const friend = addPair(state, pairKey(0, 1));
  friend.met = 60;
  if (!confrontation) friend.friendship = { since: 60, until: null, noticeBy: null };
  addPair(state, pairKey(0, 2)).met = 65;
  if (confrontation) {
    state.civs[2]!.leader = 'ldr.pericles';
    const pact = addPair(state, pairKey(1, 2));
    pact.met = 60;
    pact.defensivePact = { since: 60, until: null, noticeBy: null };
    state.diplomacy.views['1>0']!.promises.push({
      kind: 'promise.no_war',
      made: 68,
      until: 98,
      state: 'active',
    });
  }
  return createSave(
    state,
    { name: 'Diplomacy smoke', gameId: 'diplomacy-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}
