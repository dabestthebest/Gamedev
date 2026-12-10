import type { Ruleset } from '#data/ruleset.ts';
import { finishCityStateLiberation } from '#rules/citystates/conquest.ts';
import type { EffectProvider } from '#rules/effects/types.ts';
import type { EngineSystem } from '#rules/engine/types.ts';
import { allianceEffects } from './alliances.ts';
import {
  applyAttitudeModifier,
  conversionAttitude,
  settledNear,
  updateAttitude,
} from './attitude.ts';
import { addPair, pairKey, settleContact } from './contact.ts';
import { deliverDeals } from './delivery.ts';
import { denounce } from './denounce.ts';
import {
  captureGrievances,
  cityStateGrievances,
  eliminationGrievances,
  razeGrievances,
  warGrievances,
} from './grievances.ts';
import { expireProposals, propose, respondProposal } from './proposals.ts';
import { nearCity } from './promisePreview.ts';
import { breakPromise } from './promises.ts';
import { cancelTreaty } from './treaties.ts';
import { declareWar } from './war.ts';
import {
  closeEliminatedRelations,
  reconcileCityStateWars,
  resetCityStateWars,
} from './warLifecycle.ts';
import { recordWarEvidence } from './warScore.ts';

const system = {
  id: 'diplomacy',
  order: 190,
  commands: {
    DeclareWar: declareWar,
    Propose: propose,
    RespondProposal: respondProposal,
    Denounce: denounce,
    CancelTreaty: cancelTreaty,
  },
  reactions: {
    CivTurnEnded: (state, { civ }, ctx) => expireProposals(state, ctx, civ),
    CityTransferred(state, event, ctx) {
      captureGrievances(state, event, ctx);
      recordWarEvidence(state, event, ctx);
      cityStateGrievances(state, event, ctx);
      if (event.how === 'captured' && state.cityStates.states[event.from]?.city === null)
        resetCityStateWars(state, event.from);
      if (event.how === 'liberated' && state.cityStates.states[event.to]) {
        resetCityStateWars(state, event.to);
        reconcileCityStateWars(state, ctx);
        finishCityStateLiberation(state, event.to, ctx);
      }
      if (event.how === 'liberated' && state.civs[event.to]?.kind === 'major')
        applyAttitudeModifier(state, ctx, event.to, event.from, 'attitude.liberated_city');
    },
    CombatResolved: recordWarEvidence,
    UnitRemoved: recordWarEvidence,
    UnitCaptured: recordWarEvidence,
    Pillaged: recordWarEvidence,
    CityRazed: razeGrievances,
    CivEliminated(state, event, ctx) {
      eliminationGrievances(state, event, ctx);
      closeEliminatedRelations(state, ctx, event.civ);
    },
    WarDeclared: warGrievances,
    SuzerainChanged(state, _event, ctx) {
      reconcileCityStateWars(state, ctx);
    },
    CityFounded(state, { civ, tile }, ctx) {
      settledNear(state, ctx, civ, tile);
      for (const { id, kind, alive } of state.civs)
        if (
          id !== civ &&
          kind === 'major' &&
          alive &&
          nearCity(state, tile, id, ctx.rules.constants.DIP!.SETTLE_NEAR_RANGE!)
        )
          breakPromise(state, ctx, id, civ, 'promise.no_settling');
    },
    CityConverted: conversionAttitude,
    ReligionSpread(state, { civ, city }, ctx) {
      const owner = state.cities[city]?.owner;
      if (owner !== undefined && owner !== civ)
        breakPromise(state, ctx, owner, civ, 'promise.stop_converting');
    },
    CityStateMet(state, { cityState, civ }) {
      addPair(state, pairKey(civ, cityState)).met ??= state.meta.turn;
    },
  },
  settle: settleContact,
  invariants: [],
  roundSteps: { deals: deliverDeals, diplomacy: updateAttitude },
  effectProviders: [allianceEffects],
  itemGates: [],
  blockers: null,
  init: null,
} satisfies EngineSystem<Ruleset> & {
  roundSteps: object;
  effectProviders: [EffectProvider];
  itemGates: [];
  blockers: null;
  init: null;
};

export default system;
