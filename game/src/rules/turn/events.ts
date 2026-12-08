import type { CivId } from '#rules/state/ids.ts';
import type { DebugOp } from './commands.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { Turn } from '#core/types.ts';

export interface TurnEventPayloads {
  GameCreated: { seed: string };
  RoundStarted: { turn: Turn };
  TurnStarted: { turn: Turn };
  CivTurnStarted: { civ: CivId };
  CivTurnEnded: { civ: CivId };
  DebugApplied: { op: DebugOp['kind'] };
  GameContinued: { civ: CivId };
}

export type TurnEvent = EventOf<TurnEventPayloads>;
