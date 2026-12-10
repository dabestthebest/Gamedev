import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { moveUnit, swapUnits } from './move.ts';
import { relocateIllegalUnits } from './relocation.ts';

const system = {
  id: 'movement',
  order: 60,
  commands: { MoveUnit: moveUnit, SwapUnits: swapUnits },
  reactions: {},
  settle(state, ctx, pass) {
    relocateIllegalUnits(state, ctx, pass.relocate);
  },
  invariants: [],
  roundSteps: {},
  effectProviders: [],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;
