import type { Ruleset } from '#data/ruleset.ts';
import type { Command, GameState } from '#rules/api.ts';

export interface AIBatch {
  civ: number;
  commands: Command[];
  hashAfter: string;
}

export interface AIHost {
  plan(state: Readonly<GameState>): Promise<AIBatch>;
  dispose(): void;
}

export type AIRequest = { id: number; state: Readonly<GameState>; rules: Ruleset };
export type AIReply = { id: number } & ({ batch: AIBatch } | { error: string });
