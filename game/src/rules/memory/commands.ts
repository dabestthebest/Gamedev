import type { AIMemory } from './slice.ts';
import type { CommandOf } from '#rules/engine/commands.ts';

export interface MemoryCommandPayloads {
  SetAIMemory: { memory: AIMemory };
}

export type MemoryCommand = CommandOf<MemoryCommandPayloads>;
