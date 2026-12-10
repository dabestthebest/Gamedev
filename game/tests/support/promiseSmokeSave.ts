import { createSave } from '#host/persistence/save.ts';
import { applyCommand } from '#rules/api.ts';
import { addPair, pairKey } from '#rules/diplomacy/contact.ts';
import { loadRuleset } from '#tools/validate-data.ts';
import { makeState } from './makeState.ts';

export function promiseSmokeSave(jointWar = false) {
  const { state, ctx, units } = makeState(['gSg.g.g.gRg.g.'], {
    rules: loadRuleset(),
    turn: 60,
    civs: [
      { civType: 'civ.korea', human: true },
      { civType: 'civ.rome' },
      { civType: 'civ.aztec' },
    ],
    units: {
      S: { owner: 0, type: 'unit.settler' },
      R: { owner: 1, type: 'unit.settler' },
    },
    activeCiv: 1,
  });
  const found = applyCommand(state, { type: 'FoundCity', civ: 1, unit: units.R! }, ctx);
  if (!found.ok) throw new Error(found.reason);
  state.meta.activeCiv = 0;
  state.meta.phase = 'player';
  for (const [a, b] of [
    [0, 1],
    [0, 2],
    [1, 2],
  ] as const)
    addPair(state, pairKey(a, b)).met = 60;
  state.diplomacy.views['1>0']!.promises.push({
    kind: jointWar ? 'promise.no_war' : 'promise.no_settling',
    made: 59,
    until: 89,
    state: 'active',
  });
  if (jointWar) {
    for (const civ of [0, 2])
      state.tech.civs[civ] = {
        known: ['tech.currency'],
        queue: [],
        progress: {},
        boosted: {},
        overflow: 0,
        futureTechs: 0,
        lifetime: 0,
        lastScience: 0,
      };
    state.ai[2] = {
      focus: null,
      focusTurn: 60,
      posture: 'buildup',
      postureSince: 50,
      postureBeforeDefend: null,
      warTarget: 1,
      plannedWar: null,
      operation: null,
      defensiveWars: [],
      motivation: { 1: 100 },
      cityPlans: {},
      settleTargets: [],
      researchTarget: null,
      timers: {},
      numbers: {},
    };
    state.diplomacy.views['2>1']!.denounced = 50;
    state.diplomacy.views['2>1']!.massingWarned = 50;
    const id = state.meta.nextId++;
    state.diplomacy.proposals[id] = {
      id,
      from: 2,
      to: 0,
      turn: 60,
      terms: { kind: 'jointWar', target: 1, give: [] },
    };
  }
  return createSave(
    state,
    { name: 'Promise smoke', gameId: 'promise-smoke', buildId: 'test', playSeconds: 0 },
    'quick',
  );
}
