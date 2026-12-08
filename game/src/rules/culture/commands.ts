import type { CommandOf } from '#rules/engine/commands.ts';
import type { PolicyId } from '#rules/state/ids.ts';

export interface CultureCommandPayloads {
  AdoptPolicy: { policy: PolicyId };
}

export type CultureCommand = CommandOf<CultureCommandPayloads>;
