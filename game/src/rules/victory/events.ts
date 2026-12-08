import type { CityId, CivId, ProjectId } from '#rules/state/ids.ts';
import type { EventOf } from '#rules/engine/events.ts';
import type { Turn } from '#core/types.ts';
import type { VictorySlice } from './slice.ts';

export interface VictoryEventPayloads {
  VictoryWarning: {
    civ: CivId;
    kind: 'domination' | 'science' | 'culture';
    stage: 'capitals' | 'tree' | 'started' | 'components' | 'policies' | 'utopia';
    detail: Record<string, number>;
  };
  SpaceComponentLost: { civ: CivId; project: ProjectId; city: CityId };
  CivEliminated: { civ: CivId; by: CivId | null };
  VictoryAchieved: { civ: CivId; victoryType: NonNullable<VictorySlice['type']>; turn: Turn };
  GameEnded: {
    winner: CivId | null;
    victoryType: VictorySlice['type'];
    humanResult: 'victory' | 'defeat' | 'retired' | 'eliminated' | 'none';
  };
}

export type VictoryEvent = EventOf<VictoryEventPayloads>;
