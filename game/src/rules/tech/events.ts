import type { CivId, EraId, TechId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { T10 } from '#core/types.ts';

export interface TechEventPayloads {
  TechResearched: {
    civ: CivId;
    tech: TechId;
    cause: 'research' | 'eureka' | 'free';
    steelBecameHalfKnown?: true;
  };
  EurekaTriggered: {
    civ: CivId;
    tech: TechId;
    cause: 'trigger' | 'village' | 'greatPerson' | 'alliance' | 'wonder';
  };
  ResearchGranted: {
    civ: CivId;
    amount: T10;
    cause: 'greatPerson' | 'free' | 'village' | 'alliance' | 'wonder';
  };
  FutureTechResearched: { civ: CivId; count: number };
  TreeCompleted: { civ: CivId };
  CivEraEntered: { civ: CivId; era: EraId };
}

export type TechEvent = EventOf<TechEventPayloads>;
