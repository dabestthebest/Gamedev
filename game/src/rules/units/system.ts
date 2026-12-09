import type { Ruleset } from '#data/ruleset.ts';
import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';
import { maxMovement } from '#rules/movement/naval.ts';
import { healUnits } from './healing.ts';
import { promote } from './promotions.ts';
import { shortages } from './supply.ts';
import { upgradeUnit } from './upgrades.ts';

const system = {
  id: 'units',
  order: 70,
  commands: { Promote: promote, UpgradeUnit: upgradeUnit },
  deferredCommands: ['SetUnitOrder', 'DisbandUnit'],
  reactions: {},
  settle: null,
  invariants: [],
  roundSteps: {
    units(state: GameState, ctx: RulesContext<Ruleset>) {
      healUnits(state, ctx);
      for (const civ of state.civs) {
        for (const { resource, unsupplied } of shortages(state, ctx, civ.id))
          ctx.emit(
            { type: 'ResourceShortage', civ: civ.id, resource, missingSlots: unsupplied.length },
            { tiles: [], civs: [civ.id], global: false },
          );
      }
      for (const unit of Object.values(state.units)) {
        unit.maxMoves = maxMovement(state, ctx, unit);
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
