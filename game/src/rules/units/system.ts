import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem } from '#rules/engine/types.ts';

const system = {
  id: 'units',
  order: 70,
  commands: {},
  deferredCommands: ['SetUnitOrder', 'DisbandUnit', 'Promote', 'UpgradeUnit'],
  reactions: {},
  settle: null,
  invariants: [],
  roundSteps: {
    units(state: GameState) {
      for (const unit of Object.values(state.units)) {
        unit.moves = unit.maxMoves;
        unit.attacksThisTurn = 0;
        unit.movementLocked = false;
      }
    },
  },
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
