import type { EngineSystem } from '#rules/engine/types.ts';

const system = {
  id: 'victory',
  order: 220,
  commands: {},
  roundSteps: {},
  reactions: {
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
