import type { CivEra } from './slice.ts';
import type { CivId, DedicationId, EraId, MomentId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { TileIndex, Turn } from '#core/types.ts';

export interface ErasEventPayloads {
  WorldEraCountdown: { era: EraId; startsTurn: Turn };
  WorldEraStarted: { era: EraId };
  AgeStarted: { civ: CivId; age: CivEra['age']; era: EraId };
  MomentEarned: {
    civ: CivId;
    moment: MomentId;
    score: number;
    tile: TileIndex | null;
    subject: string | null;
    era: EraId;
  };
  DedicationChoiceRequired: { civ: CivId; count: number };
  DedicationChosen: { civ: CivId; dedications: DedicationId[] };
}

export type ErasEvent = EventOf<ErasEventPayloads>;
