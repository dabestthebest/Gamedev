import type { Ruleset } from '#data/ruleset.ts';
import {
  applyCommand,
  availableResearch,
  createContext,
  getBlockers,
  rebuildVisibility,
  wouldAccept,
} from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import { automateUnits, recruitScouts } from './automation.ts';
import { planBarbarians } from './barbarians.ts';
import { resolveCaptures } from './capture.ts';
import { debugMaps, finishDebug } from './debug.ts';
import type { AIDebugInfo } from './debug.ts';
import { cityPlanTypes, planCity } from './cityPlan.ts';
import {
  defendCityState,
  planCityStateDiplomacy,
  planCityStateLevies,
  planCityStateProduction,
  strikeWithFreeCities,
} from './cityStates.ts';
import {
  manageCity,
  planCityProduction,
  planLoyaltyAmenities,
  purchaseBudget,
} from './civicEconomy.ts';
import { chooseAIDedication } from './dedications.ts';
import { planDeals } from './diplomacyDeals.ts';
import { planTreaties, updateDenial } from './diplomacyStrategy.ts';
import { reviewFocus } from './focus.ts';
import { recruitGreatPeople, useGreatPeople } from './greatPeople.ts';
import { moveLanding, planLanding } from './landing.ts';
import { buyLoyaltyPriorities, moveLoyaltyGarrisons, protectLoyaltyGarrisons } from './loyalty.ts';
import { positionNavy, recruitNavy, sawHostileShip } from './naval.ts';
import { scoutOperation } from './operationScout.ts';
import { moveLandOperation, planLandOperation } from './operations.ts';
import { initialMemory, planPosture, warAction } from './posture.ts';
import { moveMissionaries, spendFaith } from './religion.ts';
import { aiView } from './view.ts';
import { settlePlanner } from './settle.ts';
import { attackWithTactics, planCamp, positionWithTactics } from './tactics.ts';
import { adoptPolicies, manageUnits, spendCharges, wantedBuilders } from './unitManagement.ts';

export { planCity };
export { debugTurn } from './debug.ts';
export type { AIDebugInfo } from './debug.ts';

function collector(
  state: GameState,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  debug?: AIDebugInfo,
) {
  const commands: Command[] = [];
  function refuses(command: Command, context: typeof ctx, copy: GameState) {
    const result = applyCommand(copy, command, context);
    if (result.ok) return false;
    debug?.log.push({ command, reason: result.reason });
    return true;
  }
  function attempt(command: Command | undefined) {
    if (!command || refuses(command, ctx, state)) return false;
    commands.push(command);
    return true;
  }
  function batch(actions: Command[]) {
    if (actions.length > 1) {
      const copy = JSON.parse(JSON.stringify(state)) as GameState;
      const scratch = createContext(ctx.rules, ctx.options);
      rebuildVisibility(copy, scratch);
      if (actions.some((action) => refuses(action, scratch, copy))) return;
    }
    actions.forEach(attempt);
  }
  return { commands, attempt, batch };
}

export function planAutomation(
  state: GameState,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
) {
  const { commands, attempt, batch } = collector(state, ctx);
  automateUnits(() => aiView(state, civ, ctx), civ, true, attempt, batch);
  return commands;
}

export function planCivTurn(
  state: GameState,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
  debug?: AIDebugInfo,
) {
  const { commands, attempt: dispatch, batch } = collector(state, ctx, debug);
  let strategyMemory = state.ai[civ];
  const view = () => aiView(state, civ, ctx, strategyMemory);
  let war: Command | undefined;
  let recruits: Command[] = [];
  let dealBudget = 0;
  const autoplay = state.civs[civ]?.isHuman && ctx.options.autoplayCiv === civ;
  const majorAI = state.civs[civ]?.kind === 'major' && (!state.civs[civ]?.isHuman || autoplay);
  const guarded =
    majorAI && ctx.rules.constants.LOY
      ? protectLoyaltyGarrisons(state, ctx, civ, view().loyaltyWarnings(), dispatch)
      : dispatch;
  const attempt = (command: Command | undefined) => !!command && guarded(command);
  const chooseReward = () => attempt(view().villageChoice());
  const chooseDedication = () => attempt(chooseAIDedication(state, ctx, civ, view().legal()));
  const chooseFaith = () => {
    attempt(view().pantheonChoice());
    attempt(view().religionChoice());
  };
  const answerProposals = () => {
    for (const proposal of Object.values(state.diplomacy.proposals)) {
      if (proposal.to !== civ) continue;
      const { accept } = wouldAccept(state, ctx, proposal.from, civ, proposal.terms);
      const command = { type: 'RespondProposal', civ, proposal: proposal.id, accept } as const;
      if (!attempt(command) && accept) attempt({ ...command, accept: false });
    }
  };
  const pendingDecisions = () => {
    resolveCaptures(state, ctx, civ, view(), attempt);
    chooseReward();
    for (const blocker of getBlockers(state, civ, ctx))
      if (blocker.kind === 'freeCityOffer')
        attempt({ type: 'AnswerFreeCity', civ, city: blocker.city!, accept: true });
    if (state.eras.civs[civ]?.dedicationChoice) chooseDedication();
  };
  if (autoplay) {
    pendingDecisions();
    chooseFaith();
    answerProposals();
  } else if (majorAI) resolveCaptures(state, ctx, civ, view(), attempt);
  const initial = view();
  if (debug)
    debugMaps(debug, initial, state.map.tiles, !!majorAI && !!ctx.rules.constants.AIPLANNING);
  const chooseResearch = () => {
    const choice = view()
      .legal()
      .find((command) => command.type === 'SetResearch');
    if (choice) return attempt(choice);
    const target = autoplay && availableResearch(state, ctx.rules, civ)[0];
    return target && attempt({ type: 'SetResearch', civ, queue: [target] });
  };
  if (majorAI && ctx.rules.aiProfiles && ctx.rules.constants.AIPLANNING) {
    const strategy = initial.strategy();
    const stored = initial.memory ?? initialMemory(initial.turn);
    const memory = { ...stored, numbers: { ...stored.numbers }, timers: { ...stored.timers } };
    if (ctx.rules.constants.AIWORLD)
      for (const { target, until } of initial.diplomacy().refusedDemands())
        if (until > initial.turn) memory.timers[`refusedDemand.${target}`] = until;
    if (strategy.profile)
      reviewFocus(
        memory,
        strategy.profile,
        strategy.tuning,
        {
          ...strategy,
          techs: strategy.techs.length,
        },
        debug &&
          ((scores) => {
            debug.strategy.scores = scores;
          }),
      );
    if (ctx.rules.constants.AIWORLD) updateDenial(strategy, initial, memory);
    const motivationDetails = debug && {};
    planPosture(strategy, memory, motivationDetails);
    if (debug) debug.strategy.motivationDetails = motivationDetails;
    let gathered = false;
    const onGathered = () => {
      gathered = true;
    };
    if (ctx.rules.constants.AIOPERATIONS) {
      const observeSiege =
        debug &&
        ((siege: unknown) => {
          debug.operation = { siege };
        });
      recruits = planLandOperation(
        state,
        ctx,
        civ,
        memory,
        initial.management.era(),
        initial,
        onGathered,
        observeSiege,
      );
      if (memory.operation?.kind === 'landing')
        recruits = planLanding(
          state,
          ctx,
          civ,
          memory,
          aiView(state, civ, ctx, memory),
          onGathered,
          observeSiege,
        );
    }
    war = warAction(strategy, memory, initial.memory);
    if (war?.type === 'Denounce') war = undefined;
    strategyMemory = memory;
    if (ctx.rules.constants.AIWORLD) {
      const jointDeclaration = gathered
        ? warAction(strategy, memory, initial.memory, true)
        : undefined;
      const result = planTreaties(
        initial,
        strategy,
        memory,
        attempt,
        jointDeclaration?.type === 'DeclareWar' ? jointDeclaration : undefined,
        ctx.rules.constants.AIWORLD.AI_PROPOSALS_PER_TURN!,
      );
      if (result.jointWar) {
        if (
          jointDeclaration?.type === 'DeclareWar' &&
          memory.numbers.denialTarget === jointDeclaration.target &&
          view().treatyPlanning().war(jointDeclaration.target)
        )
          memory.numbers[`denialWar.${jointDeclaration.target}`] = 1;
        war = undefined;
      }
      dealBudget = result.budget;
    }
  }
  const prepared = view();
  if (initial.raids) planBarbarians(civ, view, attempt);
  if (state.civs[civ]?.kind === 'cityState') {
    defendCityState(civ, view, attempt);
    planCityStateProduction(state, civ, ctx, attempt);
  }
  if (state.civs[civ]?.kind === 'freeCities') strikeWithFreeCities(initial, attempt);
  const settleTargets: number[] = [];
  const numbers = Object.fromEntries(
    Object.entries(prepared.memory?.numbers ?? {}).filter(
      ([key]) => !key.startsWith('settleTarget.'),
    ),
  );
  const cityPlans = { ...prepared.memory?.cityPlans };
  const timers = { ...prepared.memory?.timers };
  if (view().major) {
    if (majorAI && ctx.rules.constants.AIWORLD && ctx.rules.constants.CS)
      planCityStateDiplomacy(civ, view, attempt);
    if (!autoplay) {
      if (state.eras.civs[civ]?.dedicationChoice)
        attempt(chooseAIDedication(state, ctx, civ, initial.legal()));
      chooseReward();
      chooseFaith();
    }
    const religionAI = majorAI && !!ctx.rules.constants.AIWORLD && !!ctx.rules.constants.REL;
    if (!religionAI) attempt(view().religionChoice(true));
    for (const { id } of initial.settlers) {
      const current = view();
      const plan = settlePlanner(
        state,
        civ,
        ctx,
        current.explored,
        current.allowsSettlement,
        debug?.settle.sites,
      )(id, settleTargets, current.legal());
      if (!plan) continue;
      if (!current.cities.length) numbers.capitalSiteScore = Math.trunc(plan.value / 40);
      if (attempt(plan.move)) chooseReward();
      if (state.units[id]?.tile === plan.tile)
        attempt(
          view()
            .legal()
            .find(
              (command) =>
                command.type === 'FoundCity' &&
                command.unit === id &&
                view().keepsPromises(command),
            ),
        );
      if (state.units[id]) {
        settleTargets.push(plan.tile);
        numbers[`settleTarget.${id}`] = plan.tile;
      }
    }
    if (debug) debug.research = availableResearch(state, ctx.rules, civ).slice(0, 5);
    if (!view().research.length) chooseResearch();
    adoptPolicies(view, attempt);
    if (religionAI) spendFaith(civ, view, numbers, attempt);
    const { cities, turn, explored } = view();
    for (const id of Object.keys(cityPlans).map(Number)) {
      if (state.cities[id]?.owner === civ) continue;
      delete cityPlans[id];
      delete timers[`plan.${id}`];
      delete numbers[`plan.tiles.${id}`];
      delete numbers[`plan.types.${id}`];
      delete numbers[`plan.acquired.${id}`];
    }
    for (const city of cities) {
      const key = `plan.${city.id}`;
      const tiles = state.map.tiles.filter(({ city: id }) => id === city.id).length;
      const available = new Set<string>(cityPlanTypes(state, ctx, city));
      const types = (ctx.rules.order.dist ?? []).reduce(
        (mask, id) => mask * 2 + Number(available.has(id)),
        0,
      );
      const acquired = numbers[`plan.acquired.${city.id}`] !== city.acquired.turn;
      const changes = numbers[`plan.types.${city.id}`] !== types || acquired;
      const claims = numbers[`plan.tiles.${city.id}`] !== tiles;
      const elapsed = turn - (timers[key] ?? turn);
      if (
        cityPlans[city.id] &&
        prepared.memory?.focus === initial.memory?.focus &&
        !changes &&
        (!claims || elapsed < (ctx.rules.constants.AI?.AI_PLAN_REFRESH_TURNS ?? 5))
      )
        continue;
      const entries = planCity(state, ctx, city, {
        focus: prepared.memory?.focus ?? null,
        explored,
        otherPlans: cityPlans,
        ...(acquired ? {} : { previous: cityPlans[city.id] }),
        ...(debug && {
          observe: (entries) => {
            debug.planScores[city.id] = entries;
          },
        }),
      });
      cityPlans[city.id] = Object.fromEntries(entries.map(({ tile, kind }) => [tile, kind]));
      timers[key] = turn;
      numbers[`plan.tiles.${city.id}`] = tiles;
      numbers[`plan.types.${city.id}`] = types;
      numbers[`plan.acquired.${city.id}`] = city.acquired.turn;
    }
    const focus = prepared.memory?.focus ?? null;
    for (const city of cities) manageCity(state, ctx, city, focus, attempt);
    if (strategyMemory && ctx.rules.constants.AIOPERATIONS) {
      if (sawHostileShip(view())) numbers['naval.hostileSeen'] = 1;
      recruitNavy(state, ctx, civ, view, attempt);
    }
    const purchase = purchaseBudget(ctx.rules, attempt);
    if (majorAI && ctx.rules.constants.LOY) buyLoyaltyPriorities(state, ctx, view(), purchase);
    if (strategyMemory && dealBudget)
      planDeals(civ, view, { numbers: strategyMemory.numbers, timers }, (proposal) => {
        if (!dealBudget || !attempt(proposal)) return false;
        dealBudget--;
        return true;
      });
    manageUnits(view, civ, attempt, purchase);
    if (majorAI && ctx.rules.constants.LOY)
      planLoyaltyAmenities(
        state,
        ctx,
        cities,
        view().loyaltyWarnings(),
        cityPlans,
        focus,
        attempt,
        purchase,
      );
    for (const command of recruits)
      if (command.type === 'SetQueue' && !state.cities[command.city]?.queue.length)
        attempt(command);
    recruitScouts(view(), attempt);
    if (majorAI && ctx.rules.constants.AIWORLD) recruitGreatPeople(civ, view, attempt, purchase);
    planCityProduction(
      state,
      ctx,
      cities,
      cityPlans,
      focus,
      attempt,
      wantedBuilders(view(), civ, cityPlans),
      purchase,
      majorAI && ctx.rules.constants.AIWORLD && ctx.rules.constants.CS
        ? () => planCityStateLevies(civ, view, purchase)
        : undefined,
      prepared.memory?.warTarget != null,
      view(),
      debug?.production,
    );
    spendCharges(view(), civ, cityPlans, attempt);
    const tactical = !!strategyMemory && !!ctx.rules.constants.AIOPERATIONS;
    if (strategyMemory && tactical) {
      if (attempt(scoutOperation(state, ctx, civ, strategyMemory, view()))) chooseReward();
      for (const key of ['operation.scout', 'operation.scoutViewpoint', 'operation.scoutTarget']) {
        const value = strategyMemory.numbers[key];
        if (value === undefined) delete numbers[key];
        else numbers[key] = value;
      }
    }
    const camp = tactical
      ? planCamp(state, ctx, civ, view(), numbers, debug?.tactics)
      : new Map<number, number>();
    const acted = tactical
      ? attackWithTactics(state, ctx, civ, view(), attempt, debug?.tactics)
      : new Set<number>();
    if (strategyMemory && ctx.rules.constants.AIOPERATIONS) {
      positionNavy(state, ctx, civ, view, acted, attempt);
    }
    automateUnits(view, civ, false, attempt, batch, chooseReward, acted);
    if (strategyMemory && ctx.rules.constants.AIOPERATIONS) {
      moveLandOperation(state, ctx, civ, { ...strategyMemory, numbers }, attempt);
      moveLanding(state, ctx, civ, { ...strategyMemory, numbers }, attempt);
    }
    if (majorAI && ctx.rules.constants.LOY)
      for (const unit of moveLoyaltyGarrisons(state, ctx, civ, view, attempt)) acted.add(unit);
    if (majorAI && ctx.rules.constants.AIWORLD) useGreatPeople(civ, view, attempt);
    if (religionAI) moveMissionaries(civ, view, numbers, attempt);
    if (tactical)
      positionWithTactics(state, ctx, civ, view(), numbers, camp, acted, attempt, debug?.tactics);
    if (majorAI && !autoplay) resolveCaptures(state, ctx, civ, view(), attempt);
    if (
      numbers.campTarget !== undefined &&
      !view()
        .automation.knownCamps()
        .some(({ tile }) => tile === numbers.campTarget)
    )
      delete numbers.campTarget;
    if (!autoplay) {
      chooseReward();
      chooseFaith();
    }
  }
  if (autoplay) {
    let before: number;
    do {
      before = commands.length;
      pendingDecisions();
      const current = view();
      if (!current.research.length) chooseResearch();
      const remaining = current.cities.filter(({ queue }) => !queue.length);
      if (remaining.length)
        planCityProduction(
          state,
          ctx,
          remaining,
          cityPlans,
          current.memory?.focus ?? null,
          attempt,
        );
      chooseFaith();
      answerProposals();
      for (const blocker of getBlockers(state, civ, ctx))
        if (blocker.kind === 'unitsNeedOrders')
          attempt({ type: 'SetUnitOrder', civ, unit: blocker.unit!, order: 'skip' });
    } while (commands.length !== before && getBlockers(state, civ, ctx).length);
  }
  const current = view();
  const memory = {
    ...(current.memory ?? initialMemory(current.turn)),
    researchTarget: current.research[0] ?? null,
    settleTargets,
    cityPlans,
    timers,
    numbers,
  };
  if (debug) finishDebug(debug, memory, current, ctx.rules);
  if (state.meta.phase === 'ended') return commands;
  if (
    attempt({ type: 'SetAIMemory', civ, memory }) &&
    (!war || view().keepsPromises(war)) &&
    attempt(war) &&
    war?.type === 'DeclareWar' &&
    numbers.denialTarget === war.target
  )
    attempt({
      type: 'SetAIMemory',
      civ,
      memory: { ...memory, numbers: { ...numbers, [`denialWar.${war.target}`]: 1 } },
    });
  if (!attempt({ type: 'EndTurn', civ, force: false }) && autoplay)
    if (!attempt({ type: 'EndTurn', civ, force: true }))
      throw new Error(`aiBlockerUnresolved: ${JSON.stringify(getBlockers(state, civ, ctx))}`);
  return commands;
}
