import type { GameState } from '#rules/_generated/registry.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import type { RulesContext } from '#rules/engine/types.ts';
import { resolveEnd } from './domination.ts';
import { checkElimination } from './elimination.ts';

const system = {
  id: 'victory',
  order: 220,
  commands: {},
  roundSteps: {
    victory(state: GameState, ctx: RulesContext) {
      let humanEliminated = false;
      for (const { id, isHuman } of state.civs)
        humanEliminated = (checkElimination(state, ctx, id, null) && isHuman) || humanEliminated;
      resolveEnd(state, ctx, humanEliminated);
    },
  },
  reactions: {
    CityTransferred(state, { from, to }, ctx) {
      const eliminated = checkElimination(state, ctx, from, to);
      resolveEnd(state, ctx, eliminated && !!state.civs[from]?.isHuman);
    },
    CityRemoved(state, { owner }, ctx) {
      if (checkElimination(state, ctx, owner, null))
        resolveEnd(state, ctx, !!state.civs[owner]?.isHuman);
    },
    UnitRemoved(state, { owner, by, unitType }, ctx) {
      if (checkElimination(state, ctx, owner, unitType === 'unit.settler' ? by : null))
        resolveEnd(state, ctx, !!state.civs[owner]?.isHuman);
    },
    UnitCaptured(state, { unit, from, to }, ctx) {
      if (
        checkElimination(state, ctx, from, state.units[unit]?.type === 'unit.settler' ? to : null)
      )
        resolveEnd(state, ctx, !!state.civs[from]?.isHuman);
    },
    MomentEarned(state, { turn, civ, era, moment, score, tile, subject }) {
      state.history.moments.push({ turn, civ, era, moment, score, tile, subject });
    },
  },
  settle: null,
  invariants: [],
  itemGates: [],
  effectProviders: [],
  blockers: null,
  init: null,
} satisfies EngineSystem & {
  init: null;
  roundSteps: object;
  itemGates: [];
  effectProviders: [];
  blockers: null;
};

export default system;
