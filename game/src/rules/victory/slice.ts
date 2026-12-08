import type { TileIndex, Turn } from '#core/types.ts';
import type { CityId, CivId, EraId, MomentId, ProjectId } from '#rules/state/ids.ts';

export const SLICE_KEYS = ['victory', 'history'] as const;

export interface VictorySlice {
  winner: CivId | null;
  type: 'domination' | 'science' | 'culture' | null;
  turn: Turn | null;
  continued: boolean;
  resume: {
    phase: 'player' | 'ai';
    activeCiv: CivId;
    nextStep: number | null;
  } | null;
  retiredTurn: Turn | null;
  spaceComponents: Record<CivId, Record<ProjectId, CityId>>;
  warnings: string[];
}
export interface HistorySlice {
  turns: TurnRecord[];
  moments: MomentRecord[];
  markers: HistoryMarker[];
  owners: string;
}
export interface HistoryMarker {
  turn: Turn;
  kind:
    | 'cityFounded'
    | 'cityTransferred'
    | 'cityRazed'
    | 'wonder'
    | 'war'
    | 'peace'
    | 'religion'
    | 'greatPerson'
    | 'era'
    | 'project'
    | 'eliminated'
    | 'victory';
  civ: CivId | null;
  other: CivId | null;
  tile: TileIndex | null;
  subject: string | null;
}
export interface TurnRecord {
  turn: Turn;
  ownerDelta: [TileIndex, number][];
  stats: number[][];
}
export interface MomentRecord {
  turn: Turn;
  civ: CivId;
  era: EraId;
  moment: MomentId;
  score: number;
  tile: TileIndex | null;
  subject: string | null;
}
