import type { CivId } from '#rules/state/ids.ts';
import type { CommandOf } from '#rules/engine/commands.ts';

export interface CitystatesCommandPayloads {
  SendEnvoy: { cityState: CivId; count: number };
  LevyMilitary: { cityState: CivId };
}

export type CitystatesCommand = CommandOf<CitystatesCommandPayloads>;
