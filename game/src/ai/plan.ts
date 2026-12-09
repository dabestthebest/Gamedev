import type { Ruleset } from '#data/ruleset.ts';
import { applyCommand } from '#rules/api.ts';
import type { Command, GameState, createContext } from '#rules/api.ts';
import { aiView } from './view.ts';

export function planCivTurn(
  state: GameState,
  civ: number,
  ctx: ReturnType<typeof createContext<Ruleset>>,
) {
  const commands: Command[] = [];
  function attempt(command: Command | undefined) {
    if (command && applyCommand(state, command, ctx).ok) commands.push(command);
  }
  const view = () => aiView(state, civ, ctx);
  if (view().major) {
    const found = view()
      .legal()
      .find(({ type }) => type === 'FoundCity');
    attempt(found);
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
      attempt(best?.command);
    }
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
    },
  });
  attempt({ type: 'EndTurn', civ, force: false });
  return commands;
}
