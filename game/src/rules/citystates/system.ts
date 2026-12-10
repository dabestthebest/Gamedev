import type { Ruleset } from '#data/ruleset.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { meetVisibleCityStates } from './contact.ts';
import { gateCityStateBuild, maintainCityState } from './economy.ts';
import { envoyEffects, suzerainEffects } from './effects.ts';
import { accrueInfluence, earnEnvoys, removeEliminatedEnvoys, sendEnvoy } from './envoys.ts';
import { levyMilitary, settleLevy } from './levies.ts';
import { endConqueredQuests, issueQuest, onQuestEvent, updateQuests } from './quests.ts';
import { initCityStates } from './setup.ts';
import { updateSuzerain } from './suzerain.ts';

const system = {
  id: 'citystates',
  order: 180,
  commands: { SendEnvoy: sendEnvoy, LevyMilitary: levyMilitary },
  reactions: {
    CivEraEntered(state, { civ, era }, ctx) {
      if (Number(ctx.rules.records[era]?.eraIndex) >= 1)
        earnEnvoys(state, ctx, civ, ctx.rules.constants.CS!.CS_ERA_ENVOYS!, 'era');
      for (const { id } of state.civs) {
        const record = state.cityStates.states[id];
        if (record && Object.hasOwn(record.quests, civ)) issueQuest(state, ctx, id, civ);
      }
    },
    CivEliminated(state, { civ }, ctx) {
      removeEliminatedEnvoys(state, civ);
      for (const { id } of state.civs) {
        if (!state.cityStates.states[id]) continue;
        settleLevy(state, ctx, id, 'eliminated', civ);
        updateSuzerain(state, ctx, id);
      }
    },
    CityTransferred(state, { from, how }, ctx) {
      if (how === 'captured' && state.cityStates.states[from]) endConqueredQuests(state, ctx, from);
    },
    TradeRouteStarted: onQuestEvent,
    TradeRouteChanged: onQuestEvent,
    CampDestroyed: onQuestEvent,
    EurekaTriggered: onQuestEvent,
    TechResearched: onQuestEvent,
    DistrictCompleted: onQuestEvent,
    GreatPersonRecruited: onQuestEvent,
    CityConverted: onQuestEvent,
    WarDeclared(state, _event, ctx) {
      for (const { id, alive } of state.civs) {
        if (!state.cityStates.states[id]) continue;
        settleLevy(state, ctx, id, 'war');
        if (alive) updateQuests(state, ctx, id, false);
      }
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
      state: Parameters<typeof maintainCityState>[0],
      ctx: Parameters<typeof maintainCityState>[1],
    ) {
      for (const { id } of state.civs) meetVisibleCityStates(state, ctx, id);
      accrueInfluence(state, ctx);
      for (const { id, alive } of state.civs) {
        if (!state.cityStates.states[id]) continue;
        settleLevy(state, ctx, id, 'step');
        if (!alive) continue;
        updateQuests(state, ctx, id, true);
        maintainCityState(state, ctx, id);
        updateSuzerain(state, ctx, id);
      }
    },
  },
  effectProviders: [envoyEffects, suzerainEffects],
  itemGates: [gateCityStateBuild],
  blockers: null,
  init: initCityStates,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [typeof envoyEffects, typeof suzerainEffects];
  itemGates: [typeof gateCityStateBuild];
  blockers: null;
  init: typeof initCityStates;
};

export default system;
