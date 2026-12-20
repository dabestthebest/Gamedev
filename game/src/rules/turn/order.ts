import type { GameEvent, GameState } from '#rules/_generated/registry.ts';
import { LOGGED_EVENTS } from '#rules/engine/logged.ts';
import { transact } from '#rules/engine/transaction.ts';
import type { EngineSystem, RulesContext } from '#rules/engine/types.ts';

export const ROUND_OWNERS = {
  begin: 'turn',
  yields: 'cities',
  deals: 'diplomacy',
  gold: 'cities',
  growth: 'cities',
  production: 'cities',
  research: 'tech',
  culture: 'culture',
  borders: 'cities',
  faith: 'religion',
  religionSpread: 'religion',
  greatPeople: 'greatpeople',
  loyalty: 'loyalty',
  trade: 'trade',
  cityStates: 'citystates',
  barbarians: 'world',
  units: 'units',
  cityDefense: 'combat',
  warWeariness: 'cities',
  diplomacy: 'diplomacy',
  eras: 'eras',
  victory: 'victory',
  history: 'victory',
  log: 'turn',
  advance: 'turn',
} as const;

export type RoundStep = keyof typeof ROUND_OWNERS;

export function runRoundSteps(run: (step: RoundStep) => void, settle: () => void) {
  visitRoundSteps(
    (step) => {
      run(step);
      settle();
    },
    () => false,
  );
}

function visitRoundSteps(run: (step: RoundStep) => void, ended: () => boolean, start = 1) {
  const steps = Object.keys(ROUND_OWNERS) as RoundStep[];
  let history = false;
  if (start > 2 && !ended()) run('yields');
  for (const step of steps.slice(start - 1)) {
    if (ended()) break;
    run(step);
    if (step === 'history') history = true;
  }
  if (ended() && !history) {
    run('history');
  }
}

export type RoundHandlers<R, Scratch> = Partial<
  Record<RoundStep, (state: GameState, ctx: RulesContext<R>, scratch: Scratch) => void>
>;

export function processRound<R, Scratch>(
  state: GameState,
  ctx: RulesContext<R>,
  systems: readonly EngineSystem<R>[],
  handlers: RoundHandlers<R, Scratch>,
  scratch: Scratch,
  start = 1,
): GameEvent[] {
  const events: GameEvent[] = [];
  const order = Object.keys(ROUND_OWNERS);
  ctx.observeRoundTiming?.('start');
  visitRoundSteps(
    (step) => {
      events.push(
        ...transact(
          state,
          { ...ctx, roundStep: order.indexOf(step) + 1 },
          systems,
          (active) => handlers[step]?.(state, active, scratch),
          {
            logged: LOGGED_EVENTS,
            depthMax: 8,
            deliver: true,
          },
        ),
      );
    },
    () => state.meta.phase === 'ended',
    start,
  );
  ctx.observeRoundTiming?.('end');
  return events;
}
