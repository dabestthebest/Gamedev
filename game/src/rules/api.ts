import type { Ruleset } from '#data/ruleset.ts';
import type { TileIndex } from '#core/types.ts';
import { amenitySurplus } from '#rules/cities/amenities.ts';
import { buildValue as districtBuildValue } from '#rules/districts/selectors.ts';
import type { AssumedSite } from '#rules/districts/selectors.ts';
import type { DistrictTypeId } from '#rules/state/ids.ts';
import type { City } from '#rules/state/types.ts';
import {
  EFFECT_PROVIDERS,
  ITEM_GATES,
  ROUND_STEPS,
  SYSTEMS,
  SLICE_KEYS,
} from '#rules/_generated/registry.ts';
import type { Command, CommandOf, GameState } from '#rules/_generated/registry.ts';
import { describeDeclaration } from '#rules/diplomacy/warPreview.ts';
import { pairKey } from '#rules/diplomacy/contact.ts';
import { isMet } from '#rules/diplomacy/selectors.ts';
import { wonderReport as reportWonders } from '#rules/cities/reports.ts';
import { religionDashboard as dashboardReligion } from '#rules/religion/dashboard.ts';
import { availableMoments } from '#rules/eras/selectors.ts';
import { greatPeopleDashboard as dashboardGreatPeople } from '#rules/greatpeople/dashboard.ts';
import type { EffectProvider } from '#rules/effects/types.ts';
import { runItemGates } from '#rules/effects/apply.ts';
import { checkCoreInvariants } from '#rules/state/invariants.ts';
import { makeDispatch } from '#rules/engine/dispatch.ts';
import { LOGGED_EVENTS } from '#rules/engine/logged.ts';
import { createContext as createEngineContext } from '#rules/engine/transaction.ts';
import type { ApplyResult, EngineSystem, RulesContext } from '#rules/engine/types.ts';
import { processRound } from '#rules/turn/order.ts';
import { nextTurnSeat } from '#rules/turn/system.ts';
import { computeVisible } from '#rules/visibility/sight.ts';

export { canonicalJson, hashState } from '#core/hash.ts';
export { createDerivedCache } from '#rules/engine/transaction.ts';
export type { Command, GameEvent, GameState } from '#rules/_generated/registry.ts';
export type { GameSetup, GameSetupInput } from '#rules/state/types.ts';
export type { AssumedSite } from '#rules/districts/selectors.ts';
export type { DistrictTypeId, WonderId } from '#rules/state/ids.ts';
export { CURRENT_SCHEMA_VERSION } from '#rules/state/version.ts';
export { createGame } from '#rules/setup.ts';
export { getBlockers } from '#rules/turn/system.ts';
export { replayCitiesAt, replayOwnersAt } from '#rules/victory/history.ts';
export {
  requiredCapitals,
  missingCapitals,
  spaceStatus,
  victoryProgress,
} from '#rules/victory/progress.ts';
export { endGameSummary, score } from '#rules/victory/score.ts';
export { difficultyRow } from '#rules/victory/selectors.ts';
export { freeCityOffers } from '#rules/loyalty/pressure.ts';
export {
  captureLoyaltyPreview,
  foundingLoyalty,
  freeCityJoinPreview,
  freeCityStatus,
  loyaltyLens,
  loyaltyOf,
  pressureDetails,
} from '#rules/loyalty/selectors.ts';
export { pressureBreakdown } from '#rules/religion/pressure.ts';
export { foundedReligion, stateReligion } from '#rules/religion/founding.ts';
export { missionaryAttrition, spreadPreview } from '#rules/religion/missionaries.ts';

export function religionDashboard(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: number,
) {
  const conversion = greatPeopleDashboard(state, ctx, viewer).rows.reduce(
    (sum, { faithPerTurn }) => sum + faithPerTurn,
    0,
  );
  return dashboardReligion(
    state,
    ctx,
    viewer,
    (id) => id === viewer || state.diplomacy.pairs[pairKey(viewer, id)]?.met != null,
    (command) => validateCommand(state, command, ctx),
    conversion,
  );
}
export { cityStateBonuses } from '#rules/citystates/bonuses.ts';
export { heldEnvoysBeforeConquest, peaceAnswer, warTargets } from '#rules/citystates/diplomacy.ts';
export { envoyTiers, influenceRate, turnsToNextEnvoy } from '#rules/citystates/envoys.ts';
export { levyPrice } from '#rules/citystates/levies.ts';
export { suzerainMargin, suzerainOf } from '#rules/citystates/suzerain.ts';
export { tradeCapacity, tradeCapacityBreakdown } from '#rules/trade/capacity.ts';
export { routeDiagnostics } from '#rules/trade/diagnostics.ts';
export { routeOptions } from '#rules/trade/selectors.ts';
export { partnerTradeGold, routeYields } from '#rules/trade/yields.ts';
export { eraConstant } from '#rules/eras/ages.ts';
export { eraTurnNotices } from '#rules/eras/notices.ts';
export { civEra } from '#rules/tech/selectors.ts';
export {
  ageLoyaltyPct,
  eraScoreBreakdown,
  eraTimeline,
  eraTurnsLeft,
  lifetimeEraScore,
  projectedAge,
  thresholdBreakdown,
} from '#rules/eras/selectors.ts';

export function greatPeopleDashboard(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: number,
) {
  return dashboardGreatPeople(
    state,
    ctx,
    viewer,
    (id) => id === viewer || state.diplomacy.pairs[pairKey(viewer, id)]?.met != null,
  );
}

export function wonderReport(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  viewer: number,
) {
  return reportWonders(state, ctx, viewer, (id) => isMet(state, viewer, id));
}

export function publicAvailableMoments(...args: Parameters<typeof availableMoments>) {
  return availableMoments(...args).filter(({ limit }) => limit !== 'first');
}
export { stepCost } from '#rules/movement/selectors.ts';
export { reachable, reachablePaths } from '#rules/movement/move.ts';
export { atWar } from '#rules/movement/zoc.ts';
export { computeVisible, lineOfSight } from '#rules/visibility/sight.ts';
export { referenceUnitRoute } from '#rules/movement/referenceRoute.ts';
export {
  fogState,
  isExplored,
  isVisible,
  seenTile,
  visibleTiles,
} from '#rules/visibility/selectors.ts';
export { siteValue, tileYield } from '#rules/tiles/selectors.ts';
export { isSource, runningDeals } from '#rules/tiles/resources.ts';
export { resourceVisible } from '#rules/tech/selectors.ts';
export { areaBuildingEffects, buildingTarget } from '#rules/districts/buildings.ts';
export {
  adjacency,
  adjacencyDelta,
  baseDistrictType,
  districtActive,
  districtAvailable,
  districtCapacity,
  districtCost,
  districtPlacements,
  siteScore,
  tileLoss,
} from '#rules/districts/selectors.ts';
export { repairCost, repairItems } from '#rules/districts/repair.ts';
export { districtEra, districtPlacement } from '#rules/districts/sites.ts';
export { wonderPlacements } from '#rules/wonders/selectors.ts';
export function buildValue(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  city: City,
  type: DistrictTypeId,
  tile: TileIndex,
  assumed: readonly AssumedSite[],
  weightPct: number,
  known?: (tile: TileIndex) => boolean,
) {
  return districtBuildValue(
    state,
    ctx,
    city,
    type,
    tile,
    assumed,
    weightPct,
    amenitySurplus(state, ctx, city),
    known,
  );
}
export { canBuildImprovement } from '#rules/tiles/improvements.ts';
export { isWater } from '#rules/map/selectors.ts';
export { chopAmount, chopBase } from '#rules/tiles/improvements.ts';
export {
  aqueductHousing,
  cityHousing,
  cityYields,
  growthState,
  housingMultiplier,
  waterHousing,
} from '#rules/cities/economy.ts';
export { amenities, amenitySurplus, warWearinessAmenityLoss } from '#rules/cities/amenities.ts';
export { specialistOptions } from '#rules/cities/specialists.ts';
export { goldBalance } from '#rules/cities/treasury.ts';
export {
  cityReport,
  goldReport,
  reportDeals,
  reportUpgrades,
  resourceReport,
} from '#rules/cities/reports.ts';
export { projectActive, projectProduction } from '#rules/districts/projects.ts';
export { evaluate as cityGarrisoned } from '#rules/effects/conditions/city.garrisoned.ts';
export { nextTurnSeat } from '#rules/turn/system.ts';
export {
  faithPrice,
  goldPrice,
  itemProduction,
  productionRemaining,
  unitProductionCost,
  wonderTurns,
} from '#rules/cities/production.ts';
export { religiousPrice } from '#rules/cities/religiousPrice.ts';
export { campGold } from '#rules/world/rewards.ts';
export { canStillGetProphet } from '#rules/greatpeople/selectors.ts';
export { patronagePrice } from '#rules/greatpeople/recruitment.ts';
export { prophetCost } from '#rules/religion/prophets.ts';
export { tilePrice } from '#rules/cities/borders.ts';
export { foundingPreview } from '#rules/cities/founding.ts';
export { empireCulture, policyDeferredOwners } from '#rules/culture/policies.ts';
export {
  canAdopt,
  cultureIncome,
  cultureVictoryProgress,
  greatWorkSlotFor,
  greatWorksIn,
  policyCost,
  policyStates,
  slotsIn,
  turnsToNextPolicy,
} from '#rules/culture/selectors.ts';
export { availableResearch, researchCost, researchPath } from '#rules/tech/selectors.ts';
export { predict, siegeCityStrength } from '#rules/combat/land.ts';
export { damage as combatDamage, unitDefender, woundPenalty } from '#rules/combat/math.ts';
export {
  allianceLevel,
  attitude,
  attitudeHistory,
  closeToVictoryStage,
  cooldowns,
  isMet,
  isUntrustworthy,
  massingWarned,
  relationship,
  treaties,
  warRecord,
} from '#rules/diplomacy/selectors.ts';
export { agendaStance } from '#rules/diplomacy/agendas.ts';
export { wouldAccept } from '#rules/diplomacy/proposals.ts';
export { dealValue } from '#rules/diplomacy/dealValue.ts';
export { dealSuggest } from '#rules/diplomacy/dealSuggest.ts';
export { peaceSuggest } from '#rules/diplomacy/peaceValue.ts';
export { warScore } from '#rules/diplomacy/warScore.ts';
export { promiseBreaks } from '#rules/diplomacy/promisePreview.ts';
export { tradableItems } from '#rules/diplomacy/tradableItems.ts';
export { canPlunderTrader } from '#rules/trade/lifecycle.ts';
export { traderRange } from '#rules/trade/paths.ts';
export { spawn as unitSpawnTile, unitSlot } from '#rules/units/placement.ts';
export { supplyStatus } from '#rules/units/supply.ts';
export { militaryPower } from '#rules/units/selectors.ts';
export { villageOfferPreview } from '#rules/world/villages.ts';

const systems: readonly EngineSystem<Ruleset>[] = SYSTEMS;

export function createContext<R>(rules: R, options?: RulesContext<R>['options']): RulesContext<R> {
  const providers: readonly EffectProvider<R>[] = EFFECT_PROVIDERS;
  return {
    ...createEngineContext(rules, options),
    providedEffects: (state, ctx, target) =>
      providers.flatMap((provide) => provide(state, ctx, target)),
    itemGate: (...args) => runItemGates(ITEM_GATES, ...args),
  };
}

export function checkInvariants(state: Readonly<GameState>, ctx: RulesContext<Ruleset>) {
  return [
    ...checkCoreInvariants(state, { sliceKeys: SLICE_KEYS }),
    ...systems.flatMap((system) => system.invariants.flatMap((check) => check(state, ctx))),
  ];
}

export function rebuildVisibility(state: Readonly<GameState>, ctx: RulesContext<Ruleset>) {
  ctx.cache.visible.clear();
  for (const { id } of state.civs) ctx.cache.visible.set(id, computeVisible(state, ctx, id));
  ctx.cache.rev++;
}

const dispatch = makeDispatch(systems, {
  logged: LOGGED_EVENTS,
  depthMax: 8,
  check(state, ctx) {
    const failures = checkInvariants(state, ctx);
    if (failures.length) throw new Error(failures.map(({ message }) => message).join('; '));
  },
});

export const { validateCommand, legalCommands } = dispatch;

export function applyCommand(
  state: GameState,
  cmd: Command,
  ctx: RulesContext<Ruleset>,
): ApplyResult {
  const endRound = cmd.type === 'EndTurn' && !nextTurnSeat(state, cmd.civ);
  const resumeStep = cmd.type === 'ContinueAfterVictory' ? state.victory.resume?.nextStep : null;
  const result = dispatch.applyCommand(state, cmd, ctx);
  if (!result.ok) return result;
  if (resumeStep != null)
    return {
      ok: true,
      events: [...result.events, ...processRound(state, ctx, systems, ROUND_STEPS, {}, resumeStep)],
    };
  if (state.meta.phase === 'ended' && !result.events.some(({ type }) => type === 'GameEnded'))
    return result;
  if (state.meta.phase === 'ended')
    return {
      ok: true,
      events: [...result.events, ...processRound(state, ctx, systems, ROUND_STEPS, {})],
    };
  if (!endRound && state.civs[state.meta.activeCiv]?.alive !== false) return result;
  const next = !endRound && nextTurnSeat(state, state.meta.activeCiv);
  if (next) {
    state.meta.activeCiv = next.id;
    state.meta.phase = next.isHuman ? 'player' : 'ai';
    return result;
  }
  return {
    ok: true,
    events: [...result.events, ...processRound(state, ctx, systems, ROUND_STEPS, {})],
  };
}

export function warPreview(
  state: Readonly<GameState>,
  ctx: RulesContext<Ruleset>,
  command: CommandOf<'DeclareWar'>,
) {
  const validation = validateCommand(state, command, ctx);
  if (!validation.ok) return validation;
  const forecast = JSON.parse(JSON.stringify(state)) as GameState;
  const previewContext = {
    ...ctx,
    cache: {
      rev: ctx.cache.rev,
      visible: new Map([...ctx.cache.visible].map(([id, tiles]) => [id, new Set(tiles)])),
    },
  };
  const result = applyCommand(forecast, command, previewContext);
  if (!result.ok) return result;
  return {
    ok: true as const,
    consequences: describeDeclaration(state, forecast, ctx.rules, command, result.events)!,
  };
}
