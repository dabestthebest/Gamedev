import type { CivId, UnitId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { Quest } from './slice.ts';
import type { T10, Turn } from '#core/types.ts';

export interface CitystatesEventPayloads {
  CityStateMet: { cityState: CivId; civ: CivId; first: boolean };
  EnvoysEarned: {
    civ: CivId;
    count: number;
    source: 'influence' | 'era' | 'quest' | 'firstMeet' | 'liberation' | 'greatPerson';
  };
  EnvoysSent: { civ: CivId; cityState: CivId; count: number };
  SuzerainChanged: { cityState: CivId; from: CivId | null; to: CivId | null };
  QuestIssued: { cityState: CivId; civ: CivId; quest: Quest };
  QuestCompleted: { cityState: CivId; civ: CivId; quest: Quest };
  QuestEnded: {
    cityState: CivId;
    civ: CivId;
    quest: Quest;
    cause: 'impossible' | 'otherCompleted' | 'war' | 'expired';
  };
  LevyStarted: { cityState: CivId; civ: CivId; units: UnitId[]; gold: T10; until: Turn };
  LevyEnded: {
    cityState: CivId;
    civ: CivId;
    units: UnitId[];
    cause: 'expired' | 'war' | 'eliminated';
  };
}

export type CitystatesEvent = EventOf<CitystatesEventPayloads>;
