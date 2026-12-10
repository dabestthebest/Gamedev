import type { Ruleset } from '#data/ruleset.ts';
import { applyCommand, createContext, rebuildVisibility } from '#rules/api.ts';
import type { Command, GameState } from '#rules/api.ts';
import { automateUnits, recruitScouts } from './automation.ts';
import { planBarbarians } from './barbarians.ts';
import { cityPlanTypes, planCity } from './cityPlan.ts';
import { planCityStateProduction } from './cityStates.ts';
import { manageCity, planCityProduction, purchaseBudget } from './civicEconomy.ts';
import { chooseAIDedication } from './dedications.ts';
import { aiView } from './view.ts';
import { settlePlanner } from './settle.ts';
import { adoptPolicies, manageUnits, spendCharges, wantedBuilders } from './unitManagement.ts';

export { planCity };

function collector(state: GameState, ctx: ReturnType<typeof createContext<Ruleset>>) {
  const commands: Command[] = [];
  function attempt(command: Command | undefined) {
    if (!command || !applyCommand(state, command, ctx).ok) return false;
    commands.push(command);
    return true;
  }
  function batch(actions: Command[]) {
    if (actions.length > 1) {
      const copy = JSON.parse(JSON.stringify(state)) as GameState;
      const scratch = createContext(ctx.rules);
      rebuildVisibility(copy, scratch);
      if (!actions.every((action) => applyCommand(copy, action, scratch).ok)) return;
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
) {
  const { commands, attempt, batch } = collector(state, ctx);
  const view = () => aiView(state, civ, ctx);
  const initial = view();
  if (initial.raids) planBarbarians(civ, view, attempt);
  if (state.civs[civ]?.kind === 'cityState') planCityStateProduction(state, civ, ctx, attempt);
  const settleTargets: number[] = [];
  const numbers = Object.fromEntries(
    Object.entries(initial.memory?.numbers ?? {}).filter(
      ([key]) => !key.startsWith('settleTarget.'),
    ),
  );
  const cityPlans = { ...initial.memory?.cityPlans };
  const timers = { ...initial.memory?.timers };
  if (view().major) {
    if (state.eras.civs[civ]?.dedicationChoice)
      attempt(chooseAIDedication(state, ctx, civ, initial.legal()));
    const chooseReward = () => attempt(view().villageChoice());
    chooseReward();
    attempt(view().pantheonChoice());
    attempt(view().religionChoice());
    attempt(view().religionChoice(true));
    for (const { id } of initial.settlers) {
      const current = view();
      const plan = settlePlanner(
        state,
        civ,
        ctx,
        current.explored,
      )(id, settleTargets, current.legal());
      if (!plan) continue;
      if (!current.cities.length) numbers.capitalSiteScore = Math.trunc(plan.value / 40);
      if (attempt(plan.move)) chooseReward();
      if (state.units[id]?.tile === plan.tile)
        attempt(
          view()
            .legal()
            .find((command) => command.type === 'FoundCity' && command.unit === id),
        );
      if (state.units[id]) {
        settleTargets.push(plan.tile);
        numbers[`settleTarget.${id}`] = plan.tile;
      }
    }
    if (!view().research.length)
      attempt(
        view()
          .legal()
          .find(({ type }) => type === 'SetResearch'),
      );
    adoptPolicies(view, attempt);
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
        !changes &&
        (!claims || elapsed < (ctx.rules.constants.AI?.AI_PLAN_REFRESH_TURNS ?? 5))
      )
        continue;
      const entries = planCity(state, ctx, city, {
        focus: initial.memory?.focus ?? null,
        explored,
        otherPlans: cityPlans,
        ...(acquired ? {} : { previous: cityPlans[city.id] }),
      });
      cityPlans[city.id] = Object.fromEntries(entries.map(({ tile, kind }) => [tile, kind]));
      timers[key] = turn;
      numbers[`plan.tiles.${city.id}`] = tiles;
      numbers[`plan.types.${city.id}`] = types;
      numbers[`plan.acquired.${city.id}`] = city.acquired.turn;
    }
    const focus = initial.memory?.focus ?? null;
    for (const city of cities) manageCity(state, ctx, city, focus, attempt);
    recruitScouts(view(), attempt);
    const purchase = purchaseBudget(ctx.rules, attempt);
    manageUnits(view, civ, attempt, purchase);
    planCityProduction(
      state,
      ctx,
      cities,
      cityPlans,
      focus,
      attempt,
      wantedBuilders(view(), civ, cityPlans),
      purchase,
    );
    spendCharges(view(), civ, cityPlans, attempt);
    automateUnits(view, civ, false, attempt, batch, chooseReward);
    chooseReward();
    attempt(view().pantheonChoice());
    attempt(view().religionChoice());
  }
  const current = view();
  attempt({
    type: 'SetAIMemory',
    civ,
    memory: {
      ...(current.memory ?? {
        focus: null,
        focusTurn: current.turn,
        posture: 'peace',
        postureSince: current.turn,
        postureBeforeDefend: null,
        warTarget: null,
        plannedWar: null,
        operation: null,
        defensiveWars: [],
        motivation: {},
        cityPlans: {},
        settleTargets: [],
        timers: {},
        numbers: {},
      }),
      researchTarget: current.research[0] ?? null,
      settleTargets,
      cityPlans,
      timers,
      numbers,
    },
  });
  attempt({ type: 'EndTurn', civ, force: false });
  return commands;
}
