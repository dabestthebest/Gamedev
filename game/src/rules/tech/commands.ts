import type { CommandOf } from '#rules/engine/commands.ts';
import type { TechId } from '#rules/state/ids.ts';

export interface TechCommandPayloads {
  SetResearch: { queue: TechId[] };
}

export type TechCommand = CommandOf<TechCommandPayloads>;
