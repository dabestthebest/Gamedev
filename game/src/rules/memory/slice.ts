import type { TileIndex, Turn } from '#core/types.ts';
import type {
  CityId,
  CivId,
  DistrictTypeId,
  I18nKey,
  TechId,
  UnitId,
  WonderId,
} from '#rules/state/ids.ts';

export const SLICE_KEYS = ['ai'] as const;

export type AISlice = Record<CivId, AIMemory>;
export interface AIMemory {
  focus: 'domination' | 'science' | 'culture' | null;
  focusTurn: Turn;
  posture: 'peace' | 'buildup' | 'attack' | 'defend';
  postureSince: Turn;
  postureBeforeDefend: 'peace' | 'buildup' | 'attack' | null;
  warTarget: CivId | null;
  plannedWar: {
    target: CivId;
    declareTurn: Turn;
    reason: I18nKey;
  } | null;
  operation: AIOperation | null;
  defensiveWars: CivId[];
  motivation: Record<CivId, number>;
  cityPlans: Record<CityId, Record<TileIndex, DistrictTypeId | WonderId>>;
  settleTargets: TileIndex[];
  researchTarget: TechId | null;
  timers: Record<string, Turn>;
  numbers: Record<string, number>;
}
export interface AIOperation {
  kind: 'siege' | 'landing' | 'supportAlly';
  target: CivId;
  targetCity: CityId | null;
  stage: 'gather' | 'march' | 'embark' | 'sail' | 'land' | 'siege';
  units: UnitId[];
  rally: TileIndex;
  started: Turn;
  startPower: number;
  lastProgressTurn: Turn;
}
