import type { Dir, Pct, Q4, RngState, T10, TileIndex, Turn } from '#core/types.ts';
import type {
  CivId,
  EntityId,
  CityId,
  UnitId,
  TerrainId,
  FeatureId,
  ResourceId,
  ImprovementId,
  UnitTypeId,
  BuildingId,
  DistrictTypeId,
  WonderId,
  ProjectId,
  CivTypeId,
  LeaderId,
  CityStateTypeId,
  NaturalWonderId,
  DifficultyId,
  MapSizeId,
  MapTypeId,
  PromotionId,
  I18nKey,
} from './ids.ts';

export interface CoreState<TEvent = never> {
  meta: MetaState;
  map: MapState;
  civs: Civ[];
  cities: Record<CityId, City>;
  units: Record<UnitId, Unit>;
  stats: Record<CivId, Record<string, number>>;
  log: EventLog<TEvent>;
}

export type GameSetupInput = Omit<GameSetup, 'mapType' | 'players'> & {
  mapType: MapTypeId | 'random';
  players: (Omit<SetupPlayer, 'civType'> & { civType: CivTypeId | 'random' })[];
};
export interface MetaState {
  schemaVersion: number;
  rulesetVersion: string;
  rulesetHash: string;
  setup: GameSetup;
  strategicSlotsPerSource?: number;
  turn: Turn;
  phase: 'player' | 'ai' | 'ended';
  activeCiv: CivId;
  nextId: EntityId;
  rng: Record<RngStreamId, RngState>;
}
export type RngStreamId = 'combat' | 'barbarians' | 'cityStates' | 'greatPeople' | 'general';
export interface GameSetup {
  seed: string;
  mapSize: MapSizeId;
  mapType: MapTypeId;
  difficulty: DifficultyId;
  players: SetupPlayer[];
  cityStateCount: number;
  barbarians: 'off' | 'normal' | 'raging';
  villages: boolean;
  victories: {
    domination: boolean;
    science: boolean;
    culture: boolean;
  };
  religionLimit: 'standard' | 'onePerCiv';
  startQuality: 'balanced' | 'standard' | 'legendary';
  flags: Record<string, boolean>;
}
export interface SetupPlayer {
  civType: CivTypeId;
  human: boolean;
}
export interface MapState {
  width: number;
  height: number;
  tiles: Tile[];
  rivers: RiverPath[];
  starts: TileIndex[];
}
export interface Tile {
  terrain: TerrainId;
  relief: 'flat' | 'hills' | 'mountain';
  feature: FeatureId | null;
  resource: ResourceId | null;
  rivers: number;
  naturalWonder: NaturalWonderId | null;
  improvement: ImprovementId | null;
  pillaged: boolean;
  road: boolean;
  owner: CivId | null;
  city: CityId | null;
  landmass: number;
  waterBody: number;
}
export interface RiverPath {
  id: number;
  edges: [TileIndex, Dir][];
}
export interface Civ {
  id: CivId;
  kind: 'major' | 'cityState' | 'freeCities' | 'barbarian';
  civType: CivTypeId | null;
  leader: LeaderId | null;
  cityStateType: CityStateTypeId | null;
  isHuman: boolean;
  alive: boolean;
  eliminatedTurn: Turn | null;
  capital: CityId | null;
  originalCapital: CityId | null;
  colour: number;
  difficulty: DifficultyId;
  gold: T10;
  faith: T10;
  deficitTurns: number;
  warWeariness: number;
  settlersTrained: number;
  buildersTrained: number;
  cityNameIndex: number;
  explored: string;
  seen: Record<TileIndex, SeenTile>;
}
export interface SeenTile {
  turn: Turn;
  feature: FeatureId | null;
  resource: ResourceId | null;
  improvement: ImprovementId | null;
  pillaged: boolean;
  road: boolean;
  owner: CivId | null;
  city: CityId | null;
  cityNameKey: I18nKey | null;
  cityCustomName: string | null;
  cityPopulation: number | null;
  cityCapital: boolean;
  cityWalls: boolean;
  cityIndustrial: boolean;
  district: DistrictTypeId | null;
  districtComplete: boolean;
  wonder: WonderId | null;
  wonderComplete: boolean;
  camp: boolean;
  village: boolean;
}
export interface City {
  id: CityId;
  owner: CivId;
  founder: CivId;
  nameKey: I18nKey | null;
  customName: string | null;
  tile: TileIndex;
  foundedTurn: Turn;
  acquired: CityAcquisition;
  population: number;
  food: T10;
  border: {
    store: T10;
    claimed: number;
  };
  worked: TileIndex[];
  locked: TileIndex[];
  specialists: Record<TileIndex, number>;
  specialistLocks: TileIndex[];
  focus: CityFocus;
  queue: QueueItem[];
  repeat: boolean;
  progress: Record<string, T10>;
  overflow: T10;
  hp: number;
  wallHp: number;
  lastDamagedTurn: Turn | null;
  strikeTurn: Turn | null;
  rebelTurn: Turn | null;
  captureChoice: CaptureChoice | null;
}
export interface CityAcquisition {
  how: 'founded' | 'captured' | 'liberated' | 'revolted' | 'joined' | 'ceded' | 'returned';
  turn: Turn;
  from: CivId | null;
}
export type CityFocus =
  'balanced' | 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';
export interface CaptureChoice {
  captor: CivId;
  from: CivId;
  options: ('keep' | 'raze' | 'liberate')[];
}
export type QueueItem =
  | {
      kind: 'unit';
      id: UnitTypeId;
    }
  | {
      kind: 'building';
      id: BuildingId;
    }
  | {
      kind: 'district';
      id: DistrictTypeId;
      tile: TileIndex;
    }
  | {
      kind: 'wonder';
      id: WonderId;
      tile: TileIndex;
    }
  | {
      kind: 'project';
      id: ProjectId;
    }
  | {
      kind: 'repair';
      tile: TileIndex;
      building: BuildingId | null;
    };
export interface Unit {
  id: UnitId;
  owner: CivId;
  type: UnitTypeId;
  tile: TileIndex;
  hp: number;
  moves: Q4;
  maxMoves: Q4;
  xp: number;
  xpBonusPct: Pct;
  movesBonus: number;
  promotions: PromotionId[];
  embarked: boolean;
  charges: number;
  order: UnitOrder | null;
  homeCity: CityId | null;
  createdTurn: Turn;
  movedTurn: Turn | null;
  attackedTurn: Turn | null;
  pillagedTurn: Turn | null;
  attacksThisTurn: number;
  movementLocked: boolean;
  fortifyTurns: number;
}
export type UnitOrder =
  | {
      kind: 'skip';
      turn: Turn;
    }
  | {
      kind: 'sleep';
    }
  | {
      kind: 'fortify';
    }
  | {
      kind: 'alert';
    }
  | {
      kind: 'heal';
    }
  | {
      kind: 'explore';
    }
  | {
      kind: 'automate';
    }
  | {
      kind: 'goto';
      target: TileIndex;
      path: TileIndex[];
    };
export interface EventLog<TEvent> {
  nextSeq: number;
  entries: TEvent[];
}
