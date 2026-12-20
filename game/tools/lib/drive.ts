import type { Ruleset } from '#data/ruleset.ts';
import { planBatch } from '#host/syncAIHost.ts';
import { applyCommand, checkInvariants, hashState, nextTurnSeat } from '#rules/api.ts';
import type { Command, GameEvent, GameState, createContext } from '#rules/api.ts';

type Context = ReturnType<typeof createContext<Ruleset>>;
type Options = {
  rounds?: number;
  maxTurn?: number;
  checkRound?: boolean;
  onRound?: (state: Readonly<GameState>) => void | Promise<void>;
  beforeRound?: (state: Readonly<GameState>) => void;
  onCommand?: (command: Command, state: Readonly<GameState>, events: readonly GameEvent[]) => void;
  onPlan?(civ: number, ms: number, cmds: readonly Command[], turn: number, roundMs: number): void;
  onApply?: (milliseconds: number, rounded: boolean) => void;
};

export async function playRounds(state: GameState, ctx: Context, options: Options = {}) {
  const limit = Math.min(
    options.maxTurn ?? Infinity,
    state.meta.turn + (options.rounds ?? Infinity) - 1,
  );
  const ended = () => state.meta.phase === 'ended';
  while (!ended() && state.meta.turn <= limit) {
    const started = performance.now();
    let roundMs = 0;
    const observe = (phase: 'start' | 'end') => {
      roundMs += (phase === 'start' ? -1 : 1) * performance.now();
    };
    const batch = planBatch(state, ctx.rules, undefined, false, options.onApply && observe);
    const last = batch.commands.at(-1);
    const turn = state.meta.turn;
    options.onPlan?.(batch.civ, performance.now() - started, batch.commands, turn, roundMs);
    let rounded = false;
    for (const command of batch.commands) {
      if (options.beforeRound && command.type === 'EndTurn' && !nextTurnSeat(state, command.civ))
        options.beforeRound(state);
      const applying = options.onApply ? performance.now() : 0;
      const result = applyCommand(state, command, ctx);
      if (!result.ok) throw new Error(`${command.type}: ${result.reason}`);
      const roundStarted = result.events.some(({ type }) => type === 'RoundStarted');
      options.onApply?.(performance.now() - applying, roundStarted || state.meta.phase === 'ended');
      options.onCommand?.(command, state, result.events);
      rounded ||= roundStarted;
    }
    if (hashState(state) !== batch.hashAfter) throw new Error('Synchronous AI divergence');
    if (!ended() && (last?.type !== 'EndTurn' || last.force))
      throw new Error(`aiBlockerUnresolved: civ ${batch.civ}`);
    if (rounded || state.meta.turn !== turn) {
      if (options.checkRound) {
        const errors = checkInvariants(state, ctx);
        if (errors.length) throw new Error(errors.map(({ message }) => message).join('; '));
      }
      await options.onRound?.(state);
    }
  }
}
