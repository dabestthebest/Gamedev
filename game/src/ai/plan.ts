import type { Ruleset } from '#data/ruleset.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { planBarbarians } from './barbarians.ts';
import { aiView } from './view.ts';
import { settlePlanner } from './settle.ts';

export function planCivTurn(
  state: GameState,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
) {
  const commands: Command[] = [];
  function attempt(command: Command | undefined) {
    if (!command || !applyCommand(state, command, ctx).ok) return false;
    commands.push(command);
    return true;
  }
  const view = () => aiView(state, civ, ctx);
  const initial = view();
  if (initial.raids) planBarbarians(civ, view, attempt);
  const settleTargets: number[] = [];
  const numbers = Object.fromEntries(
    Object.entries(initial.memory?.numbers ?? {}).filter(
      ([key]) => !key.startsWith('settleTarget.'),
    ),
  );
  if (view().major) {
    const chooseReward = () => attempt(view().villageChoice());
    chooseReward();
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
    for (const { id } of view().cities.filter(({ queue }) => !queue.length)) {
      const queues = view()
        .legal()
        .filter((command) => command.type === 'SetQueue')
        .filter((command) => command.city === id);
      attempt(queues.find(({ items }) => items[0]?.kind === 'building') ?? queues[0]);
    }
    for (const { id } of view().scouts) {
      const current = view();
      const best = current
        .legal()
        .flatMap((command) => {
          if (command.type !== 'MoveUnit' || command.unit !== id) return [];
          const tile = command.path[0]!;
          if (!current.visible(tile)) return [];
          return [{ command, tile, ...current.scoutScore(tile) }];
        })
        .sort((a, b) => b.reveals - a.reveals || b.hills - a.hills || a.tile - b.tile)[0];
      if (attempt(best?.command)) chooseReward();
    }
    chooseReward();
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
      numbers,
    },
  });
  attempt({ type: 'EndTurn', civ, force: false });
  return commands;
}
