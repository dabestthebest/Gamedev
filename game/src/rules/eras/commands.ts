import type { CommandOf } from '#rules/engine/commands.ts';
import type { DedicationId } from '#rules/state/ids.ts';

export interface ErasCommandPayloads {
  ChooseDedication: { dedications: DedicationId[] };
}

export type ErasCommand = CommandOf<ErasCommandPayloads>;
