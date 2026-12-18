import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';

const system = {
  id: 'memory',
  order: 240,
  commands: {
    SetAIMemory: {
      validate(state, { civ }, ctx) {
        return state.civs[civ]?.isHuman && ctx.options.autoplayCiv !== civ
          ? { ok: false, reason: 'ERR_ENGINE_NOT_YOUR_TURN', params: {} }
          : { ok: true };
      },
      apply(state, { civ, memory }) {
        state.ai[civ] = JSON.parse(JSON.stringify(memory)) as typeof memory;
      },
      legal: () => [],
    },
  },
  reactions: {},
  settle: null,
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
