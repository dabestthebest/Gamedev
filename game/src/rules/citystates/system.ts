import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { meetVisibleCityStates } from './contact.ts';
import { gateCityStateBuild, maintainCityStates } from './economy.ts';
import { issueQuest } from './quests.ts';
import { initCityStates } from './setup.ts';

const system = {
  id: 'citystates',
  order: 180,
  commands: {},
  deferredCommands: ['SendEnvoy', 'LevyMilitary'],
  reactions: {
    CityStateMet(state, { cityState, civ }, ctx) {
      issueQuest(state, ctx, cityState, civ);
    },
    TilesRevealed(state, { civ }, ctx) {
      meetVisibleCityStates(state, ctx, civ);
    },
  },
  settle: null,
  invariants: [],
  roundSteps: {
    cityStates(
      state: Parameters<typeof maintainCityStates>[0],
      ctx: Parameters<typeof maintainCityStates>[1],
    ) {
      for (const { id } of state.civs) meetVisibleCityStates(state, ctx, id);
      maintainCityStates(state, ctx);
    },
  },
  effectProviders: [],
  itemGates: [gateCityStateBuild],
  blockers: null,
  init: initCityStates,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [];
  itemGates: [typeof gateCityStateBuild];
  blockers: null;
  init: typeof initCityStates;
};

export default system;
