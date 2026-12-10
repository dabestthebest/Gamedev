import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { meetVisibleCityStates } from './contact.ts';
import { gateCityStateBuild, maintainCityStates } from './economy.ts';
import { envoyEffects } from './effects.ts';
import { accrueInfluence, earnEnvoys, removeEliminatedEnvoys, sendEnvoy } from './envoys.ts';
import { issueQuest } from './quests.ts';
import { initCityStates } from './setup.ts';

const system = {
  id: 'citystates',
  order: 180,
  commands: { SendEnvoy: sendEnvoy },
  deferredCommands: ['LevyMilitary'],
  reactions: {
    CivEraEntered(state, { civ, era }, ctx) {
      if (Number(ctx.rules.records[era]?.eraIndex) >= 1)
        earnEnvoys(state, ctx, civ, ctx.rules.constants.CS!.CS_ERA_ENVOYS!, 'era');
    },
    CivEliminated(state, { civ }) {
      removeEliminatedEnvoys(state, civ);
    },
    EffectGranted(state, { target, effect }, ctx) {
      if (
        target.kind === 'civ' &&
        effect.kind === 'grant' &&
        effect.params.what === 'envoys' &&
        typeof effect.params.count === 'number' &&
        Number.isInteger(effect.params.count)
      )
        earnEnvoys(state, ctx, target.civ, effect.params.count, 'greatPerson');
    },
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
      accrueInfluence(state, ctx);
      maintainCityStates(state, ctx);
    },
  },
  effectProviders: [envoyEffects],
  itemGates: [gateCityStateBuild],
  blockers: null,
  init: initCityStates,
} satisfies EngineSystem<Ruleset> & {
  deferredCommands: string[];
  roundSteps: object;
  effectProviders: [typeof envoyEffects];
  itemGates: [typeof gateCityStateBuild];
  blockers: null;
  init: typeof initCityStates;
};

export default system;
