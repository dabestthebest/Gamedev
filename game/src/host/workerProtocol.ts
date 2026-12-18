import type { Ruleset } from '#data/ruleset.ts';
import type { Command, GameState } from '#rules/api.ts';
import type { AIDebugInfo } from '#ai/plan.ts';

export type { AIDebugInfo };

export interface AIBatch {
  civ: number;
  commands: Command[];
  hashAfter: string;
  debug: AIDebugInfo | null;
}

export interface AIHost {
  plan(state: Readonly<GameState>, autoplayCiv?: number): Promise<AIBatch>;
  dispose(): void;
}

export type AIRequest =
  | { type: 'init'; rules: Ruleset; debug: boolean }
  | { type: 'plan'; id: number; state: Readonly<GameState>; autoplayCiv?: number | undefined };
export type AIReply = { id: number } & ({ batch: AIBatch } | { error: string });
