import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function proposalSmokeSave(humanGold = 0) {
  const { state, ctx, units } = makeState(['gSg.g.g.g.g.'], {
    rules: loadRuleset(),
    gold: { 0: humanGold, 1: 50 },
    civs: [
      { civType: 'civ.rome', human: true },
      { civType: 'civ.korea' },
      { kind: 'cityState', cityStateType: 'cs.geneva' },
    ],
    units: { S: { owner: 0, type: 'unit.settler' } },
  });
  const found = applyCommand(state, { type: 'FoundCity', civ: 0, unit: units.S! }, ctx);
  if (!found.ok) throw new Error(found.reason);
  addPair(state, pairKey(0, 1)).met = 1;
  addPair(state, pairKey(0, 2)).met = 1;
  state.cityStates.states[2] = {
    type: 'cs.geneva',
    city: null,
    envoys: { 0: 1 },
    suzerain: null,
    quests: {},
    firstMet: 1,
    questEmptied: {},
    directWars: [],
    envoysAtConquest: {},
    levy: null,
    levyReadyTurn: 0,
  };
  const id = state.meta.nextId++;
  state.diplomacy.proposals[id] = {
    id,
    from: 1,
    to: 0,
    turn: 1,
    terms: { kind: 'deal', give: [{ kind: 'gold', amount: 150 }], take: [] },
  };
  return createSave(
    state,
    {
      name: 'Proposal smoke',
      gameId: 'proposal-smoke',
      buildId: 'test',
      playSeconds: 0,
    },
    'quick',
  );
}
