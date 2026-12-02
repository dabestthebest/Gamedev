# Software architecture, UI/UX and testing for a browser 4X

Assumes TypeScript, a 2D map renderer (PixiJS v8 or Canvas 2D) and DOM/CSS panels. **[engine]** marks what changes under another stack (3.12). Flags: **V** confirmed in a source read this session, **U** recalled, **M** measured this session.

## 1. Source reference

### 1.1 Hex math (Red Blob Games, "Hexagonal Grids" and "Implementation of Hex Grids")

| Fact | Value | Flag |
|---|---|---|
| Coordinates | Cube for algorithms; store axial (`s=-q-r`). A rectangular pointy-top map is stored as `array[r][q+floor(r/2)]` (= odd-r) | V |
| Directions 0..5 | (1,0,-1) (1,-1,0) (0,-1,1) (-1,0,1) (-1,1,0) (0,1,-1); wrap with `(6+d%6)%6` | V |
| Distance | `(|dq|+|dq+dr|+|dr|)/2` | V |
| Pointy layout | forward `[√3, √3/2; 0, 3/2]`, inverse `[√3/3, -1/3; 0, 2/3]`, start angle 0.5 | V |
| Pixel→hex | undo origin, then size, then multiply by the inverse; `hex_round` resets the component with the largest rounding error | V |
| Line | N+1 lerps, `step=1/max(N,1)`; nudge endpoints (+1e-6, +1e-6, −2e-6) | V |
| Ring, spiral | start `center+dir(4)·radius`, `radius` steps per direction (not valid for radius 0); N rings hold `1+3N(N+1)` hexes | V |
| Range with obstacles, FOV | Range: distance-limited flood fill. FOV: line to each hex in range, blocked if a line hex blocks | V |
| Pathfinding | A* unchanged on hexes; heuristic = distance × minimum step cost | V |

### 1.2 Movement and pathfinding

| Source | Fact | Flag |
|---|---|---|
| Red Blob A* | Optimal if the heuristic never overestimates. Exit when the goal is *popped*, not pushed, because pushing breaks with costs. Binary heap with duplicate entries | V |
| Unciv `UnitMovement.kt` | Per-turn Dijkstra bounded by MP. A multi-turn path repeats it from each turn's edge tiles. Unknown tiles cost 1. A unit can always enter an adjacent tile | V |
| Civ VI movement (Civ Wiki) | MP paid *before* entering (Civ V needed only a fraction). "Units with full Movement can always move 1 tile". Woods, rainforest, hills, marsh 2; hills+woods/rainforest 3. Impassable: mountains, most natural wonders, ice, enemy city and encampment tiles. Actions need MP left and use it all | V |
| Civ VI rivers | "2 Movement plus the Movement cost of the destination", but the same page gives hills+woods across a river as 6 and says a tunnel costs "the same as crossing a River: 3". The page contradicts itself | V |
| Civ VI embark | 3 MP, or all if fewer; 1 MP from a harbor or coastal city centre. Ocean needs Cartography. Embarked MP 2 (+1 Square Rigging, +2 Steam Power, +1 Combustion). All sea units +1 MP at Mathematics | V |
| Civ VI ZOC | Entering an enemy-adjacent tile ends movement (attacks and pillaging still allowed). Starting in ZOC allows leaving. Cavalry and naval raiders ignore ZOC. No ZOC across rivers. Civilians lose all MP on entering. City centres and encampments exert ZOC | V |
| Civ VI stacking | 1 military + 1 civilian + 1 support. Pass through friendly or neutral units with enough MP and a visible far tile. Traders ignore ZOC | V |
| Civ VI combat | `30·e^(0.04·Δstrength)·rand(0.8–1.2)` (community-derived). The attack dialogue lists both sides' modifiers and projected HP loss | V |

### 1.3 Architecture precedents

| Source | Lesson | Flag |
|---|---|---|
| Unciv docs | One root `GameInfo` (civs→cities; tile map→tiles→units). The ruleset is not serialized. Saves keep names, not pointers, and `setTransients` rebuilds the links. Layered rendering draws each layer for all tiles before the next; atlases ≤2048² | V |
| Unciv `Simulation.kt` | Headless AI-vs-AI. Wins by civ and victory type, win turn, stats at `statTurns`, binomial p-value, A/B experiment groups. "Running 200-400 Sims is usually a good baseline" | V |
| civ-clone (TypeScript, 621 repositories) | Engine "apart from any renderer, so it can run a headless, AI-driven game". The whole engine runs in a Worker and the page applies `gameDataPatch`es. Its TODO documents the resulting leaks (listeners, cached canvases, a ~160 MB city canvas) and once-per-frame rebuilds | V |
| freeciv-web | A C server owns the rules. The JS client has about 50 domain files (city, unit, tech, diplomacy, control, savegame, replay), with separate `2dcanvas/` and `webgl/` renderers | V |
| Game Programming Patterns, "Command" | "the AI code simply emits Command objects"; the same stream serves input, AI, network and replay | V |
| boardgame.io | Moves must be pure, so `Math.random()` is banned. The PRNG state lives in game state with a configurable `seed` | V |
| bryc PRNG survey | sfc32 is the "best 2^128 state JS PRNG" and passes PractRand. mulberry32 skips about 1/3 of 32-bit values | V |
| MDN `Math` | "Many Math functions have a precision that's implementation-dependent… different browsers can give a different result" | V |

### 1.4 Platform and tools

| Topic | Fact | Flag |
|---|---|---|
| localStorage | 5 MiB per origin; `QuotaExceededError` when full | V |
| IndexedDB | Chrome up to 60% of disk; Firefox min(10% of disk, 10 GiB). `navigator.storage.persist()` exempts the origin from eviction. Safari deletes script data after 7 days of browser use without interaction (tracking prevention on) | V |
| Workers | Structured-clone copies; transferring an ArrayBuffer is zero-copy; no DOM; `terminate()` | V |
| CompressionStream | gzip and deflate; works in workers; Baseline since May 2023 | V |
| Vite | `new Worker(new URL('./w.ts', import.meta.url), {type:'module'})` or `?worker` import | V |
| Canvas 2D (MDN, web.dev) | Offscreen pre-render; layered canvases; integer coordinates; no scaling in `drawImage`; avoid `shadowBlur` and per-frame text; `alpha:false`; scale by `devicePixelRatio` | V |
| PixiJS v8 | Batches ≤16 textures. "Culling is disabled by default" (`cullable`). Static Graphics are fastest. BitmapText for changing text. `cacheAsTexture()` fails silently above the maximum texture size (often 4096²); refresh with `updateCacheTexture()` | V |
| Vitest | Default environment is Node | V |
| Playwright | `toHaveScreenshot()` makes the baseline on the first run. Rendering varies by OS, browser, hardware and headless mode, so use the baseline's environment. `threshold` defaults to 0.2; `maxDiffPixels` available. `page.evaluate`, `addInitScript` | V |
| Headless WebGL | Chromium SwiftShader: `--use-gl=angle --use-angle=swiftshader` | V |

### 1.5 Measured (Deno 2.9.8 / V8 15.0, `research/_work/tech-arch/scripts/bench.ts`) M

Synthetic 80×50 state: 250 units, 40 cities, 2,000 events, explored arrays for 4 civs.

| Operation | Result |
|---|---|
| JSON size; stringify / parse | 894 KiB; 1.6 ms / 4.3 ms |
| `structuredClone` | 9.0 ms |
| gzip (CompressionStream) | 43 KiB in 20 ms (synthetic data compresses unusually well; expect 100–250 KiB in a real game) |
| Turn-aware A*, binary heap | 0.24 ms and about 750 nodes per path (average of 200 random land pairs) |
| Visibility, 250 units, radius 3, with line of sight | 1.9 ms |

### 1.6 Civ UI facts

| Item | Fact | Flag |
|---|---|---|
| Civ VI lenses | 10 manual (Religion 1, Continent 2, Appeal 3, Settler 4, Government 5, Political 6, Tourism 7, Loyalty 8, Empire 9, Power 0) plus the automatic District/Wonder placement lens, which shows valid owned tiles and valid unowned tiles in workable range. Map search was added in 2019 | V |
| Settler, loyalty, religion lenses | Settler: red cannot settle; dark green fresh water (+3 housing); light green coast (+1); grey neither; loyalty-pressure numbers. Loyalty and religion: arrows from sources, thicker when stronger | V |
| Civ VI control bindings | Listed in 3.10 | V |
| End-turn button | Shows the pending blocker. A hidden support unit can stall "Unit Needs Orders" (CivFanatics, November 2016; workarounds were reloading or cycling units) | V |
| Civ V map | Offset rows, plot index `x+y·w`, river flags on the E/SE/SW edges, wraps on X or Y but not both. Directions are NE/E/SE/SW/W/NW, so hexes are pointy-top | V |

## 2. Player feedback

- **Consensus: Civ VII's launch UI.** Firaxis: "Our top priority is improving the UI" (intuitive interactions, "improving map readability", polish). Kotaku (7 February 2025) reported Steam "Mixed", under 47% positive, quoting "The UI is total slop" and menus that "lack key information". GamesRadar's headline gave 44% positive. Patch 1.1.0 (March 2025) was incremental (tooltips kept on screen, scrollbars, tree alignment). `player-feedback.md` adds "doesn't tell you things you need to know".
- **Consensus: Civ VI hides information it already computes.** PC Gamer, "14 tiny things" (Evan Lahti, November 2016):
  - #1 adjacency cannot be checked "mid-game";
  - #2 "My kingdom for a tooltip";
  - #3 how amenities are split is unexplained;
  - #5 six-tile range effects are never visualized;
  - #6 camera snaps to units;
  - #10 hidden unit list;
  - #11 tile swapping "buried";
  - #12 Reports button found "about 40 hours in";
  - #13 inputs during turn processing "don't resolve";
  - #14 housing not visualized.
- **Recurring: CivFanatics "Let's talk UI" (July 2017).** Raised by several posters:
  - no access to deals during an AI proposal ("my biggest annoyance");
  - no turns-remaining on deals or routes;
  - "extra clicks";
  - no build queue;
  - hard-to-read war status.
  Single posters: bombardment hard to click, ungrouped city-state war notices, re-picking production in 8–12 cities. The thread's original poster disagreed: "the UI feels very efficient".
- **CQUI's feature list shows what was missing:**
  - smart banners (turns to grow, housing, districts);
  - plot-yield tooltips;
  - unit actions not hidden;
  - luxuries in the top bar;
  - policy reminders;
  - right-click end turn;
  - a trade screen with route turn counts, sorting and repeat;
  - a deal screen that tracks resources;
  - more lenses (Builder, Scout, Barbarian, Resource, Wonder, Adjacency Yield, City Overlap).
- **Recurring: AI turn waits and micromanagement** (`player-feedback.md`: "resolve AI turns in about a second", "explain every number").
- **One-off: some players reject dense mod UIs.** One poster went back to vanilla over CQUI.
- **Praise:** Civ V's interface as "brilliant, clear"; Civ VI city switching as smoother than IV or V; Civ VI's attack dialogue as "your all-important source of information".

## 3. Recommendations for our game

### 3.1 Architecture

- **State:** one serializable plain-data `GameState` (ids, no cycles, no classes). It changes only through `applyCommand(state, cmd, rules) → GameEvent[]`, which is deterministic.
- **Commands:** the UI and the AI emit the same `Command` objects.
- **Main thread:** holds the authoritative state in a `GameController`. The UI reads it through selectors, and human commands apply synchronously.
- **AI worker:** at end of turn the state is cloned to a Web Worker (9 ms), which plans each AI civ on its copy and streams back `{civId, commands}`. The main thread re-applies them through the same validator and animates the resulting events. Dev builds compare hashes.
- **Randomness:** the PRNG state lives in the state; rules never touch `Math.random`, `Date`, or transcendental `Math`.
- **Rejected alternative:** civ-clone's whole-engine-in-worker design with a patch protocol produced a documented run of leaks and rebuild work, and it adds latency to human moves.

### 3.2 Modules (strict DAG)

| Module | Responsibility | Imports |
|---|---|---|
| `core/hex` | axial/cube, directions, distance, ring, spiral, line, pixel↔hex, odd-r index | — |
| `core/rng` | sfc32; state `[a,b,c,d]` kept in GameState; `int`, `pick`, `shuffle` | — |
| `core/tables` | build-time integer tables (combat damage by Δstrength, growth curves) | — |
| `rules/data` | ruleset JSON (terrain, units, buildings, districts, techs, policies, beliefs, civs, city-states, wonders), schema-validated at load | core |
| `rules/state` | types, `createGame`, `checkInvariants`, `hashState` (FNV-1a of canonical JSON), serialize, `migrations[]` | core, data |
| `rules/map` | tile queries, rivers, adjacency, territory, visibility | state |
| `rules/movement` | `stepCost`, `reachable`, `findPath`, ZOC, embarking | map |
| `rules/combat` | strength `Breakdown`, `predict` (min/max), `resolve` (rng), cities | movement |
| `rules/city` | yield breakdowns, growth, queue, districts and adjacency, housing, amenities, loyalty, citizen auto-assign | map |
| `rules/empire` | techs and eurekas, policies, gold, trade, great people, religion, eras, diplomacy, city-states, barbarians, victory | city, combat |
| `rules/turn` | `validateCommand` (reason string), `applyCommand`, `processRound` | rules |
| `ai/*` | per `ai.md` 3.1; returns `Command[]` | rules |
| `host/controller` | state, `dispatch`, event bus, limited undo, autosave | rules, persistence |
| `host/aiWorker` | worker entry plus a `SyncAIHost` (same interface) for Node and tests | ai |
| `host/persistence` | IndexedDB, gzip, file export/import, settings | state |
| `client/render`, `client/anim` | map layers, camera, culling, overlays; display positions **[engine]** | rules selectors, host events |
| `client/ui`, `client/input`, `client/audio` | DOM screens, tooltips, notifications; keymap and modes; event→sound | rules selectors, host |
| `client/debug` | `window.__game`, debug overlays (AI posture, site scores, coordinates) | all |
| `tools/sim` | Node CLI for AI-vs-AI batches | rules, ai |

**Enforcement:**
- `core`, `rules` and `ai` use a separate `tsconfig` with `"lib":["ES2022"]` and no DOM.
- ESLint `no-restricted-imports` blocks `client` and `host` imports from those folders.
- `no-restricted-properties` bans `Math.random/pow/exp/log/sin/cos/sqrt` and `Date.now` there.

### 3.3 Data model

```ts
type Id = number; type Key = string;                  // ids from state.nextId; Keys are ruleset ids
interface Breakdown { total: number; parts: { label: string; value: number }[] }
interface GameState {
  schemaVersion: number; rulesetVersion: string; seed: string; rng: [number, number, number, number];
  turn: number; phase: 'player' | 'ai' | 'processing' | 'ended'; nextId: Id;
  settings: { mapSize: Key; mapType: Key; difficulty: Key; wrapX: boolean };
  map: { width: number; height: number; tiles: Tile[] };          // index = row*width + col (odd-r)
  civs: Civ[]; cities: Record<Id, City>; units: Record<Id, Unit>; tradeRoutes: Record<Id, TradeRoute>;
  religions: { key: Key; founder: Id; holyCity: Id; beliefs: Key[] }[];
  diplomacy: Record<string, Relation>;                              // "a:b", a<b
  greatPeople: { available: Record<Key, Key | null>; claimed: Key[] };
  wondersBuilt: Record<Key, Id>; victory: { winner?: Id; type?: Key; turn?: number };
  log: GameEvent[];                                                 // last 20 turns
  history: { turn: number; owners: string; scores: number[] }[];   // owners = base64 Uint8Array
}
interface Tile {
  terrain: Key; hills: boolean; feature: Key | null; resource: Key | null; river: number; // bits E,SE,SW
  naturalWonder: Key | null; improvement: Key | null; pillaged: boolean; road: boolean;
  owner: Id | -1; city: Id | -1; wonder: Key | null; goodyHut: boolean; camp: boolean;
  district: { type: Key; city: Id; buildings: Key[]; pillaged: boolean } | null;
}
interface Civ {
  id: Id; kind: 'major' | 'cityState' | 'barbarian'; civKey: Key; isHuman: boolean; alive: boolean;
  capital: Id | -1; originalCapitalTile: number; gold: number; faith: number;
  techs: Key[]; researching: Key | null; techProgress: Record<Key, number>; eurekas: Key[]; techQueue: Key[];
  policies: Key[]; cultureStored: number; projectProgress: Record<Key, number>;
  gpPoints: Record<Key, number>; eraScore: number; age: 'normal' | 'golden' | 'dark' | 'heroic';
  pantheon: Key | null; religion: Key | null; envoys: Record<Id, number>;
  explored: string;                                                 // base64 bitset; `visible` is derived
  lastSeen: Record<number, { owner: Id; city?: Id; improvement?: Key }>;
  ai?: { posture: string; target?: Id; personality: number[]; memory: Record<string, number> };
}
interface City {
  id: Id; owner: Id; originalOwner: Id; name: string; tile: number; population: number;
  food: number; production: number; queue: { item: Key; tile?: number }[]; buildings: Key[];
  worked: number[]; locked: number[]; specialists: Record<Key, number>;
  hp: number; wallHp: number; loyalty: number; followers: Record<Key, number>; founded: number;
}
interface Unit {
  id: Id; owner: Id; type: Key; tile: number; hp: number; moves: number;   // quarter-MP (1 MP = 4)
  xp: number; promotions: Key[]; embarked: boolean; fortifyTurns: number; charges?: number;
  order: null | { kind: 'sleep' | 'fortify' | 'alert' | 'explore' | 'build' | 'goto'; target?: number; path?: number[] };
}
interface Relation {
  status: 'peace' | 'war' | 'alliance'; since: number; openBorders: [boolean, boolean];
  defensivePact: boolean; denouncedTurn: [number, number];
  deals: { id: Id; endsTurn: number; terms: DealTerm[] }[];
  attitude: [Record<Key, number>, Record<Key, number>];             // itemised, decaying
}
type DealTerm = { from: Id; kind: 'gold' | 'goldPerTurn' | 'resource' | 'openBorders' | 'peace' | 'pact' | 'alliance' | 'jointWar'; amount?: number; key?: Key; target?: Id };
interface TradeRoute { id: Id; trader: Id; from: Id; to: Id; path: number[]; endsTurn: number }
```

**Model rules:**
- Hot derived data (`visible`, cost caches, AI danger maps) lives in transient typed arrays keyed to `state.version` and is never saved (the Unciv transient pattern).
- Iterate through sorted id lists, and give every sort an `id` tie-breaker.

### 3.4 Commands, events, determinism

- **Commands:**
  - Units: `MoveUnit{unit,path}`, `Attack`, `RangedAttack`, `FoundCity`, `SetOrder` (fortify/sleep/alert/skip/explore), `BuildImprovement`, `BuildRoad`, `Pillage`, `Promote`, `Upgrade`, `Delete`, `UseGreatPerson`, `StartTradeRoute`, `SpreadReligion`.
  - Cities: `SetQueue`, `PlaceDistrict{city,key,tile}`, `Buy`, `BuyTile`, `AssignCitizen`, `LockTile`, `SwapTile`.
  - Empire: `SetResearch`, `QueueResearch`, `AdoptPolicy`, `FoundPantheon`, `FoundReligion`.
  - Diplomacy: `ProposeDeal`, `RespondDeal`, `DeclareWar`, `MakePeace`, `Denounce`, `SendEnvoy`.
  - `EndTurn`.
- **Events:** `UnitMoved`, `CombatResolved{dmgA,dmgD,killed}`, `CityFounded`, `CityCaptured`, `CityGrew`, `BuildingCompleted`, `WonderCompleted`, `TechResearched`, `EurekaTriggered`, `PolicyAdopted`, `GreatPersonBorn`, `ReligionSpread`, `LoyaltyFlipped`, `AgeStarted`, `WarDeclared`, `DealProposed`, `TileRevealed`, `BarbarianSpawned`, `VictoryAchieved`. Events drive the UI, sound, animation and log.
- **Determinism:** `+ − × ÷ floor round` are identical across engines; MDN says transcendental `Math` functions are not.
  - Civ VI's `30·e^(0.04Δ)` and any `n^1.5` growth term become committed integer tables generated by a build script.
  - Movement is stored in quarter-points so road costs of 0.5 and 0.25 stay integers.
  - Combat draws exactly one random number. `predict()` never touches the RNG and shows the 0.8 and 1.2 extremes of the damage band.
  - AI tie-breaks use their own generator seeded from `(seed, turn, civId)`.

### 3.5 Hex and map conventions

| Item | Rule | Derivation |
|---|---|---|
| Orientation | Pointy-top, odd-r storage, axial in algorithms; `idx = r*W + q + (r-(r&1))/2` | Civ V/VI layout; Red Blob storage |
| Size | `size` 32 px at zoom 1: 55 px wide, 48 px row step. 80×50 map ≈ 4,461×2,416 px | Red Blob matrix. Above a 4096² texture, so bake chunks |
| Rivers | 3 edge bits per tile (E, SE, SW); the other 3 edges are read from the neighbours | Civ V |
| Wrap | Off by default. With `wrapX`: `dist = min(d(a,b), d(a,b±(W,0)))`; neighbours wrap the column; edge chunks are drawn twice | Simplest; a 4-civ map does not need it |
| Vision | Recompute the full visible set per civ after each move (1.9 ms); `explored` saved as a bitset; line of sight by Red Blob line drawing with the nudge; blocking rules from the map-generation report | measured |

### 3.6 Movement rules (from Civ VI)

| Rule | Value |
|---|---|
| Cost | flat 1; hills, woods, rainforest, marsh 2; hills+woods/rainforest 3. Impassable: mountains, natural wonders, enemy city and encampment tiles, closed foreign borders |
| River | +2 on top of the destination cost (flat across a river = 3, which ends an ancient unit's move); classical-tier roads bridge rivers. Simplifies the wiki's inconsistent values |
| Roads | `trade-citystates-wonders.md` 3.2: road to road costs 1 MP, then 0.5, then 0.25; the tier belongs to the moving civ |
| Payment | pay before entering; a unit with **full MP may always enter one adjacent passable tile** |
| Embark | 3 MP or all remaining; 1 MP via own city centre or harbor; needs the embark tech; ocean needs the cartography-equivalent tech |
| ZOC | Civ VI exactly (1.2) |
| Stacking | 1 military + 1 civilian. No support class, which removes the hidden-unit stall. Pass through own units; swap with one command |
| Attack | needs ≥1 quarter-MP; uses all MP; a melee attacker advances on a kill |

**Algorithms:**
- `reachable(unit)`: Dijkstra bounded by MP, with the full-MP exception; returns `{tile: movesLeft}`.
- `findPath`: A* with priority `turns·1000 + mpSpent`. Each node carries `movesLeft`; when a step costs more than `movesLeft` and the unit is not at full MP, roll over to the next turn. Heuristic = distance × the cheapest step the moving civ can have, in quarter-MP: 4 without roads, 2 or 1 with its road tier. It never overestimates.
- Unexplored tiles cost 1 (Unciv). Visible enemy units and remembered enemy cities block.
- `goto` orders store the path and re-validate it each turn. If blocked, re-path; if no path remains, wake the unit and notify.
- Cache `reachable` until the state version changes.

### 3.7 Turn loop

| Phase | Behaviour |
|---|---|
| Player | Commands apply instantly; events go to the animation queue. Undo the last move only if it revealed nothing and caused no combat |
| End turn | Blocked, in order, by: choose research → empty production queue → units needing orders (MP>0, no order) → blocking choices (pantheon, beliefs). Clicking jumps to the blocker. Shift+Enter force-ends after a confirmation (Civ VI). Policy, great person, envoy and promotion prompts are non-blocking badges (CQUI's policy reminder) |
| AI | Worker plans AI civs in fixed order, then city-states, then barbarians, and streams commands. The main thread animates **only events visible to the player**, at 2×, with "quick movement/combat" options. Camera and all screens stay usable read-only; command buttons show "AI turns in progress" (PC Gamer #13). Esc or Space flushes playback |
| Round | In civ-id order: yields → growth → production → research and culture → loyalty → religion → great-person points → era score; then barbarians and victory checks; `turn++`; reset MP and heal; autosave |

- **Budget:** the AI phase finishes in ≤1 s on 80×50, excluding animation (≤50 ms per civ, `ai.md` 3.7).
- **Animation:** the logical state runs ahead of the display. Sprites read display positions (about 120 ms per tile, then combat lunge and damage numbers).
- **Camera:** never snaps (PC Gamer #6). It pans only when the selected unit is off-screen. Auto-cycle of units is an option, off by default.

### 3.8 Save and load

| Item | Rule |
|---|---|
| Store | IndexedDB `saves`: `{id, meta:{name, civ, turn, savedAt, schemaVersion, rulesetVersion, seed}, data: gzip Blob of canonical JSON}` |
| Slots | 10 rolling autosaves (Civ VI keeps 10, per CivFanatics), quicksave F5/F6, named saves, `.civsave` file export/import |
| localStorage | settings only, in try/catch |
| Durability | `navigator.storage.persist()` on first save; show usage from `estimate()`; prompt for file export because of Safari's 7-day eviction |
| Versioning | integer `schemaVersion`; `migrations[n]` upgrades n→n+1; CI loads one fixture per old version and runs `checkInvariants`. Ruleset keys are never renamed without a migration |
| Replay | optional `commands[]` with the setup re-runs the game (dev tool; same build only). The player-facing replay map uses `history` |

### 3.9 Map rendering

| Layer (bottom→top) | Content | Redraw |
|---|---|---|
| Terrain, features, rivers | baked per 16×16-tile chunk (≈915×784 px) | on change |
| Improvements, districts, roads | sprites | chunk dirty flag |
| Borders | owner-coloured edge lines; dashed when borders are open | ownership change |
| Overlays | yields (Y), resources (Q), grid (G), lenses, adjacency numbers, move range, path with turn numbers, attack targets, work radius | mode or selection |
| Units | sprite, HP bar, owner ring, order icon | per frame while animating |
| Fog | unexplored black; explored dimmed 50% with `lastSeen` contents | visibility change |
| City banners | name, population, turns to grow, production and turns, loyalty bar below 100, religion, HP | city change (DOM or BitmapText) |
| Effects | damage numbers, selection pulse | per frame |

- **Culling and camera:** draw viewport chunks plus a 1-chunk margin (≤20 chunks). Pan with drag, arrows or WASD; edge scroll off by default; wheel zoom 0.5–2× around the cursor; minimap click jumps.
- **Rendering details:** `resolution: devicePixelRatio`; atlases ≤2048²; grid and borders as one static Graphics per chunk.
- **[engine] Canvas 2D:** offscreen canvas per chunk, three stacked canvases, integer coordinates.

### 3.10 Input (Civ VI bindings verified on the Civ Wiki)

| Keys | Action |
|---|---|
| Left click / right click / hover | select; move or attack (hover previews the path with turns, or combat); tile tooltip after 300 ms with yield and adjacency breakdowns |
| Enter, `.`/Z, `,` | next action, next unit, previous unit |
| M A R F V Space B E Del | move, attack, ranged, fortify, alert, skip, found city, explore, delete |
| T, C, L, O, F4, F9, `/` | tech, policies (Civ VI civics key), religion, great people, trade, Civilopedia, eras |
| F1, F2, F3 (ours) | diplomacy, city-states, reports |
| 1–8; Y, Q, G | lenses (religion, settler, loyalty, empire, appeal, political, trade, scout/barbarian); yields, resources, grid |
| F5/F6, Esc, Shift+Enter | quicksave/quickload, close, force end |

Every action also has a button with a hotkey hint and a disabled reason from `validateCommand`. Keys can be rebound.

### 3.11 UI screens (every number is a `Breakdown` with a tooltip)

| Screen | Shows | Controls |
|---|---|---|
| Top bar | science, culture, gold ±, faith, era score, strategic and luxury counts, turn | breakdown tooltips; click opens the related screen |
| Research and culture chips | current tech, turns, eureka state; progress to the next policy | open the tree |
| Unit panel | HP, MP, strength, XP, charges | every action visible |
| End-turn button | Choose research / Choose production / Unit needs orders (n) / Next turn / AI turns… | jumps to the blocker |
| Minimap and lenses | map, viewport rectangle | jump; lens radio buttons |
| Notifications | grouped ("3 city-states joined the war"), turn-stamped; 20-turn log | jump; right-click dismisses |
| City screen | yields, growth turns, housing, amenities with the allocation rule, loyalty, followers, worked tiles, buy-tile costs, buildings | grouped production list with turns; **queue of 5**; buy with gold or faith; work or lock tiles; one-click tile swap |
| District placement | valid tiles with adjacency; hover lists sources and the **change to neighbouring districts**; invalid tiles with reasons; removal warnings | click places, Esc cancels |
| Tech tree | 6 era columns, about 40 nodes, cost, turns, eureka condition, unlocks | click queues the prerequisite path; search |
| Policies | Civ V-style trees, next cost, finishers, culture-victory counter and project | adopt |
| Diplomacy | attitude **number with itemised, decaying reasons**; status and turns left on every deal and pact | war (consequence preview), denounce, deal, pacts, joint war |
| Deal screen | tradables both sides (gold, gold per turn, luxuries showing "you have N", strategics, borders, peace, pacts); acceptance meter; active deals; reachable during AI proposals | add, "what would you want?", accept, counter |
| Religion; Great people | beliefs, followers per city; every great person with abilities and every civ's progress on one page | found or choose; claim |
| Trade routes | active routes with yields and **turns left**; sortable destination list with path preview | start, repeat |
| City-states; Victory; Eras | suzerain, envoys, quests; per-civ progress on all three victories with a warning near a win; era score thresholds | send envoy |
| Reports (visible button) | sortable cities, units (needs orders), resources, gold | jump |
| Combat preview | both strengths with modifiers; HP-loss range for each side; kill or capture; ranged "no retaliation" | — |
| Setup, saves, options, end | options: keymap, animation speed, auto-cycle, UI scale 75–150%, colour-blind palette. End screen: graph, replay map, "Keep playing" | — |
| Civilopedia | generated from ruleset JSON | search |

### 3.12 Performance pitfalls and engine variants

1. No per-frame Text. Yield icons are atlas sprites cached per chunk.
2. No full redraw on state change; use event-driven dirty flags.
3. No DOM node per tile. DOM only for panels and up to about 60 banners.
4. Panels subscribe to `controller.version`, memoize selectors, and render at most once per frame.
5. No state cloning for UI reads.
6. Size caches and canvases to what is shown (civ-clone's 160 MB canvas). Unsubscribe listeners when a screen closes.
7. **[engine]** Phaser: the same layers become containers or RenderTextures, and the DOM UI is kept. Godot: keep the pure-rules module, use threads instead of the worker, `user://` instead of IndexedDB, and GUT plus headless `--script` simulations instead of Vitest.

### 3.13 Test strategy

| Level | Content | Gate |
|---|---|---|
| Unit (Vitest/Node) | Hex property tests: `dist(h, neighbor)=1`, six rotations = identity, pixel round-trip. Also costs, ZOC, embarking, combat tables, yields and adjacency, using an ASCII map builder `makeState(["g h~ w", …])` | every PR |
| Invariants | after every command in tests and dev: ≤1 military and ≤1 civilian per tile, passable tiles, city tiles owned, worked tiles in territory, no negative stocks, unique ids, unchanged after serialize→parse | every PR |
| Determinism | same seed twice for 60 turns; save and load at 30; worker vs `SyncAIHost`. All give equal hashes | every PR |
| Golden | 3 seeds × 100 AI turns; per-turn hash plus summary in `tests/golden`; regenerate with `golden:update`, explained in the PR | every PR |
| Simulation | 4 AI civs, random civs and seat order (Unciv). Report wins by civ and victory type, victory-turn median and IQR, cities, techs, policies and population at turns 50/100/150, first war, exceptions, idle settlers, p95 AI ms | PR: 10 games, 0 exceptions, every game won by turn 350. Nightly: 200 games, median victory turn 150–200, no civ above 1.5× fair share, binomial p-value |
| Migrations | load committed old saves | every PR |
| Browser smoke (Playwright Docker image) | `?seed=42&debug=1&noanim=1`; wait for `__game.ready`; found city; set production; 5 turns; save, reload, load; equal hash; 0 console errors | every PR |
| Visual | `toHaveScreenshot` of map, city, tech tree and deal screens from fixtures; `maxDiffPixels` 200, threshold 0.2; SwiftShader, or a `?renderer=canvas` fallback | every PR |
| Performance | scripted pan over a revealed 80×50 map; rAF p95 logged, fail above 33 ms on CI; AI phase ≤1 s | nightly |

**Debug API** (`?debug=1`): `window.__game = {ready, getState, dispatch, hash, loadFixture, newGame, endTurn(n), runAI(n), revealMap, setCamera(q,r,z), hexToScreen, screenToHex, openScreen, errors}`. A coding agent verifies in this order:
1. Vitest.
2. Simulation smoke.
3. Dev server.
4. Playwright: fixture, then `hexToScreen` clicks.
5. Screenshots, which it inspects.
6. State assertions through `getState()`, not pixels.

## 4. Open questions and risks

- **Renderer choice** changes the layer implementation, not the layer design. Headless WebGL may be flaky, so keep the Canvas 2D screenshot fallback.
- **Map wrap:** decide before map generation; adding it later touches distance, neighbours and rendering.
- **Yields as floats** (economy.md) stay deterministic with basic operations only; integer tenths avoid display rounding drift.
- **River cost** of +2 is a deliberate simplification of inconsistent wiki values.
- **UI scope is the largest risk** (about 20 screens; `player-feedback.md`: Unciv 56% vs Polytopia 95%, "DON'T port full Civ rules onto a thin UI"). Build the breakdown tooltips and the city, placement and diplomacy screens early.
- **Safari eviction** can lose saves; offer file export.
- **Command replays** break across builds.
- **Dense UIs split opinion;** keep the defaults uncluttered.

## 5. Sources

- Red Blob Games: https://www.redblobgames.com/grids/hexagons/ ; …/hexagons/implementation.html ; …/pathfinding/a-star/introduction.html ; …/a-star/implementation.html
- Civ Wiki (MediaWiki API, `action=parse&prop=wikitext`): Movement (Civ6), Zone of control (Civ6), Lens (Civ6), Control bindings (Civ6), Combat (Civ6) — https://civilization.fandom.com/api.php
- https://modiki.civfanatics.com/index.php/Map_and_terrain_(Civ5) ; CivFanatics `Map.PlotDirection` threads
- Unciv https://github.com/yairm210/Unciv : docs/Developers (Project-structure-and-major-classes, Saved-games-and-transients, Map-rendering, Testing-AI-changes); UnitMovement.kt; Simulation.kt
- civ-clone https://github.com/civ-clone/civ-clone ; web-renderer docs/architecture-overview.md and TODO.memory-performance.md
- freeciv-web https://github.com/freeciv/freeciv-web ; OpenCiv https://github.com/RyanGrieb/OpenCiv
- https://gameprogrammingpatterns.com/command.html ; boardgame.io docs/documentation/random.md ; https://github.com/bryc/code/blob/master/jshash/PRNGs.md
- MDN (Math; Storage quotas and eviction criteria; Using Web Workers; Compression Streams API; Optimizing canvas); https://web.dev/articles/canvas-performance
- PixiJS v8 guides (performance-tips, cache-as-texture); Vite features; Vitest environment; Playwright test-snapshots and evaluating; Chromium docs/gpu/swiftshader.md
- https://civilization.2k.com/civ-vii/news/message-from-firaxis-games/ ; https://kotaku.com/civ-7-civilization-6-steam-reviews-ui-early-access-1851757977 ; GamesRadar 44% headline; Civ VII 1.1.0 notes (via search)
- https://www.pcgamer.com/14-tiny-things-that-drive-me-crazy-about-civ-6/
- https://forums.civfanatics.com/threads/lets-talk-ui.619729/ ; https://forums.civfanatics.com/threads/stuck-on-unit-needs-orders.604642
- https://github.com/JamieNyanchi/CQUI_Community-Edition
- Internal: research/player-feedback.md, ai.md, economy.md, trade-citystates-wonders.md
