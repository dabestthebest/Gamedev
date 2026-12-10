import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { settledNear, updateAttitude } from './attitude.ts';
import { addPair, pairKey, settleContact } from './contact.ts';

const system = {
  id: 'diplomacy',
  order: 190,
  commands: {},
  deferredCommands: ['Propose', 'RespondProposal', 'DeclareWar', 'Denounce', 'CancelTreaty'],
  reactions: {
    CityFounded(state, { civ, tile }, ctx) {
      settledNear(state, ctx, civ, tile);
    },
    CityStateMet(state, { cityState, civ }) {
      addPair(state, pairKey(civ, cityState)).met ??= state.meta.turn;
    },
  },
  settle: settleContact,
  invariants: [],
  roundSteps: { diplomacy: updateAttitude },
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;
