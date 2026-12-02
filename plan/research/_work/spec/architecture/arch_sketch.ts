
// ---- stubs for generated or design-owned types ----
type GameEvent = EventBase & { type: string };
type Command = CommandBase;
type CommandType = string;
type CommandOf<K extends string> = Command & { type: K };
type EventType = string;
type EventOf<K extends string> = GameEvent & { type: K };
type SystemId = string;
type RoundStepId = 'begin' | 'yields';
type BlockerKind = 'captureChoice' | 'unitsNeedOrders';
interface DerivedCache { rev: number }
type EventPayload = { type: string };
interface Constants { [prefix: string]: Record<string, number> }
type EffectKindId = string; type ConditionKindId = string;
interface AIDebugInfo { posture: string }
type Def = { id: string };
type TerrainDef = Def; type FeatureDef = Def; type ResourceDef = Def; type ImprovementDef = Def; type UnitDef = Def;
type PromotionDef = Def; type DistrictDef = Def; type BuildingDef = Def; type WonderDef = Def; type ProjectDef = Def;
type TechDef = Def; type EraDef = Def; type MomentDef = Def; type DedicationDef = Def; type PolicyTreeDef = Def;
type PolicyDef = Def; type BeliefDef = Def; type ReligionDef = Def; type GreatPersonClassDef = Def; type GreatPersonDef = Def;
type CivDef = Def; type LeaderDef = Def; type CityStateDef = Def; type QuestDef = Def; type AttitudeModifierDef = Def;
type PromiseDef = Def; type CasusBelliDef = Def; type NaturalWonderDef = Def; type VillageRewardDef = Def;
type DifficultyDef = Def; type MapSizeDef = Def; type MapTypeDef = Def;
export type ToWorker =
  | { type: 'init'; rulesetRaw: Record<string, unknown>; rulesetHash: string; debug: boolean }
  | { type: 'create'; requestId: number; setup: GameSetup }
  | { type: 'plan'; requestId: number; state: GameState }      // plans from state.meta.activeCiv while phase === 'ai'
  | { type: 'cancel'; requestId: number };
export type FromWorker =
  | { type: 'ready'; rulesetHash: string }
  | { type: 'created'; requestId: number; state: GameState }
  | { type: 'batch'; requestId: number; civ: CivId; commands: Command[]; hashAfter: string; planMs: number; debug: AIDebugInfo | null }
  | { type: 'done'; requestId: number; hashAfter: string }
  | { type: 'error'; requestId: number | null; message: string; stack: string };
export interface AIHost {
  create(setup: GameSetup): Promise<GameState>;
  plan(state: GameState, onBatch: (b: Extract<FromWorker, { type: 'batch' }>) => void): Promise<void>;
  cancel(): void;
}

export interface SystemModule {
  id: SystemId;                                   // folder name, Table 3.1b
  order: number;                                  // Table 3.1b; reaction and initialisation order
  commands: { [K in CommandType]?: CommandHandler<CommandOf<K>> };
  reactions: { [K in EventType]?: Reaction<EventOf<K>> };
  roundSteps: { [K in RoundStepId]?: RoundStep };  // Table 3.11; each step has exactly one owner
  blockers: ((state: GameState, civ: CivId, ctx: RulesContext) => Blocker[]) | null;
  invariants: Invariant[];
  effectProviders: EffectProvider[];              // ARCH-460
  init: ((state: GameState, ctx: RulesContext) => void) | null;  // after map generation, in `order`
}
export interface CommandHandler<C extends Command> {
  validate(state: Readonly<GameState>, cmd: C, ctx: RulesContext): Validation;
  apply(state: GameState, cmd: C, ctx: RulesContext): void;       // only called after validate passed
  legal(state: Readonly<GameState>, civ: CivId, ctx: RulesContext): C[];
}
export type Reaction<E> = (state: GameState, event: E, ctx: RulesContext) => void;
export type RoundStep = (state: GameState, ctx: RulesContext, scratch: RoundScratch) => void;
export interface Blocker { kind: BlockerKind; hard: boolean; city: CityId | null; unit: UnitId | null; reason: I18nKey }
export type Invariant = (state: Readonly<GameState>, ctx: RulesContext) => InvariantError[];

export interface RulesContext {
  readonly rules: Ruleset;                            // converted, frozen
  readonly cache: DerivedCache;                       // ARCH-290
  readonly providers: readonly EffectProvider[];      // from the registry, in system order
  readonly options: { checkInvariants: boolean; allowDebug: boolean };
  emit(payload: EventPayload, scope: EmitScope): void;  // valid only inside handlers, reactions and round steps
}

interface SaveFile {
  format: 'game4x-save';
  schemaVersion: number;          // = state.meta.schemaVersion
  rulesetVersion: string;
  rulesetHash: string;
  buildId: string;                // git short SHA of the build that saved
  savedAt: string;                // ISO-8601 UTC, from the host clock
  name: string;
  state: GameState;
}

// ===== src/core/types.ts =====
export type T10 = number;        // integer tenths: 1 game unit = 10 (ARCH-210)
export type Q4 = number;         // integer quarter movement points: 1 MP = 4
export type Pct = number;        // integer percent: 25 = 25 %
export type Turn = number;       // game turn, starting at 1
export type TileIndex = number;  // row * width + col, odd-r storage (ARCH-260)
export type Dir = 0 | 1 | 2 | 3 | 4 | 5;   // 0 E, 1 NE, 2 NW, 3 W, 4 SW, 5 SE
export interface Axial { q: number; r: number }
export interface Offset { col: number; row: number }
export type RngState = [number, number, number, number];   // sfc32: four uint32 words
export type DeepReadonly<T> = T extends (infer E)[] ? readonly DeepReadonly<E>[]
  : T extends object ? { readonly [K in keyof T]: DeepReadonly<T[K]> } : T;

// ===== src/rules/state/ids.ts =====
export type CivId = number;      // index into GameState.civs (ARCH-230)
export type EntityId = number;   // from meta.nextId, >= 1, never reused
export type CityId = EntityId;
export type UnitId = EntityId;
export type RouteId = EntityId;
export type ProposalId = EntityId;
export type DealId = EntityId;
export type GreatWorkId = EntityId;
export type PairKey = `${number}:${number}`;   // `${a}:${b}` with a < b
export type DirKey = `${number}>${number}`;    // `${from}>${to}`

// Content IDs (REG). Categories named in docs/design/README.md:
export type ContentId = `${string}.${string}`;
export type TerrainId = `ter.${string}`;        export type FeatureId = `feat.${string}`;
export type ResourceId = `res.${string}`;       export type ImprovementId = `imp.${string}`;
export type UnitTypeId = `unit.${string}`;      export type BuildingId = `bld.${string}`;
export type DistrictTypeId = `dist.${string}`;  export type WonderId = `won.${string}`;
export type ProjectId = `proj.${string}`;       export type TechId = `tech.${string}`;
export type PolicyId = `pol.${string}`;         export type BeliefId = `bel.${string}`;   // pantheons too
export type CivTypeId = `civ.${string}`;        export type CityStateTypeId = `cs.${string}`;
export type NaturalWonderId = `nw.${string}`;   export type GreatPersonClassId = `gp.${string}`;
export type PromotionId = `promo.${string}`;    export type EraId = `era.${string}`;
// Categories whose prefix REG fixes; the generic type is used until then (section 6, REG row):
export type GreatPersonId = ContentId;   export type PolicyTreeId = ContentId;   export type ReligionId = ContentId;
export type DedicationId = ContentId;    export type MomentId = ContentId;       export type LeaderId = ContentId;
export type DifficultyId = ContentId;    export type MapSizeId = ContentId;      export type MapTypeId = ContentId;
export type VillageRewardId = ContentId; export type QuestKindId = ContentId;    export type AttitudeModifierId = ContentId;
export type PromiseKindId = ContentId;   export type CasusBelliId = ContentId;
export type I18nKey = string;            // narrowed to the generated union (ARCH-780)

// ===== src/rules/engine/breakdown.ts =====
export type NumUnit = 'T10' | 'Q4' | 'int' | 'pct';
export interface Breakdown {
  unit: NumUnit;
  total: number;                         // always === the sum of parts[i].value
  parts: BreakdownPart[];
}
export interface BreakdownPart {
  op: 'base' | 'add' | 'pct' | 'clamp';
  label: I18nKey;
  params: Record<string, string | number>;
  value: number;                         // contribution in `unit`; for 'pct' the floored amount it adds
  pct: Pct | null;                       // the summed percentage of a 'pct' part, else null
  source: EffectSource | null;
}

// ===== src/rules/engine/types.ts =====
export type Validation =
  | { ok: true }
  | { ok: false; reason: I18nKey; params: Record<string, string | number> };
export type ApplyResult =
  | { ok: true; events: GameEvent[] }
  | { ok: false; reason: I18nKey; params: Record<string, string | number> };
export interface EmitScope { tiles: TileIndex[]; civs: CivId[]; global: boolean }
export interface CommandBase { type: string; civ: CivId }
export interface EventBase { type: string; seq: number; turn: Turn; seenBy: CivId[] }
export interface InvariantError { system: string; code: string; message: string }
export interface RoundScratch {
  yields: Record<CityId, CityYieldSnapshot>;     // step 2
  civYields: Record<CivId, CivYieldSnapshot>;    // step 2, adjusted by step 4 (deficit)
}
export interface CityYieldSnapshot {
  food: Breakdown; production: Breakdown; gold: Breakdown; science: Breakdown; culture: Breakdown;
  faith: Breakdown; borderCulture: Breakdown; gpp: Record<GreatPersonClassId, Breakdown>;
}
export interface CivYieldSnapshot {
  gold: Breakdown; science: Breakdown; culture: Breakdown; faith: Breakdown;   // empire totals incl. civ-level sources
  gpp: Record<GreatPersonClassId, Breakdown>;
}

// ===== src/rules/state/types.ts (core) + composed by src/rules/_generated/registry.ts =====
export interface GameState {
  meta: MetaState;                              // turn, engine
  map: MapState;                                // map (terrain), tiles (improvements, roads), cities (owner, city)
  civs: Civ[];                                  // index === CivId
  cities: Record<CityId, City>;                 // cities
  units: Record<UnitId, Unit>;                  // units, movement, combat
  stats: Record<CivId, Record<string, number>>; // counters, key `<system>.<name>` (ARCH-330)
  log: EventLog;                                // engine
  districts: DistrictsSlice;                    // rules/districts/slice.ts
  wonders: WondersSlice;                        // rules/wonders/slice.ts
  tech: TechSlice;                              // rules/tech/slice.ts
  eras: ErasSlice;                              // rules/eras/slice.ts
  culture: CultureSlice;                        // rules/culture/slice.ts
  religion: ReligionSlice;                      // rules/religion/slice.ts
  greatPeople: GreatPeopleSlice;                // rules/greatpeople/slice.ts
  trade: TradeSlice;                            // rules/trade/slice.ts
  loyalty: LoyaltySlice;                        // rules/loyalty/slice.ts
  cityStates: CityStatesSlice;                  // rules/citystates/slice.ts
  diplomacy: DiplomacySlice;                    // rules/diplomacy/slice.ts
  world: WorldSlice;                            // rules/world/slice.ts
  victory: VictorySlice;                        // rules/victory/slice.ts
  history: HistorySlice;                        // rules/victory/slice.ts
  ai: AISlice;                                  // rules/memory/slice.ts
}

// ---------- meta ----------
export interface MetaState {
  schemaVersion: number;                        // CURRENT_SCHEMA_VERSION at creation or after migration
  rulesetVersion: string;                       // data/rules/manifest.json version when created or last loaded
  rulesetHash: string;
  setup: GameSetup;
  turn: Turn;
  phase: 'player' | 'ai' | 'ended';
  activeCiv: CivId;
  nextId: EntityId;
  rng: Record<RngStreamId, RngState>;           // stored streams (Table 3.12)
}
export type RngStreamId = 'combat' | 'barbarians' | 'cityStates' | 'greatPeople' | 'general';
export interface GameSetup {
  seed: string;
  mapSize: MapSizeId;
  mapType: MapTypeId;
  difficulty: DifficultyId;
  players: SetupPlayer[];                       // majors in CivId order; players[0] is the human
  cityStateCount: number;
  barbarians: 'off' | 'normal' | 'raging';
  villages: boolean;
  victories: { domination: boolean; science: boolean; culture: boolean };
  religionLimit: 'standard' | 'onePerCiv';
  startQuality: 'balanced' | 'standard' | 'legendary';
  flags: Record<string, boolean>;               // feature flags, e.g. continentsTwoPlusTwo (ruling B8)
}
export interface SetupPlayer { civType: CivTypeId | 'random'; human: boolean }   // 'random' resolved by createGame

// ---------- map (map, tiles) ----------
export interface MapState {
  width: number;
  height: number;
  tiles: Tile[];                                // length width * height; index = TileIndex
  rivers: RiverPath[];                          // ordered edges for rendering; adjacency uses Tile.rivers
  starts: TileIndex[];                          // generated start tile per major CivId
}
export interface Tile {
  terrain: TerrainId;                           // includes water terrains (coast, ocean, lake)
  relief: 'flat' | 'hills' | 'mountain';
  feature: FeatureId | null;                    // tiles: chopping removes it
  resource: ResourceId | null;                  // tiles: harvesting removes it
  rivers: number;                               // 6-bit mask, bit d = river on the edge toward Dir d; mirrored on the neighbour
  naturalWonder: NaturalWonderId | null;
  improvement: ImprovementId | null;            // tiles
  pillaged: boolean;                            // tiles: the improvement is pillaged
  road: boolean;                                // tiles, trade
  owner: CivId | null;                          // cities (territory)
  city: CityId | null;                          // cities: the owning city
  landmass: number;                             // 0 for water, else connected land region id >= 1
  waterBody: number;                            // 0 for land, else connected water region id >= 1
}
export interface RiverPath { id: number; edges: [TileIndex, Dir][] }    // source to mouth

// ---------- civilisations ----------
export interface Civ {
  id: CivId;
  kind: 'major' | 'cityState' | 'freeCities' | 'barbarian';
  civType: CivTypeId | null;                    // majors
  leader: LeaderId | null;                      // majors
  cityStateType: CityStateTypeId | null;        // city-states
  isHuman: boolean;
  alive: boolean;                               // victory (elimination)
  eliminatedTurn: Turn | null;
  capital: CityId | null;                       // cities
  originalCapital: CityId | null;               // cities: first city a major founds; never changes
  colour: number;                               // index into the ruleset palette (CIV)
  difficulty: DifficultyId;                     // level whose AI or human row applies (VIC)
  gold: T10;                                    // cities (economy)
  faith: T10;                                   // religion
  deficitTurns: number;                         // cities: consecutive turns ending with a gold shortfall
  warWeariness: number;                         // cities: integer war-weariness points
  settlersTrained: number;                      // cities: settler cost escalation (ruling A4)
  buildersTrained: number;                      // cities: builder cost escalation
  cityNameIndex: number;                        // cities: next unused entry of the civ's name list
  explored: string;                             // visibility: base64 bitset, bit i = tile i ever seen ('' for non-majors)
  seen: Record<TileIndex, SeenTile>;            // visibility: snapshot of explored tiles not visible now (majors)
}
export interface SeenTile {
  turn: Turn;
  feature: FeatureId | null;
  improvement: ImprovementId | null;
  pillaged: boolean;
  road: boolean;
  owner: CivId | null;
  city: CityId | null;
  district: DistrictTypeId | null;
  wonder: WonderId | null;
  camp: boolean;
  village: boolean;
}

// ---------- cities (cities; hp, wallHp, strikeTurn and lastDamagedTurn: combat) ----------
export interface City {
  id: CityId;
  owner: CivId;
  founder: CivId;
  nameKey: I18nKey | null;                      // name from the civ's list; null when customName is set
  customName: string | null;                    // player rename (free text)
  tile: TileIndex;
  foundedTurn: Turn;
  acquired: CityAcquisition;
  population: number;
  food: T10;                                    // stored food toward the next citizen
  border: { store: T10; claimed: number };      // culture border store; t = tiles claimed by culture (ruling A9)
  worked: TileIndex[];                          // sorted; excludes the centre
  locked: TileIndex[];                          // sorted; subset of worked
  specialists: Record<TileIndex, number>;       // district tile -> specialists working there
  focus: CityFocus;
  queue: QueueItem[];                           // [0] is in production; length <= MAX_QUEUE_ITEMS
  repeat: boolean;                              // re-append a completed unit item (B12)
  progress: Record<string, T10>;                // queueItemKey -> production stored (units, buildings, projects, repairs)
  overflow: T10;
  hp: number;                                   // combat
  wallHp: number;                               // combat; 0 = no standing walls
  lastDamagedTurn: Turn | null;                 // combat
  strikeTurn: Turn | null;                      // combat: last turn the city struck
  rebelTurn: Turn | null;                       // world: last Unrest rebel spawn
  captureChoice: CaptureChoice | null;          // pending keep/raze/liberate decision of the captor
}
export interface CityAcquisition {
  how: 'founded' | 'captured' | 'liberated' | 'revolted' | 'joined' | 'ceded' | 'returned';
  turn: Turn;
  from: CivId | null;
}
export type CityFocus = 'balanced' | 'food' | 'production' | 'gold' | 'science' | 'culture' | 'faith';
export interface CaptureChoice { captor: CivId; from: CivId; options: ('keep' | 'raze' | 'liberate')[] }
export type QueueItem =
  | { kind: 'unit'; id: UnitTypeId }
  | { kind: 'building'; id: BuildingId }
  | { kind: 'district'; id: DistrictTypeId; tile: TileIndex }   // progress lives on the district site
  | { kind: 'wonder'; id: WonderId; tile: TileIndex }           // progress lives on the wonder site
  | { kind: 'project'; id: ProjectId }
  | { kind: 'repair'; tile: TileIndex; building: BuildingId | null };   // null = the district itself
// queueItemKey: 'unit:<id>', 'building:<id>', 'project:<id>', 'repair:<tile>:<building|district>'

// ---------- units (units; tile, moves, embarked, movementLocked: movement; hp, xp: combat) ----------
export interface Unit {
  id: UnitId;
  owner: CivId;
  type: UnitTypeId;
  tile: TileIndex;
  hp: number;                                   // 1..100 while alive
  moves: Q4;
  xp: number;
  promotions: PromotionId[];                    // in the order taken
  embarked: boolean;
  charges: number;                              // 0 for types without charges
  order: UnitOrder | null;
  homeCity: CityId | null;                      // trade: a trader's origin city; null for other units
  createdTurn: Turn;
  movedTurn: Turn | null;                       // last turn it moved
  attackedTurn: Turn | null;                    // last turn it attacked
  pillagedTurn: Turn | null;                    // last turn it pillaged
  attacksThisTurn: number;
  movementLocked: boolean;                      // entered enemy ZOC this turn; cleared by the units round step
  fortifyTurns: number;
}
export type UnitOrder =
  | { kind: 'skip'; turn: Turn }
  | { kind: 'sleep' }
  | { kind: 'fortify' }
  | { kind: 'alert' }
  | { kind: 'heal' }
  | { kind: 'explore' }
  | { kind: 'automate' }                        // builder automation or trader route automation
  | { kind: 'goto'; target: TileIndex; path: TileIndex[] };

// ---------- log ----------
export interface EventLog { nextSeq: number; entries: GameEvent[] }   // logged events of the last LOG_KEEP_TURNS turns

// ===== rules/districts/slice.ts =====
export interface DistrictsSlice { byTile: Record<TileIndex, District> }   // includes every City Center
export interface District {
  tile: TileIndex;
  city: CityId;
  type: DistrictTypeId;                         // dist.city_center for city centres
  complete: boolean;                            // false = placed site under construction
  progress: T10;
  cost: T10;                                    // locked when placed (ruling A2)
  pillaged: boolean;
  hp: number;                                   // combat: Encampment hit points; 0 for other types
  buildings: DistrictBuilding[];                // in build order
}
export interface DistrictBuilding { id: BuildingId; pillaged: boolean; turn: Turn }

// ===== rules/wonders/slice.ts =====
export interface WondersSlice {
  built: Record<WonderId, BuiltWonder>;
  sites: Record<TileIndex, WonderSite>;         // placed, unfinished wonders (one civ's city per tile)
}
export interface BuiltWonder { civ: CivId; city: CityId; tile: TileIndex; turn: Turn }
export interface WonderSite { city: CityId; wonder: WonderId; progress: T10; placed: Turn }

// ===== rules/tech/slice.ts =====
export interface TechSlice { civs: Record<CivId, CivTech> }   // majors only
export interface CivTech {
  known: TechId[];                              // sorted in ruleset order
  queue: TechId[];                              // [0] is being researched; [] = none chosen
  progress: Record<TechId, T10>;                // science stored per unresearched tech (kept when switching)
  boosted: TechId[];                            // eurekas triggered; sorted
  overflow: T10;
  futureTechs: number;
  lifetime: T10;                                // all science earned
}

// ===== rules/eras/slice.ts =====
export interface ErasSlice {
  world: EraId;
  worldSince: Turn;
  countdown: { era: EraId; startsTurn: Turn } | null;
  civs: Record<CivId, CivEra>;                  // majors only
  firsts: Record<MomentId, CivId[]>;            // "first in the world" moments taken (all civs that tied), sorted
}
export interface CivEra {
  score: number;                                // era score in the current era
  carry: number;                                // carried into the current era
  age: 'normal' | 'golden' | 'dark' | 'heroic';
  dedications: DedicationId[];                  // active dedications
  dedicationChoice: number;                     // dedications still to choose; 0 = none pending
  once: MomentId[];                             // once-per-game moments earned; sorted
}

// ===== rules/culture/slice.ts =====
export interface CultureSlice {
  civs: Record<CivId, CivCulture>;              // majors only
  greatWorks: Record<GreatWorkId, GreatWork>;
}
export interface CivCulture {
  culture: T10;                                 // banked culture for policies
  lifetime: T10;
  policies: PolicyId[];                         // in adoption order
  freePolicies: number;                         // unspent free policies
  treesCompleted: PolicyTreeId[];               // in completion order
}
export interface GreatWork {
  id: GreatWorkId;
  person: GreatPersonId;                        // the Great Artist who made it
  owner: CivId;
  city: CityId;
  tile: TileIndex;                              // district holding the slot
  building: BuildingId;                         // building providing the slot
  created: Turn;
}

// ===== rules/religion/slice.ts =====
export interface ReligionSlice {
  pantheons: Record<CivId, BeliefId>;
  religions: Record<ReligionId, Religion>;      // founded religions only
  cities: Record<CityId, CityReligion>;         // every city, city-states included
  missionaries: Record<UnitId, { religion: ReligionId; strength: Pct }>;
  foundable: CivId[];                           // civs that may found a religion now (prophet threshold met); sorted
}
export interface Religion {
  id: ReligionId;
  customName: string | null;
  founder: CivId;
  holyCity: CityId;
  beliefs: BeliefId[];                          // founder, follower; then worship, enhancer once enhanced
  enhanced: boolean;
  founded: Turn;
}
export interface CityReligion {
  pressure: Record<string, number>;             // ReligionId or 'none' -> accumulated integer pressure
  followers: Record<string, number>;            // ReligionId or 'none' -> citizens; sums to population
  majority: ReligionId | null;
  inquisitionReadyTurn: Turn | null;
  immuneUntil: Turn | null;
}

// ===== rules/greatpeople/slice.ts =====
export interface GreatPeopleSlice {
  points: Record<CivId, Record<GreatPersonClassId, T10>>;   // majors
  offers: Record<GreatPersonClassId, GreatPersonId[]>;      // current candidates per class, roster order
  claimed: Record<GreatPersonId, CivId>;
  passed: Record<CivId, GreatPersonId[]>;                   // offers this civ passed on; cleared when offers change
  recruited: Record<CivId, number>;
  units: Record<UnitId, { person: GreatPersonId }>;         // living great-person units
  prophetsClaimed: number;
}

// ===== rules/trade/slice.ts =====
export interface TradeSlice {
  routes: Record<RouteId, TradeRoute>;
  posts: Record<CityId, CivId[]>;               // trading posts in a city; sorted
}
export interface TradeRoute {
  id: RouteId;
  owner: CivId;
  trader: UnitId;
  origin: CityId;
  destination: CityId;
  path: TileIndex[];                            // origin centre to destination centre inclusive
  started: Turn;
  lockedUntil: Turn;
  pathPos: number;                              // trader's index on path (shuttle)
  dir: 1 | -1;
}

// ===== rules/loyalty/slice.ts =====
export interface LoyaltySlice {
  cities: Record<CityId, { value: T10; lastDelta: T10 }>;  // value 0..1000 (= 0..100 loyalty)
  joinOffers: Record<CityId, CivId>;            // Free City offering to join a human civ
  barred: Record<CityId, CivId[]>;              // civs that rejected a join, sorted
  revolted: Record<CityId, Turn>;               // last revolt turn (anti-exploit)
}

// ===== rules/citystates/slice.ts =====
export interface CityStatesSlice {
  states: Record<CivId, CityStateRecord>;       // key = city-state CivId
  influence: Record<CivId, { points: T10; unspent: number }>;   // per major
}
export interface CityStateRecord {
  type: CityStateTypeId;
  city: CityId | null;                          // null while conquered
  envoys: Record<CivId, number>;                // major -> envoys placed
  suzerain: CivId | null;
  quests: Record<CivId, Quest | null>;          // per major
  firstMet: CivId | null;
}
export interface Quest { kind: QuestKindId; target: string | null; issued: Turn }

// ===== rules/diplomacy/slice.ts =====
export interface DiplomacySlice {
  pairs: Record<PairKey, Pair>;                 // every pair of majors and city-states, created at setup; barbarians and
                                                // Free Cities have no pairs and are at war with everyone
  views: Record<DirKey, View>;                  // every ordered pair of majors: how `from` regards `to`
  proposals: Record<ProposalId, Proposal>;
  deals: Record<DealId, Deal>;
}
export interface Pair {
  met: Turn | null;
  status: 'peace' | 'war';
  war: War | null;
  peaceTreatyUntil: Turn | null;
  lastPeaceTurn: Turn | null;
  friendship: Treaty | null;
  defensivePact: Treaty | null;
  alliance: Alliance | null;
}
export interface War {
  since: Turn;
  aggressor: CivId;
  casusBelli: CasusBelliId;                     // surprise, formal or justified (DIP)
  points: Record<CivId, number>;                // war-score points per side
  lastCityChangeTurn: Turn;
  lastCombatTurn: Turn | null;
  jointPartners: Record<CivId, CivId | null>;   // partner each side declared jointly with
  separatePeaceAfter: Turn | null;              // joint war: no separate peace before this turn
}
export interface Treaty { since: Turn; until: Turn }
export interface Alliance { since: Turn; points: T10; level: 1 | 2 | 3; endsTurn: Turn | null; lastEurekaTurn: Turn | null }
export interface View {
  modifiers: AttitudeModifier[];                // event-driven modifiers; live ones are computed by selectors
  grievances: T10;                              // G(from -> to)
  denounced: Turn | null;                       // turn `from` denounced `to` (active)
  openBorders: boolean;                         // `from` grants `to` passage
  promises: PromiseRecord[];                    // promises `to` made to `from`
  untrustworthyUntil: Turn | null;
  cooldowns: Record<string, Turn>;              // proposal kind -> earliest turn `from` may propose to `to` again
  troopsOnBorder: number;                       // consecutive turns
  attitudeHistory: number[];                    // last 10 turns, oldest first
}
export interface AttitudeModifier {
  key: AttitudeModifierId;
  value: T10;
  decayPerTurn: T10;
  expires: Turn | null;
  since: Turn;
}
export interface PromiseRecord { kind: PromiseKindId; made: Turn; until: Turn; state: 'active' | 'kept' | 'broken' }
export interface Proposal { id: ProposalId; from: CivId; to: CivId; terms: ProposalTerms; turn: Turn }
export interface Deal {
  id: DealId;
  a: CivId;
  b: CivId;
  items: { from: CivId; item: DealItem }[];
  start: Turn;
  end: Turn;
  missingTurns: Record<CivId, number>;          // consecutive turns a giver lacked a traded resource
}

// ===== rules/world/slice.ts =====
export interface WorldSlice {
  camps: Record<TileIndex, Camp>;
  campBlocks: Record<TileIndex, Turn>;          // cleared camp tile -> turn until which no camp spawns nearby
  nextCampTurn: Turn;
  spawnCount: number;                           // barbarian spawns so far (every third is ranged)
  villages: TileIndex[];                        // unexplored tribal villages; sorted
  villageOffers: Record<CivId, VillageOffer | null>;
  lastVillageReward: Record<CivId, VillageRewardId | null>;
  naturalWonders: Record<NaturalWonderId, { tiles: TileIndex[]; discoveredBy: CivId[]; firstTurn: Turn | null }>;
}
export interface Camp { tile: TileIndex; created: Turn; nextSpawnTurn: Turn; spawns: number; guard: UnitId | null }
export interface VillageOffer { tile: TileIndex; unit: UnitId; options: VillageRewardId[] }

// ===== rules/victory/slice.ts =====
export interface VictorySlice {
  winner: CivId | null;
  type: 'domination' | 'science' | 'culture' | 'conquest' | null;
  turn: Turn | null;
  continued: boolean;
  resume: { phase: 'player' | 'ai'; activeCiv: CivId } | null;
  retiredTurn: Turn | null;
  spaceComponents: Record<CivId, Record<ProjectId, CityId>>;   // finished components and the city holding each
  warnings: string[];                           // issued warning keys `${civ}:${kind}`; sorted
}
export interface HistorySlice {
  turns: TurnRecord[];
  moments: MomentRecord[];                      // every historic moment of the game
  owners: string;                               // base64 of one byte per tile (owner + 1) at the last record
}
export interface TurnRecord {
  turn: Turn;
  ownerDelta: [TileIndex, number][];            // tiles whose owner changed since the last record (owner + 1; 0 = none)
  stats: number[][];                            // stats[civId] in HISTORY_STATS order
}
// HISTORY_STATS: score, science (T10), culture (T10), gold (T10), production (T10), military power,
// cities, population, techs, policies
export interface MomentRecord {
  turn: Turn;
  civ: CivId;
  moment: MomentId;
  score: number;
  tile: TileIndex | null;
  subject: string | null;                       // content ID or entity ID as text, for the timeline
}

// ===== rules/memory/slice.ts =====
export type AISlice = Record<CivId, AIMemory>;  // every AI-controlled civ
export interface AIMemory {
  focus: 'domination' | 'science' | 'culture' | null;   // null for city-states, Free Cities, barbarians
  focusTurn: Turn;
  posture: 'peace' | 'buildup' | 'attack' | 'defend';
  postureSince: Turn;
  postureBeforeDefend: 'peace' | 'buildup' | 'attack' | null;
  warTarget: CivId | null;
  plannedWar: { target: CivId; declareTurn: Turn; reason: I18nKey } | null;   // read by DIP (ARCH-550)
  operation: AIOperation | null;
  defensiveWars: CivId[];                       // sorted
  motivation: Record<CivId, number>;            // integer war motivation per known civ; read by DIP
  cityPlans: Record<CityId, Record<TileIndex, DistrictTypeId | WonderId>>;
  settleTargets: TileIndex[];
  researchTarget: TechId | null;
  timers: Record<string, Turn>;                 // named next-allowed turns, keys documented in ai.md
  numbers: Record<string, number>;              // named integer memory, keys documented in ai.md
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

export interface Ruleset {
  version: string;
  hash: string;
  terrains: Record<TerrainId, TerrainDef>;               // terrains.json (TILE)
  features: Record<FeatureId, FeatureDef>;               // features.json (TILE)
  resources: Record<ResourceId, ResourceDef>;            // resources.json (TILE)
  improvements: Record<ImprovementId, ImprovementDef>;   // improvements.json (TILE)
  units: Record<UnitTypeId, UnitDef>;                    // units.json (UNIT)
  promotions: Record<PromotionId, PromotionDef>;         // promotions.json (UNIT)
  districts: Record<DistrictTypeId, DistrictDef>;        // districts.json (DIST)
  buildings: Record<BuildingId, BuildingDef>;            // buildings.json (DIST)
  wonders: Record<WonderId, WonderDef>;                  // wonders.json (DIST)
  projects: Record<ProjectId, ProjectDef>;               // projects.json (DIST, VIC)
  techs: Record<TechId, TechDef>;                        // techs.json (TECH)
  eras: Record<EraId, EraDef>;                           // eras.json (ERA)
  moments: Record<MomentId, MomentDef>;                  // moments.json (ERA)
  dedications: Record<DedicationId, DedicationDef>;      // dedications.json (ERA)
  policyTrees: Record<PolicyTreeId, PolicyTreeDef>;      // policies.json (POL)
  policies: Record<PolicyId, PolicyDef>;                 // policies.json (POL)
  beliefs: Record<BeliefId, BeliefDef>;                  // beliefs.json (REL; pantheons included)
  religions: Record<ReligionId, ReligionDef>;            // religions.json (REL; name and symbol pool)
  greatPersonClasses: Record<GreatPersonClassId, GreatPersonClassDef>;   // great-people.json (GP)
  greatPeople: Record<GreatPersonId, GreatPersonDef>;    // great-people.json (GP)
  civs: Record<CivTypeId, CivDef>;                       // civs.json (CIV)
  leaders: Record<LeaderId, LeaderDef>;                  // civs.json (CIV)
  cityStates: Record<CityStateTypeId, CityStateDef>;     // city-states.json (CS)
  quests: Record<QuestKindId, QuestDef>;                 // city-states.json (CS)
  attitudeModifiers: Record<AttitudeModifierId, AttitudeModifierDef>;  // diplomacy.json (DIP)
  promises: Record<PromiseKindId, PromiseDef>;           // diplomacy.json (DIP)
  casusBelli: Record<CasusBelliId, CasusBelliDef>;       // diplomacy.json (DIP)
  naturalWonders: Record<NaturalWonderId, NaturalWonderDef>;   // natural-wonders.json (WORLD)
  villageRewards: Record<VillageRewardId, VillageRewardDef>;   // village-rewards.json (WORLD)
  difficulties: Record<DifficultyId, DifficultyDef>;     // difficulties.json (VIC)
  mapSizes: Record<MapSizeId, MapSizeDef>;               // maps.json (MAP)
  mapTypes: Record<MapTypeId, MapTypeDef>;               // maps.json (MAP)
  palette: { primary: string; secondary: string }[];     // civs.json (CIV, ART): civ colours
  constants: Constants;                                  // generated from data/rules/constants/*.json (ARCH-760)
  order: Record<string, string[]>;                       // per category, file order (ARCH-770)
}

// ===== src/rules/effects/types.ts =====
export interface Effect {
  kind: EffectKindId;                                    // generated union (Table 3.4)
  scope: EffectScope;
  params: Record<string, string | number | boolean>;    // checked by the kind's schema
  when: Condition[];                                     // all must hold; [] = always
}
export type EffectScope =
  | 'civ' | 'allCities' | 'thisCity' | 'capital' | 'citiesInRange'
  | 'units' | 'unitsInRange' | 'thisTile' | 'adjacentTiles';
export interface Condition { kind: ConditionKindId; params: Record<string, string | number | boolean> }
export type EffectSourceKind =                           // order = flat-addition order (ARCH-470)
  | 'system' | 'difficulty' | 'civAbility' | 'leaderAbility' | 'uniqueUnit' | 'uniqueBuilding' | 'tech'
  | 'policy' | 'policyTree' | 'pantheon' | 'belief' | 'building' | 'district' | 'wonder' | 'naturalWonder'
  | 'greatPerson' | 'greatWork' | 'dedication' | 'age' | 'cityState' | 'alliance' | 'tradeRoute'
  | 'promotion' | 'loyalty' | 'amenities';
export interface EffectSource { kind: EffectSourceKind; id: string; civ: CivId | null; city: CityId | null }
export interface ActiveEffect { effect: Effect; source: EffectSource }
export type EffectTarget =
  | { kind: 'civ'; civ: CivId }
  | { kind: 'city'; city: CityId }
  | { kind: 'unit'; unit: UnitId }
  | { kind: 'tile'; tile: TileIndex; civ: CivId };
export type EffectProvider = (state: Readonly<GameState>, ctx: RulesContext, target: EffectTarget) => ActiveEffect[];

// ===== rules/diplomacy/commands.ts (types used by Propose and Deal) =====
export type DealItem =
  | { kind: 'gold'; amount: T10 }
  | { kind: 'goldPerTurn'; amount: T10 }
  | { kind: 'resource'; resource: ResourceId }        // one source for the deal's duration
  | { kind: 'openBorders' }
  | { kind: 'city'; city: CityId };                   // peace terms only
export type ProposalTerms =
  | { kind: 'deal'; give: DealItem[]; take: DealItem[] }    // give = proposer's items; a gift has take = []
  | { kind: 'peace'; give: DealItem[]; take: DealItem[] }
  | { kind: 'friendship' }
  | { kind: 'defensivePact' }
  | { kind: 'alliance' }
  | { kind: 'jointWar'; target: CivId }
  | { kind: 'promise'; promise: PromiseKindId }            // proposer asks the recipient to promise
  | { kind: 'demand'; take: DealItem[] };
