import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import type { PairKey } from '#rules/state/ids.ts';

const addPair = (state: GameState, key: PairKey) =>
  (state.diplomacy.pairs[key] ??= {
    met: null,
    status: 'peace',
    war: null,
    peaceTreatyUntil: null,
    lastPeaceTurn: null,
    friendship: null,
    defensivePact: null,
    alliance: null,
    treatyEndedTurn: null,
    treatyEndedBy: null,
  });

const system = {
  id: 'diplomacy',
  order: 190,
  commands: {},
  deferredCommands: ['Propose', 'RespondProposal', 'DeclareWar', 'Denounce', 'CancelTreaty'],
  reactions: {
    CityStateMet(state, { cityState, civ }) {
      const key = `${Math.min(civ, cityState)}:${Math.max(civ, cityState)}` as const;
      addPair(state, key).met ??= state.meta.turn;
    },
  },
  settle(state) {
    for (const { id, kind } of state.civs) {
      if (kind !== 'major') continue;
      for (const other of state.civs) {
        if (other.kind === 'cityState') addPair(state, `${id}:${other.id}`);
      }
    }
  },
  invariants: [],
  roundSteps: {},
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
