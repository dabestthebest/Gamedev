import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';

const system = {
  id: 'districts',
  order: 90,
  commands: {},
  deferredCommands: ['Pillage', 'SetPin'],
  reactions: {
    DistrictCaptured(state, { tile }) {
      const district = state.districts.byTile[tile];
      if (district?.type !== 'dist.encampment' || !district.complete || district.hp !== 0) return;
      district.pillaged = true;
      for (const building of district.buildings) building.pillaged = true;
    },
  },
  settle: null,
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
