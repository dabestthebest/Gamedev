# Victory, defeat, game setup, difficulty, turn structure and game end (VIC)

How a game is set up, created, played turn by turn and ended: setup options and validation, starting units, the four difficulty levels, the turn as the player experiences it (consistent with `architecture.md` 2.9 and Table 3.11), elimination, the domination, science, culture and conquest victories, victory warnings and progress, retiring and playing on, the display score and Hall of Fame, history and replay data, and save, load and autosave. The culture victory's eligibility and project are `culture-policies.md` 2.8 (POL-700 to POL-760); this document records that victory and issues its warnings. Screens are `ui-ux.md`'s. Content IDs come from `content-registry.md` (REG).

## 1. Purpose and player experience

A game should end between turns 150 and 200 (decision 4, ruling A17) with a clear, earned, never surprising result, and the end should feel like an ending: summary, graphs, replay, Hall of Fame, and the choice to keep playing. Every victory is a race to a fixed target shown from turn 1, every rival's progress is visible, and every last step is announced to everyone.

Feedback answered (`research/player-feedback.md` 2.1 and 3.1, `research/world-systems.md` 2, `research/_check-completeness.md` G1 to G5):

| Complaint | Answer |
|---|---|
| "A surprise ending to a 20-hour 4X game is not a good ending" (Soren Johnson); Civ VI gives no milestone alerts | Warnings to every major one clear step before any victory (VIC-620, ruling A16); every living major's progress always shown (VIC-670) |
| The late game is a slog; under half of Civ VI games are finished (Ed Beach); Civ VI's space race: "now I have to wait around 40 turns for no reason" (CFC 647171) | Fixed targets; three components built at once in any Factory cities, the third winning immediately (VIC-500, VIC-540); turn summary (VIC-300); AI turns within 2 s (ruling B12) |
| Culture victory "so incredibly confusing", a moving target | Fixed "x / 20" policies plus one project (POL-700), shown from turn 1 |
| "Dragging units to capitals is so incredibly tedious" | Domination stays "every original capital" (decision 3), but it wins on the capturing command, and the last civilization standing wins by conquest even with domination off (VIC-450) |
| "The AI doesn't get smarter, it just gets more bonuses"; free units under fog felt like cheating | Visible AI percentages of at most +30%, never on wonders; no free settlers or techs; the setup screen shows every number (VIC-160, section 7) |
| AI rushes and barbarian swarms on easy levels | AI war grace of 50 / 24 / 16 / 10 turns; human strength bonus against barbarians (ruling B5) |
| A two-line victory screen was resented; Civ VI's missing replay was "a HUGE disappointment" | End screens with summary, graphs, replay, timeline and Hall of Fame (VIC-880); "Keep playing" (VIC-720) |
| Saves are hard to resume ("the world has moved on"); Safari evicts storage | Autosave every turn, resume summary on load, file export (VIC-310, VIC-910, VIC-950) |
| Opaque numbers | Score and every difficulty modifier are `Breakdown` parts (VIC-760, VIC-160) |
| Micromanagement: "tiresome 'click here, click here' decisions" (Ed Beach) | Only units without any order block the turn, and softly; automated, sleeping and fortified units never do (VIC-290) |

## 2. Rules

"Major" means `Civ.kind = 'major'`; "AI-controlled" a major with `isHuman = false`; "living" means `alive`. The human is CivId 0 (ARCH-230).

### 2.1 Game setup

- **VIC-010** A game is created from a `GameSetup` (architecture.md 3.6) with the fields, values and defaults of table 3.1, built by the setup screen (ui-ux.md) or `__game.newGame`; missing fields take the defaults.
- **VIC-020** `validateSetup(setup, rules): SetupError[]` (exported by `rules/victory`; `SetupError = {key, params}`) applies the checks of table 3.2 in order and returns every failure. `createGame` calls it first and throws the first failure; the setup screen disables Start and shows each failure at its field.
- **VIC-030** **Random choices**, resolved by `createGame` before map generation: (1) `mapType 'random'`: `rngFor(seed, 'setup', 'maptype')` draws `int(0, 1)` as the index into `[maptype.continents, maptype.pangaea]`; (2) the pool is every civilization in ruleset order minus every concrete `civType`; with one generator `rngFor(seed, 'setup', 'civs')`, each player in index order whose `civType` is `'random'` takes `pool[int(0, pool.length - 1)]`, which leaves the pool. `meta.setup` stores the resolved setup and never contains `'random'`; the same input always gives the same `meta.setup` and `hashState` (MAP-140).
- **VIC-040** **Seed:** the trimmed text the player typed, case-sensitive; if empty, the host draws `SEED_RANDOM_LENGTH` characters from `0-9a-z` (ARCH-620).
- **VIC-050** **Game ID:** the host draws `GAME_ID_LENGTH` characters from `0-9a-z` for every new game, Quick start and Restart included. Rules never read it; it keys autosaves and the Hall of Fame.
- **VIC-060** **Linked fields:** changing the map size clamps the opponent count into the size's range and resets the city-state count to the default for the new number of majors (map.md table 3.1), or, if the player edited it, clamps it to the size's maximum. Changing the opponent count does the same to an unedited city-state count.
- **VIC-070** **Presets.** *Quick start*: the last started setup (VIC-080) with a new seed and game ID. *Learn to play*: `mapsize.small`, 1 opponent, `diff.chieftain`, `maptype.continents`, other fields default, tutorial lessons on (a setting, ui-ux.md). *Restart* (game menu, only while `meta.turn = 1`): the host discards the game without a Hall of Fame record and creates one from the same raw setup with random choices re-resolved, a new seed and a new game ID.
- **VIC-080** The host keeps the raw values of the last started setup, `'random'` choices included, in settings (`SETTINGS_KEY`, field `lastSetup`), read and written inside try/catch; on failure table 3.1's defaults apply.

### 2.2 Game creation and starting units

- **VIC-100** `createGame` sets for every civilization `difficulty = setup.difficulty`, `alive = true`, `eliminatedTurn = null`, and for majors `isHuman = players[i].human`; `players[i]` becomes CivId `i`.
- **VIC-110** **Starting units** (table 3.3) are created for every major after map generation and before the systems' `init` (ARCH-490), with full `moves`. A Warrior is replaced by the civilization's REG-110 replacement (`civ.aztec`: `unit.eagle_warrior`). Each unit, in table order, stands on the first tile of this sequence that is passable land, has a free stacking slot for the unit's layer and holds no unit of another civilization: the start tile `map.starts[civ]`; its ring 1 in direction order 0 to 5; its ring 2 in ARCH-260 ring order. MAP-530 leaves at least 3 passable land tiles in ring 1, so every unit stands on or next to the start (MAP-990) and ring 2 is only a fallback.
- **VIC-120** An AI-controlled major on a level with `aiStartPromotions = 1` calls `grantPromotionLevel` (UNIT-860) once per starting military unit at creation; ai.md picks the promotions on turn 1.
- **VIC-130** Majors start with `STARTING_GOLD` (CITY-740), no techs, policies or cities; `meta.turn = 1`, `phase = 'player'`, `activeCiv = 0`.

### 2.3 Difficulty

- **VIC-150** The four levels are table 3.4 (`difficulties.json`); one level applies to the whole game. The human gets no yield or cost modifier at any level.
- **VIC-160** **AI percentages.** An AI-controlled major gets the effects of table 3.5 (source kind `difficulty`, ID the level, label `BD_DIFFICULTY` with the level name), with `p = aiYieldPct` and `g = aiGrowthPct`: `production.pct` `p` for the item classes listed there, which include `wonder` only when `p < 0` (DIST-820); `yield.pct` `p` on science, culture, faith and gold in the percentage step (CITY-540); `growth.pct` `g` (the `G` of CITY-350); `influence.pct` `p` (CS-300). Food yield, great-person points, era score, combat strength, loyalty, costs and prices are unchanged. An effect whose value is 0 is omitted.
- **VIC-170** **Human bonus against barbarians:** `combat.strength` `humanBarbarianCs` for every combatant of the human whose opponent belongs to `faction.barbarian` (conditions `owner.controller human`, `combat.opponentOwner barbarian`; part label "Difficulty against barbarians", UNIT-530).
- **VIC-180** **War grace:** before turn `warGraceTurn` an AI-controlled major cannot declare war on the human, alone, by starting a joint war or by answering an ally's call; joining a war because the human declared war on its defensive-pact partner is allowed. diplomacy.md enforces this in its war-declaration validation from `rules.difficulties[meta.setup.difficulty]`.
- **VIC-190** **Barbarian border turn:** before turn `barbarianBorderTurn` barbarian units do not enter tiles the human owns (applied by world.md).
- **VIC-200** **AI behaviour fields** `aiTopChoices`, `aiWarMotivation` and `victoryDenialMax` are read only by ai.md (Chieftain AIs choose randomly among their 3 best options and have −10 war motivation; on Chieftain and Prince at most one AI at a time acts against a leader's victory, ruling B11). They change decisions, never rules.
- **VIC-210** Difficulty never changes tech, policy or faith costs (TECH-220, POL-220, REL-810), map generation or city-states.

### 2.4 Turn structure

- **VIC-250** A turn is one round (ARCH-500). `meta.turn` starts at 1 and rises only in round step 25. There is no turn limit; nothing happens at turn 200 (decision 4). The player sees "Turn n"; there are no calendar years.
- **VIC-260** **Order:** the human's turn (player phase); each living AI-controlled major, each living city-state, the Free Cities and the barbarians in ascending CivId (AI phase); then `processRound` (Table 3.11). Eliminated civilizations are skipped.
- **VIC-270** **Turn start:** step 25 sets `turn += 1`, `phase = 'player'`, `activeCiv = 0` and emits `TurnStarted {turn}` (global) and `CivTurnStarted {civ: 0}`. The host then writes the autosave (VIC-910), shows the turn summary (VIC-300) and computes blockers (`getBlockers`). Step 1 emits `RoundStarted {turn}`; step 24 deletes `state.log` entries with `turn <= meta.turn - LOG_KEEP_TURNS`.
- **VIC-280** **Turn end:** `EndTurn {force}` is refused with `ERR_TURN_BLOCKED {kind}` (first blocker in Table 3.11b order) while a hard blocker applies, or any blocker when `force` is false. The host first dispatches the human's standing moves and automation (ARCH-510); a blocker they create refuses `EndTurn`. Applying it emits `CivTurnEnded {civ}`, expires proposals pending to the human (ARCH-410) and activates the next living civilization in CivId order (`phase = 'ai'`, `CivTurnStarted`), or runs `processRound` after the last.
- **VIC-290** **`unitsNeedOrders`** (owner `turn`, soft, human only): one entry per human unit, in ascending ID, with `moves > 0`, `movementLocked = false` and `order = null`; a Trader counts only under TRADE-170. A unit with any standing order (`goto`, `explore`, `automate`, `skip`, `sleep`, `fortify`, `alert`, `heal`) never counts (TILE-690).
- **VIC-300** **Turn summary** ("Since your last turn"): every event emitted after the human's `EndTurn` was applied up to the next `TurnStarted` whose `seenBy` contains the human and whose Table 3.10 consumers include N, grouped by event type in order of first occurrence, each with its jump-to tile, city or unit; not shown when empty. Presentation is ui-ux.md's; AI-phase playback is ARCH-850.
- **VIC-310** **Resume summary** after a load: the newest `RESUME_EVENTS` entries of `state.log` seen by the human with consumer N, newest first; the current research and turns left; the human's city item completing soonest and its turns left; the human's progress line for each enabled victory (VIC-670).
- **VIC-320** During the AI phase the human may pan, select and open every screen; commands are refused with `ERR_TURN_AI_IN_PROGRESS` (ARCH-520).

### 2.5 Elimination

- **VIC-350** A living major M is **eliminated** when (a) `M.originalCapital` is not null and M owns no city, or (b) `M.originalCapital` is null and M owns no `unit.settler`. Founding never triggers (b): reactions run after the founding command, when the city exists.
- **VIC-360** The test runs in the victory system's reactions to `CityTransferred` (for `from`), `CityRemoved` (former owner), `UnitRemoved` and `UnitCaptured` (former owner), and for every living major in CivId order in step 22.
- **VIC-370** **Effects, in order:** `alive = false`; `eliminatedTurn = meta.turn`; every unit of M removed in ascending ID (`UnitRemoved`, cause `eliminated`); `victory.spaceComponents[M]` emptied; `CivEliminated {civ: M, by}` with global scope, where `by` is the taker of M's last city (`CityTransferred.to`) or of its last Settler (`UnitRemoved.by`, `UnitCaptured.to`), else null; then the conquest test (VIC-450). Other systems react (section 6). M's slices stay for history.
- **VIC-380** Majors are never revived (liberation needs a living founder, CITY-840). An eliminated major's original capital still counts for domination.
- **VIC-390** **City-states:** losing its city sets `alive = false` and `eliminatedTurn = meta.turn` without `CivEliminated` (CS-900); a transfer of its city to it with `how = 'liberated'` sets `alive = true`, `eliminatedTurn = null` (CS-920). The Free Cities and barbarians are never eliminated (LOY-500).
- **VIC-400** The human's elimination ends the game (VIC-700).

### 2.6 Domination and conquest

- **VIC-420** The victory types are table 3.6. Domination, science and culture can each be switched off in setup (at least one stays on); conquest is always on. At most one victory is recorded per game (VIC-600).
- **VIC-430** **Required capitals** `R(X)`: the `originalCapital` cities of every major that started the game, living or eliminated, whose `originalCapital` is not null, X's own included. City-states never count (ruling A14).
- **VIC-440** **Domination:** X wins when domination is enabled, X is living with `originalCapital` not null, `R(X)` holds at least 2 cities and X owns all of them. Tested in the reaction to every `CityTransferred` (any `how`) after its elimination test, and for every living major in CivId order in step 22. A pending capture choice does not delay it.
- **VIC-450** **Conquest:** when exactly one major is living, it wins; tested after every elimination and in step 22. If VIC-440 also holds for it, the type is `domination` (ARCH section 5).
- **VIC-460** City-states, the Free Cities and barbarians never win; one holding an original capital blocks every domination until a major takes it.

### 2.7 Science victory

- **VIC-500** The science victory needs the three space components of table 3.7 (ruling A13), each a `project` item costing `SPACE_COMPONENT_COST` production. Different cities may build them at once; there is no launch or travel phase.
- **VIC-510** **Buildable:** component `p` in city `c` of X (CITY-590, evaluated by cities from `ProjectDef` and `state.victory`, ARCH-100) only when all hold: (1) science victory enabled (`ERR_VICTORY_SCIENCE_DISABLED`); (2) X knows `tech.rocketry` (TECH-560); (3) `c` has a complete `dist.industrial_zone` with `bld.factory`, pillaged or not (`ERR_VICTORY_COMPONENT_FACTORY`); (4) `victory.spaceComponents[X]` lacks `p` (`ERR_VICTORY_COMPONENT_DONE`); (5) no other city of X has `p` queued (`ERR_VICTORY_COMPONENT_QUEUED`); (6) `c`'s queue holds no other component (`ERR_VICTORY_COMPONENT_ONE_PER_CITY`). A pillaged Industrial Zone or Factory blocks the item (CITY-670).
- **VIC-520** Components are never bought (CITY-690) and no great person completes them; `production.pct` for class `project` applies (`person.robert_goddard` +15%, AI difficulty); lump production enters under CITY-680.
- **VIC-530** **Completion:** on `ProjectCompleted {city, project, civ}` of a component, `victory.spaceComponents[civ][project] = city`. If `stats[civ]['victory.first_component']` is 0, it becomes 1 and every map tile is revealed to `civ` through map.md's `revealTiles`. Era score: eras-ages.md row 26.
- **VIC-540** When `victory.spaceComponents[X]` holds all three, X wins a science victory (tested in the VIC-530 reaction).
- **VIC-550** **Loss:** when city `c` is transferred away from X (any `how`), every component of X stored in `c` is deleted and `SpaceComponentLost {civ: X, project, city: c}` is emitted with global scope, in table 3.7 order. X may build it again. In-production progress is deleted by CITY-810.

### 2.8 Culture victory

- **VIC-580** The culture victory is POL-700 to POL-760 (20 policies, an Industrial-era tech, then `proj.utopia`, 450, in a Theater Square or Acropolis city). On `ProjectCompleted` of `proj.utopia` the victory system records a culture victory for the city's owner.

### 2.9 Recording, warnings and progress

- **VIC-600** **Recording:** when a victory of type `t` for X qualifies and `victory.winner` is null: `winner = X`, `type = t`, `turn = meta.turn`; `resume` per VIC-610; `meta.phase = 'ended'`; `VictoryAchieved {civ: X, type: t, turn}` (global); then VIC-700. Once `winner` is set, nothing more is recorded. When several qualify in one step, the first in processing order wins (production: ascending CivId, then city ID; POL-760); the engine finishes the reaction chain and skips to step 23 (ARCH-560).
- **VIC-610** **Resume point** `victory.resume = {phase, activeCiv, nextStep}`: outside `processRound`, the current `phase` and `activeCiv` with `nextStep = null`; inside it during step `s`, `{phase: 'player', activeCiv: 0, nextStep: s + 1}`. The rest of step `s` is not run.
- **VIC-620** **Warnings** (ruling A16, table 3.8): when a stage's condition holds for a living major X, its kind is enabled, `winner` is null and the key `${X}:${kind}:${stage}` is not in `victory.warnings`, the key is added (kept sorted) and `VictoryWarning {civ: X, kind, stage, detail}` is emitted with global scope, so every major, X included, receives it.
- **VIC-630** Warnings are tested in the reactions to each stage's trigger events (table 3.8) and for every living major in step 22, issued in CivId order, then table order.
- **VIC-640** **Re-arming:** at the end of every warning test, each key whose condition no longer holds is removed, so the stage can be issued again (a recaptured capital, a lost component, a lost Utopia city). This refines POL-740's "once per civilization and stage" for the `utopia` stage.
- **VIC-670** **Progress:** `victoryProgress(state, viewer)` returns one record per major in CivId order (section 7). Numbers are given for every living major; names, cities and capital holders only for the viewer and majors it has met (diplomacy.md), others appearing as "Unmet civilization". Eliminated majors show "Eliminated on turn n".

### 2.10 Game end, retiring and playing on

- **VIC-700** **End procedure:** after the victory system handles an event or step in which the human was eliminated or a victory was recorded, it emits one `GameEnded {winner, type, humanResult}`: `winner`, `type` from `victory` (null if none); `humanResult` `'eliminated'` if the human was eliminated in this handling, else `'victory'` if the human won, else `'defeat'`. A human elimination sets `phase = 'ended'` and `resume = null`. History then runs once (ARCH-560).
- **VIC-710** **Retire** (owner `turn`): valid for the human (`ERR_TURN_RETIRE_NOT_HUMAN`) while `victory.winner` is null (`ERR_TURN_RETIRE_DECIDED`); sets `retiredTurn = meta.turn`, `phase = 'ended'`, `resume = null` and emits `GameEnded {winner: null, type: null, humanResult: 'retired'}`. It counts as a defeat (ruling A15).
- **VIC-720** **Keep playing:** `ContinueAfterVictory` is valid when `phase = 'ended'`, `winner` is not null, `continued` is false and the human is living (`ERR_TURN_CONTINUE_NOT_ALLOWED`). It sets `continued = true`, restores `phase` and `activeCiv` from `resume`, emits `GameContinued {civ: 0}`, and, if `nextStep` is not null, recomputes the step 2 yields into a fresh `RoundScratch` (step 2 stores nothing) and runs steps `nextStep` to 25 (step 23 updates the existing record, VIC-850); then `resume = null`.
- **VIC-730** After "Keep playing" all rules continue except that no victory, warning or second Hall of Fame record follows. A later human elimination emits `GameEnded {winner: victory.winner, type: victory.type, humanResult: 'eliminated'}` and the game stays ended.
- **VIC-740** After the human's elimination or retirement only `Debug` is accepted (ARCH-560); end screens, loading and the main menu stay available.

### 2.11 Score and Hall of Fame

- **VIC-760** **Score** (ruling A15: display, ranking, Hall of Fame) is `score(state, civ): Breakdown` with the parts of table 3.9 in order, for any major. No rule reads it; the AI may, as a public fact (ARCH-540).
- **VIC-770** **Final score:** the human's score total when `GameEnded` is emitted.
- **VIC-780** **Hall of Fame score:** `hofScore = floor((finalScore + winBonus) x hofPct / 100)`, `hofPct` from table 3.4, `winBonus = HOF_WIN_BONUS + HOF_WIN_BONUS_PER_TURN x max(0, HOF_WIN_BONUS_TURN - victory.turn)` when `humanResult = 'victory'`, else 0.
- **VIC-790** **Rank title:** band `min(7, floor(hofScore / RANK_BAND))` of table 3.10.
- **VIC-800** **Records** (table 3.11) are written by the host to the IndexedDB store `hallOfFame` (ARCH-670) when `GameEnded` is emitted while `continued` is false, replacing any record with the same `gameId`. The store keeps the `HALL_OF_FAME_MAX` best by `hofScore` descending, `turn` ascending, `recordedAt` ascending, deleting any other at once. Without IndexedDB records live in memory (ARCH-680).

### 2.12 History, replay and end-game data

- **VIC-840** **Turn 0:** the victory system's `init` (after city-states exist) appends `TurnRecord {turn: 0, ownerDelta, stats}` with `[tile, owner + 1]` for every owned tile in ascending TileIndex and table 3.12 stats, and writes `history.owners`.
- **VIC-850** **History step** (step 23, and once after a victory or game end): `ownerDelta` lists, ascending, every tile whose owner differs from `history.owners` as `[tile, owner + 1]` (0 = unowned); stats per table 3.12. If the last record's `turn` equals `meta.turn`, that record is updated in place (entries for the same tile replaced, new ones inserted in order, stats replaced); otherwise a record is appended. `history.owners` is rewritten. There is one record per turn.
- **VIC-860** The victory system appends a `MomentRecord` per `MomentEarned` (ERA-600) and a `HistoryMarker` per event of table 3.13, for all civilizations regardless of visibility, never pruned.
- **VIC-870** **Replay:** `replayOwnersAt(state, t)` starts from all tiles unowned and applies the `ownerDelta` of every record with `turn <= t` in order. A city is shown on tile `x` at turn `t` when the latest `cityFounded` or `cityRazed` marker on `x` with `turn <= t` is `cityFounded`. The end-screen replay shows the whole map.
- **VIC-880** **End-game data** (`endGameSummary(state)`): *Summary*: `humanResult`, victory type, winner's civilization and leader, turn, difficulty, map size and type, seed, play time, final score `Breakdown`, `hofScore`, rank title. *Graphs*: each table 3.12 series per major by turn, plus cumulative era score from `history.moments`. *Replay*: VIC-870 frames and markers. *Timeline*: moments and markers by turn. *Final table* per major: result (winner, living, eliminated on turn n), last recorded score, cities, population, techs, policies, wonders, great people recruited, military power, lifetime science and culture (`CivTech.lifetime`, `CivCulture.lifetime`). *Hall of Fame*: VIC-800 records.

### 2.13 Saves, load and autosave

- **VIC-900** Saving is allowed while `phase` is `'player'` or `'ended'` and no AI plan is in flight (during the AI phase only through the debug API, ARCH-700). Format and codec: ARCH-660, ARCH-680; records: table 3.14.
- **VIC-910** **Autosave** (kind `auto`) after `createGame`; after every `processRound` that starts human turn `t` with `(t - 1) mod autosaveInterval = 0` (setting, default `AUTOSAVE_INTERVAL_DEFAULT`, choices 1, 2, 5, 10); and once per `GameEnded`. After a successful write, autosaves beyond `AUTOSAVE_SLOTS` (all games together) are deleted oldest `savedAt` first. A failed autosave shows a toast and never blocks play.
- **VIC-920** **Quicksave and quickload** (F5, F6) use the single record `quick`; quickload without one shows "No quicksave". **Named saves** need a trimmed name of 1 to `SAVE_NAME_MAX` characters (`ERR_SAVE_NAME_LENGTH`); the default is the leader's name and "Turn n"; names may repeat.
- **VIC-930** **Load** refuses with `ERR_SAVE_CORRUPT` (gzip or JSON failure, wrong `format`), `ERR_SAVE_NEWER`, `ERR_SAVE_UNKNOWN_CONTENT` (ARCH-690) or `ERR_SAVE_INVALID` (invariant failure, naming the first). Success follows ARCH-700, then the resume summary; a save with `phase = 'ended'` opens the end screens. **Continue** (main menu) loads the newest save by `savedAt` and is disabled when there is none.
- **VIC-940** **Play time:** whole seconds counted by the host while a game is open and the tab visible, stored in `SaveFile.playSeconds` and `SaveMeta.playSeconds`, restored on load; never in `GameState`.
- **VIC-950** **Export and import:** any save exports as a `.civsave` file; an imported file is decoded as in VIC-930 and, on success, stored as a named save named after the file (truncated to `SAVE_NAME_MAX`) and loaded.

### 2.14 Ownership, state and invariants

- **VIC-970** The `victory` system owns `state.victory`, `state.history`, steps 22 and 23, the events `VictoryWarning`, `CivEliminated`, `VictoryAchieved`, `GameEnded` and `SpaceComponentLost`, stats key `victory.first_component`, condition kind `owner.controller` (`is`: `human` or `ai`; holds when the effect's owner is the human, or an AI-controlled major) and `difficulties.json`. The `turn` system owns `EndTurn`, `Retire`, `ContinueAfterVictory`, the `unitsNeedOrders` blocker, steps 1, 24, 25 and the events `TurnStarted`, `CivTurnStarted`, `CivTurnEnded`, `RoundStarted`, `GameContinued`.
- **VIC-980** **Victory step** (step 22), in order: elimination tests (VIC-360); domination and conquest tests; warning tests; re-arming; VIC-700 if needed.
- **VIC-990** **Invariants** (ARCH-310): `winner`, `type` and `turn` are all null or all set; a non-null `resume` implies `phase = 'ended'`, `winner` set and `continued = false`; every `spaceComponents` city exists and belongs to that civilization; `warnings` is sorted and each key names a major, an enabled kind and a table 3.8 stage; `history.turns` turns ascend strictly from 0; `alive = false` exactly when `eliminatedTurn` is set.

## 3. Data tables

### 3.1 Setup fields (`GameSetup`)

| Field | Values | Default | Where | Effect owner |
|---|---|---|---|---|
| `players[0].civType` | a `civ.*` row or `'random'` | last used, else `'random'` | main | civilizations.md |
| opponents (`players.length - 1`) | Small 1-2, Medium 1-3, Large 2-3 (map.md `civsMin - 1` to `civsMax - 1`) | Small 1, Medium 2, Large 3 | main | this document |
| `players[1..].civType` | `civ.*` or `'random'`; no concrete civilization twice | `'random'` | main, per slot | civilizations.md |
| `mapSize` | `mapsize.small`, `mapsize.medium`, `mapsize.large` | `mapsize.medium` | main | map.md |
| `mapType` | `maptype.continents`, `maptype.pangaea`, `'random'` | `maptype.continents` | main | map.md |
| `difficulty` | `diff.chieftain`, `diff.prince`, `diff.king`, `diff.emperor` | `diff.prince` | main | this document |
| `seed` | 1 to `SEED_MAX_LENGTH` characters, codes 0x21 to 0x7E | random (VIC-040) | main | ARCH-620 |
| `startQuality` | `balanced`, `standard`, `legendary` | `balanced` | advanced | map.md MAP-800 |
| `cityStateCount` | 0 to the size's maximum (5 / 7 / 8) | 3 / 5 / 6 for 2 / 3 / 4 majors (ruling B7) | advanced | city-states.md |
| `barbarians` | `off`, `normal`, `raging` | `normal` | advanced | world.md |
| `villages` | true, false | true | advanced | world.md |
| `victories` | `domination`, `science`, `culture`, each true or false | all true | advanced | this document |
| `religionLimit` | `standard`, `onePerCiv` | `standard` | advanced | religion.md REL-200 |
| `flags` | `continentsTwoPlusTwo`: boolean | build constant (false until ruling B11's landing test passes) | hidden | map.md MAP-120 |
| `gameId` | `GAME_ID_LENGTH` characters `0-9a-z` | host-drawn | hidden | VIC-050 |

### 3.2 Setup validation (VIC-020)

| # | Check | Error key (params) |
|---|---|---|
| 1 | `mapSize` is a `mapsize.*` row | `ERR_VICTORY_SETUP_MAP_SIZE` |
| 2 | `players.length` within the size's `civsMin` to `civsMax` | `ERR_VICTORY_SETUP_OPPONENTS` (`min`, `max` opponents) |
| 3 | `players[0].human` true, every other `human` false | `ERR_VICTORY_SETUP_HUMAN` |
| 4 | every `civType` a `civ.*` row or `'random'` | `ERR_VICTORY_SETUP_CIV` (`index`) |
| 5 | no concrete `civType` twice | `ERR_VICTORY_SETUP_CIV_DUPLICATE` (`civ`) |
| 6 | `mapType` a `maptype.*` row or `'random'` | `ERR_VICTORY_SETUP_MAP_TYPE` |
| 7 | `difficulty` a `diff.*` row | `ERR_VICTORY_SETUP_DIFFICULTY` |
| 8 | `cityStateCount` an integer from 0 to the size's `cityStatesMax` | `ERR_VICTORY_SETUP_CITY_STATES` (`max`) |
| 9 | trimmed `seed` 1 to `SEED_MAX_LENGTH` characters, each code 0x21 to 0x7E | `ERR_VICTORY_SETUP_SEED` |
| 10 | at least one of `victories` true | `ERR_VICTORY_SETUP_NO_VICTORY` |
| 11 | `barbarians`, `villages`, `religionLimit`, `startQuality` allowed values | `ERR_VICTORY_SETUP_OPTION` (`field`) |
| 12 | `flags` only known keys, boolean | `ERR_VICTORY_SETUP_FLAG` (`flag`) |
| 13 | `gameId` matches `^[0-9a-z]{12}$` | `ERR_VICTORY_SETUP_GAME_ID` |

map.md's `ERR_MAPGEN_SETUP` (MAP-110) stays as `mapgen`'s own guard and cannot fire after VIC-020 passes.

### 3.3 Starting units (VIC-110)

| Unit | Count | Who |
|---|---|---|
| `unit.settler` | 1 | every major |
| `unit.warrior` (`unit.eagle_warrior` for `civ.aztec`) | 1 | every major |
| `unit.scout` | 1 | every major |
| `unit.warrior` (as above) | +1 | AI-controlled majors on King and Emperor |
| `unit.builder` | +1 | AI-controlled majors on Emperor |

City-states' cities and units are city-states.md's (CS-060).

### 3.4 Difficulty levels (`difficulties.json`, ruling B5)

`DifficultyDef = { id, aiYieldPct, aiGrowthPct, warGraceTurn, humanBarbarianCs, aiExtraStartUnits: UnitTypeId[], aiStartPromotions, barbarianBorderTurn, aiTopChoices, aiWarMotivation, victoryDenialMax, hofPct, effects: Effect[] }`.

| Field | `diff.chieftain` | `diff.prince` (default) | `diff.king` | `diff.emperor` | Used by |
|---|---|---|---|---|---|
| `aiYieldPct` | -20 | 0 | 15 | 30 | VIC-160 |
| `aiGrowthPct` | -20 | 0 | 15 | 30 | VIC-160 |
| `warGraceTurn` (0.25T / 0.12T / 0.08T / 0.05T, T = `GAME_LENGTH_TARGET`) | 50 | 24 | 16 | 10 | VIC-180 |
| `humanBarbarianCs` | 7 | 5 | 2 | 0 | VIC-170 |
| `aiExtraStartUnits` | none | none | `unit.warrior` | `unit.warrior`, `unit.builder` | VIC-110 |
| `aiStartPromotions` | 0 | 0 | 0 | 1 | VIC-120 |
| `barbarianBorderTurn` | 20 | 0 | 0 | 0 | VIC-190 |
| `aiTopChoices` | 3 | 1 | 1 | 1 | ai.md |
| `aiWarMotivation` | -10 | 0 | 0 | 0 | ai.md |
| `victoryDenialMax` (AIs acting at once) | 1 | 1 | 3 | 3 | ai.md |
| `hofPct` | 50 | 100 | 125 | 150 | VIC-780 |

### 3.5 Difficulty effects (`effects` of each row; omitted where the value is 0)

| Kind | Params | Scope | Conditions |
|---|---|---|---|
| `production.pct` | `pct` = `aiYieldPct`; classes `unitLand`, `unitNaval`, `unitCivilian`, `unitReligious`, `building`, `district`, `project`, `repair`, plus `wonder` only when `aiYieldPct < 0` | `allCities` | `owner.controller ai` |
| `yield.pct` | one each for science, culture, faith, gold; `pct` = `aiYieldPct` | `allCities` | `owner.controller ai` |
| `growth.pct` | `pct` = `aiGrowthPct` | `allCities` | `owner.controller ai` |
| `influence.pct` | `pct` = `aiYieldPct` | `civ` | `owner.controller ai` |
| `combat.strength` | `amount` = `humanBarbarianCs` | `units`, cities and Encampments (UNIT-530) | `owner.controller human`; `combat.opponentOwner barbarian` |

### 3.6 Victory types

| `type` | Condition | Toggle | Rules |
|---|---|---|---|
| `domination` | Own every city of `R(X)` (at least 2) | `victories.domination` | VIC-430, VIC-440 |
| `science` | Hold all three space components | `victories.science` | VIC-500 to VIC-550 |
| `culture` | `proj.utopia` completes | `victories.culture` | VIC-580, POL-700 |
| `conquest` | The only living major | always on | VIC-450 |

### 3.7 Space components (`projects.json`)

`ProjectDef` of these rows: `id`; `kind: 'victory'`; `victory: 'science'`; `tech: 'tech.rocketry'`; `baseCost` 5000 (tenths); `requiresDistrict: 'dist.industrial_zone'`; `requiresBuilding: 'bld.factory'`; `oncePerCiv: true`; `onePerCityGroup: 'launch'`; `repeats: false`; `purchasable: false`.

| ID | Name | Unlocked by | Cost | Built in | Era score |
|---|---|---|---|---|---|
| `proj.launch_booster` | Space Launch: Booster | `tech.rocketry` | 500 | a city with Industrial Zone and Factory | 2 (eras-ages.md row 26) |
| `proj.launch_guidance` | Space Launch: Guidance | `tech.rocketry` | 500 | as above | 2 |
| `proj.launch_capsule` | Space Launch: Capsule | `tech.rocketry` | 500 | as above | 2 |

### 3.8 Victory warning stages (ruling A16)

`missing(X)`: cities of `R(X)` that X does not own; "foreign": in `R(X)` but not X's own.

| Kind | Stage | Condition | Trigger events | `detail` | Re-arms |
|---|---|---|---|---|---|
| `domination` | `capitals` | `missing(X) = DOMINATION_WARNING_MISSING` and X owns at least 1 foreign city of `R(X)` | `CityTransferred` | `held`, `required` | yes |
| `science` | `tree` | X knows all 40 techs | `TreeCompleted` | `techs` | no |
| `science` | `components` | X holds at least `SCIENCE_WARNING_COMPONENTS` components | `ProjectCompleted`, `SpaceComponentLost` | `components` | yes |
| `culture` | `policies` | X has at least `CULTURE_WARNING_POLICIES` policies counted by POL-710 | `PolicyAdopted` | `policies` | no |
| `culture` | `utopia` | a city of X has `proj.utopia` progress above 0 | `ProjectStarted`, `CityTransferred` | `progress`, `cost`, `turnsLeft` (POL-820) | yes |

### 3.9 Score (`score` `Breakdown`)

| Part | Counts | Points each |
|---|---|---|
| `BD_SCORE_CITIES` | cities owned | `SCORE_PER_CITY` |
| `BD_SCORE_CITIZENS` | population of owned cities | `SCORE_PER_CITIZEN` |
| `BD_SCORE_TECHS` | techs known of the 40 | `SCORE_PER_TECH` |
| `BD_SCORE_FUTURE_TECHS` | `futureTechs` (TECH-710) | `SCORE_PER_FUTURE_TECH` |
| `BD_SCORE_POLICIES` | policies counted by POL-710 | `SCORE_PER_POLICY` |
| `BD_SCORE_WONDERS` | world wonders in owned cities | `SCORE_PER_WONDER` |
| `BD_SCORE_DISTRICTS` | complete districts other than City Centers in owned cities, pillaged included | `SCORE_PER_DISTRICT` |
| `BD_SCORE_GREAT_PEOPLE` | `greatPeople.recruited[civ]` | `SCORE_PER_GREAT_PERSON` |
| `BD_SCORE_RELIGION` | 1 if a founded religion has `founder = civ` | `SCORE_PER_RELIGION` |
| `BD_SCORE_CAPITALS` | foreign original capitals owned | `SCORE_PER_FOREIGN_CAPITAL` |
| `BD_SCORE_SPACE` | entries of `victory.spaceComponents[civ]` | `SCORE_PER_SPACE_COMPONENT` |
| `BD_SCORE_ERA` | lifetime era score (ERA-280) | `SCORE_PER_ERA_SCORE` |

### 3.10 Rank titles (VIC-790)

| Band | `hofScore` | Key | English |
|---|---|---|---|
| 0 | 0-199 | `RANK_0` | Wanderer |
| 1 | 200-399 | `RANK_1` | Elder |
| 2 | 400-599 | `RANK_2` | Magistrate |
| 3 | 600-799 | `RANK_3` | Governor |
| 4 | 800-999 | `RANK_4` | Consul |
| 5 | 1,000-1,199 | `RANK_5` | Monarch |
| 6 | 1,200-1,399 | `RANK_6` | Sovereign |
| 7 | 1,400 and above | `RANK_7` | Legend of the Ages |

### 3.11 Hall of Fame record (`hallOfFame` store, host)

`HallOfFameRecord = { gameId, recordedAt (ISO-8601 UTC), buildId, rulesetVersion, seed, civType, leader, difficulty, mapSize, mapType, opponents: CivTypeId[], humanResult, victoryType: 'domination' | 'science' | 'culture' | 'conquest' | null, winnerCivType: CivTypeId | null, turn, finalScore, scoreParts: Record<string, number>, hofScore, rank, playSeconds }`; `turn` is `victory.turn` if a victory was recorded, else the turn the game ended.

### 3.12 History stats (`TurnRecord.stats[civ]`, ARCH `HISTORY_STATS` order)

Majors only; other civilizations, and majors after elimination, get `[]`. Values come from the selectors when the history step runs.

| # | Stat | Definition |
|---|---|---|
| 0 | score | `score` total |
| 1 | science (T10) | civilization science total (CITY-550) |
| 2 | culture (T10) | culture total |
| 3 | gold (T10) | gold income before expenses (CITY-750) |
| 4 | production (T10) | sum of its cities' production totals |
| 5 | military power | `floor(sum of AI_POWER_X100[CS] x HP / 100)` over its land and naval military units (units-combat.md section 8) |
| 6 | cities | cities owned |
| 7 | population | population of owned cities |
| 8 | techs | techs known of the 40 |
| 9 | policies | policies counted by POL-710 |

### 3.13 History markers (`HistoryMarker = {turn, kind, civ, other, tile, subject}`)

| `kind` | From event | `civ` / `other` | `tile` | `subject` |
|---|---|---|---|---|
| `cityFounded` | `CityFounded` | founder / null | city | city ID |
| `cityTransferred` | `CityTransferred` | new / old owner | city | `how` |
| `cityRazed` | `CityRazed` | razer / null | city | city ID |
| `wonder` | `WonderCompleted` | builder / null | wonder | wonder ID |
| `war` | `WarDeclared` between majors | aggressor / target | null | casus belli ID |
| `peace` | `PeaceMade` between majors | `a` / `b` | null | null |
| `religion` | `ReligionFounded` | founder / null | Holy City | religion ID |
| `greatPerson` | `GreatPersonRecruited` | recruiter / null | null | person ID |
| `era` | `WorldEraStarted` | null / null | null | era ID |
| `project` | `ProjectCompleted` of a component or `proj.utopia` | owner / null | city | project ID |
| `eliminated` | `CivEliminated` | eliminated / `by` | null | null |
| `victory` | `VictoryAchieved` | winner / null | null | type |

### 3.14 Save records

| Kind | Record ID | Written by | Kept |
|---|---|---|---|
| `auto` | `auto-<gameId>-<turn>-<tag>-<tabSession>`, `tag` = `start` (creation, turn start) or `end` (`GameEnded`) | VIC-910 | newest `AUTOSAVE_SLOTS` of all games |
| `quick` | `quick` | F5 | 1, overwritten |
| `named` | `named-<gameId>-<savedAt in ms>` | save dialog, import | until deleted |

`SaveMeta` (ARCH-670) gains `gameId`, `ended` (`phase = 'ended'`) and `playSeconds`; `SaveFile` gains `playSeconds`.

## 4. Constants

Game constants live in `data/rules/constants/victory.json`, those marked (host) in `src/host/constants.ts`. `AUTOSAVE_SLOTS` (10), `LOG_KEEP_TURNS` (20), `SAVE_DB_NAME` and `SETTINGS_KEY` are architecture.md's.

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `SPACE_COMPONENT_COST` | 500 | production per component | 350 to 700 | ruling A13 |
| `SCIENCE_WARNING_COMPONENTS` | 2 | components | fixed | ruling A16 |
| `DOMINATION_WARNING_MISSING` | 1 | capitals | fixed | ruling A16 |
| `GAME_LENGTH_TARGET` | 200 | turns | fixed | decision 4; T of ruling B5 |
| `SCORE_PER_CITY`; `SCORE_PER_CITIZEN` | 5; 1 | points | 3-8; 1-3 | Civ VI R&F |
| `SCORE_PER_TECH`; `SCORE_PER_FUTURE_TECH` | 3; 4 | points | 2-4; 2-10 | `_check-completeness.md` G4 |
| `SCORE_PER_POLICY` | 2 | points | 1-3 | G4 |
| `SCORE_PER_WONDER`; `SCORE_PER_DISTRICT` | 15; 2 | points | 10-20; 1-3 | Civ VI R&F |
| `SCORE_PER_GREAT_PERSON`; `SCORE_PER_RELIGION` | 5; 10 | points | 3-8; 5-15 | Civ VI R&F |
| `SCORE_PER_FOREIGN_CAPITAL`; `SCORE_PER_SPACE_COMPONENT` | 20; 15 | points | 10-30; 10-25 | `world-systems.md` 3.2 |
| `SCORE_PER_ERA_SCORE` | 1 | points per era-score point | 0-2 | Civ VI R&F |
| `HOF_WIN_BONUS`; `HOF_WIN_BONUS_PER_TURN`; `HOF_WIN_BONUS_TURN` | 200; 2; 250 | points; points per turn; turn | 100-400; 1-4; 200-300 | Civ IV early-win bonus |
| `RANK_BAND` | 200 | points per band | 150 to 300 | design |
| `HALL_OF_FAME_MAX` (host) | 50 | records | 20 to 100 | G4 |
| `SEED_MAX_LENGTH`; `SEED_RANDOM_LENGTH` (host) | 32; 8 | characters | fixed | ARCH-620 |
| `GAME_ID_LENGTH` (host) | 12 | characters | fixed | design |
| `SAVE_NAME_MAX` (host) | 40 | characters | 24 to 64 | design |
| `AUTOSAVE_INTERVAL_DEFAULT` (host) | 1 | turns (choices 1, 2, 5, 10) | fixed | `player-feedback.md` 3.3 |
| `RESUME_EVENTS` (host) | 5 | events | 3 to 10 | `player-feedback.md` 3.3 |

## 5. Edge cases

| Situation | Outcome |
|---|---|
| One capture eliminates the last rival and completes domination | `CivEliminated`, then `VictoryAchieved {type: 'domination'}` (conquest if domination is off); one `GameEnded` |
| Two-major game | One capture of the rival's original capital wins; no `capitals` warning exists. War grace and two capital defenders (ai.md) protect the opening |
| A captured original capital offers liberation (taken from a third civilization) | Domination is tested at the transfer, before the choice |
| X lost its own original capital but holds every foreign one | `missing(X) = 1`: `capitals` warning; recapturing it wins |
| The capture that gives an AI domination also eliminates the human | One `GameEnded {winner: AI, type: 'domination', humanResult: 'eliminated'}` |
| The third component completes in step 6 before later cities have produced | Victory; the rest of step 6 and steps 7 to 22 are skipped; on "Keep playing" steps 7 to 25 run and those cities lose that round's production |
| All three components complete in one step in three cities | The second issues `components`, the third wins in the same step; `tree` warned 8 to 10 turns earlier |
| A component city revolts, is ceded or captured, then recaptured | The component is lost at the first transfer and not restored |
| Victory projects after "Keep playing" | Still buildable; completion records nothing; era score applies |
| Retire after a victory and "Keep playing" | Refused (`ERR_TURN_RETIRE_DECIDED`); the player quits to the main menu |
| A victory recorded during the human's own move | `resume = {phase: 'player', activeCiv: 0, nextStep: null}`; history updates this turn's record; the same record is updated again by step 23 if play continues |

## 6. Interactions

| Document | Reads from VIC | Supplies to VIC |
|---|---|---|
| architecture.md | — | ARCH-500 to ARCH-570 turn and end model, Tables 3.11 and 3.11b, ARCH-620 seed, ARCH-660 to ARCH-720 saves, `victory` and `history` slices |
| cities.md | elimination (CITY-120, CITY-890); component buildability in CITY-590; difficulty effects in CITY-350, CITY-540, CITY-610 | CITY-110 to CITY-130 capitals, CITY-600 to CITY-690 production and purchase, CITY-810 transfer reset, `STARTING_GOLD` |
| culture-policies.md | culture victory record (POL-700); POL-740 warnings (VIC-640); setup toggle (POL-710) | POL-710 policy count, `CULTURE_WARNING_POLICIES`, `cultureVictoryProgress` |
| technology.md | AI science percentage (TECH-220); score from techs and Future Techs | `TreeCompleted` (TECH-350), TECH-560 unlock |
| districts-buildings-wonders.md | DIST-820 is applied by VIC-160 | Industrial Zone, Factory, pillage blocking |
| eras-ages.md | `MomentRecord`s (ERA-600); lifetime era score in the score | row 26 component moment, ERA-280 |
| great-people.md | GP-950 on `CivEliminated` | Goddard's `production.pct`; `recruited` |
| units-combat.md | barbarian bonus (UNIT-530); Emperor promotion (UNIT-860) | stacking slots; strength metric |
| city-states.md | `alive` on conquest and liberation (VIC-390); AI `influence.pct` | CS-060 selection (`rngFor(seed, 'setup', 'citystates')`) |
| loyalty.md | — | original capitals never revolt (LOY-340); Free Cities never eliminated (LOY-500) |
| map.md | setup fields (MAP-100 to MAP-130, MAP-800); starting units on or next to the start (MAP-990) | `map.starts`, `revealTiles`, size limits |
| religion.md | `religionLimit`; AI faith percentage (REL-810) | founded religions |
| trade.md, tiles-improvements.md | `unitsNeedOrders` | TRADE-170, TILE-690 |
| diplomacy.md | enforces `warGraceTurn`; reacts to `CivEliminated` (treaties end with cause `eliminated`, last-city grievance) | met status; `WarDeclared`, `PeaceMade` |
| world.md | `barbarians`, `villages`, `barbarianBorderTurn` | — |
| ai.md | difficulty behaviour fields, warnings, `victoryProgress` | — |
| ui-ux.md, art-audio.md | setup, victory, end, Hall of Fame and save screens; victory banner and music | — |

**Contract additions** (this document's contract work package, ARCH-170): `GameSetup.gameId`; `'random'` accepted for `mapType` and `players[].civType` as `createGame` input only; `VictorySlice.resume.nextStep: number | null`; warning keys `${civ}:${kind}:${stage}`; `VictoryWarning.stage`; event `SpaceComponentLost {civ, project, city}` (owner victory, Log yes, consumers S, N, R); `HistorySlice.markers: HistoryMarker[]`; `SaveFile.playSeconds`, `SaveMeta.gameId`, `.ended`, `.playSeconds`; `HallOfFameRecord`; `ProjectDef` kind `'victory'`; condition kind `owner.controller`; stats key `victory.first_component`.

## 7. Player-facing information

- **Setup screen** (ui-ux.md): table 3.1 fields; disabled choices show their table 3.2 reason ("Large maps need 2 to 3 opponents"). Each difficulty states its table 3.4 row, for King: "AI production, science, culture, faith and gold +15%, growth +15%; AI may declare war on you from turn 16; your units +2 strength against barbarians; AI starts with 1 extra Warrior". The seed is editable and copyable, with "Regenerate".
- **Victory screen** (VIC-670), per major: score with its `Breakdown`; "original capitals n / N" with each capital's holder; "techs n / 40" and each component as done (city), in production (city, progress / 500, turns left) or not started; culture per POL-820 ("policies n / 20", Industrial era, Utopia city, progress / 450, turns left). Switched-off types are greyed with "Switched off in setup"; after "Keep playing" a banner reads "Decided: <civilization>, <type> victory, turn n".
- **Score tooltip:** "Cities 4 x 5 = 20; Citizens 26; Techs 22 x 3 = 66; Policies 9 x 2 = 18; Wonders 2 x 15 = 30; Districts 6 x 2 = 12; Great people 2 x 5 = 10; Religion 10; Era score 41; Total 233".
- **AI yields:** wherever an AI city's yields appear, the line "Difficulty (King) +15%".
- **Notifications:** `VictoryWarning` (alert, never below toast), `CivEliminated` (alert), `SpaceComponentLost` (alert for the owner, info for others), `TreeCompleted` (alert); `VictoryAchieved` and `GameEnded` open a full-screen banner (type, leader, turn, one quote; music per art-audio.md), then the end screens.
- **End screens:** VIC-880 data in tabs Summary, Graphs, Replay (play, pause, 1, 2 or 4 turns per second, scrubber, markers), Timeline, Hall of Fame; buttons "Keep playing", "Load a save", "Main menu".
- **HUD:** "Turn n"; the end-turn button names the first blocker, or reads "AI turns... k / m" during the AI phase.
- **Saves:** rows from `SaveMeta` (leader, civilization, turn, difficulty, map, saved time, "Ended"); storage usage and export per ARCH section 7; load errors use the VIC-930 keys.

## 8. AI hooks

Logic is ai.md's; this document supplies data and selectors.

- **Victory focus** (ruling B11): chosen on turn 1, re-evaluated every 20 turns, among enabled types only.
- **Science:** queue components as soon as VIC-510 allows, in up to three Factory cities by descending production, one each.
- **Victory denial:** react to `VictoryWarning` and `victoryProgress`; target the city holding components or Utopia (capture deletes them, VIC-550, POL-720) or the missing original capital; at most `victoryDenialMax` AIs at once.
- **Difficulty:** honour `aiTopChoices`, `aiWarMotivation` and `warGraceTurn`; pick the Emperor starting promotions.
- **Turn end:** resolve every applicable blocker, then `EndTurn {force: false}`. AIs never `Retire` or `ContinueAfterVictory`.
- **Selectors:** `score`, `victoryProgress`, `requiredCapitals(civ)` (`R(X)` with holders), `missingCapitals(civ)`, `spaceStatus(civ)`, `difficultyRow(state)`.

## 9. Test scenarios

Unless stated: Prince, every victory enabled, majors A (CivId 0, human), B (1), C (2) with original capitals `a`, `b`, `c`.

1. **Domination on capture (VIC-440, VIC-600, VIC-700).** Given A owns `a` and `b`, C owns `c` and one other city, when A's Swordsman captures `c` on turn 140, then `CityTransferred`, `VictoryAchieved {civ: 0, type: 'domination', turn: 140}` and `GameEnded {winner: 0, type: 'domination', humanResult: 'victory'}` follow in that order; `phase = 'ended'`; `resume = {phase: 'player', activeCiv: 0, nextStep: null}`; `history.turns` ends with one turn-140 record; C is living.
2. **Warning and re-arm (VIC-620, VIC-640).** Given B owns `b` and `a`, step 22 emits `VictoryWarning {civ: 1, kind: 'domination', stage: 'capitals', detail: {held: 2, required: 3}}` with `seenBy [0, 1, 2]`, and `warnings = ["1:domination:capitals"]`. The next round emits nothing. A recapturing `a` removes the key; B retaking `a` emits the warning again.
3. **Elimination before founding (VIC-350, VIC-370).** Given C never founded a city and owns a Settler, a Warrior and a Scout, when a barbarian kills the Settler, then the Warrior and Scout are removed (cause `eliminated`), `alive = false`, `eliminatedTurn` is the current turn, `CivEliminated {civ: 2, by: <barbarian CivId>}` is emitted and `R(A) = {a, b}`.
4. **Conquest versus domination (VIC-450).** Given 2 majors and domination off, when A captures `b`, B's only city, then B is eliminated and `VictoryAchieved {type: 'conquest'}`; with domination on, `type: 'domination'`.
5. **Component buildability (VIC-510).** Given A knows Rocketry, cities P and Q with Industrial Zone and Factory, R with an Industrial Zone only: `SetQueue P [booster]` is valid; then `SetQueue Q [booster]` fails `ERR_VICTORY_COMPONENT_QUEUED`, `SetQueue Q [guidance]` is valid, `SetQueue P [booster, capsule]` fails `ERR_VICTORY_COMPONENT_ONE_PER_CITY`, `SetQueue R [capsule]` fails `ERR_VICTORY_COMPONENT_FACTORY`, and `PurchaseItem {P, booster, gold}` fails (CITY-690). With science off, P lists `ERR_VICTORY_SCIENCE_DISABLED`.
6. **Component production (VIC-520, VIC-160).** Given King, AI B holding Robert Goddard, a B city with production 60 (600 tenths), no overflow, building the Booster: `q = 15 + 15`, `P = 600 + 180 = 780` tenths, so the Booster (5,000) completes on the 7th turn. A human city with production 60 and Goddard gets `P = 690`: 8 turns.
7. **First component and loss (VIC-530, VIC-550).** Given A completes the Booster in P, then every tile is revealed to A and `stats[0]['victory.first_component'] = 1`. Guidance completes in Q: `VictoryWarning {civ: 0, kind: 'science', stage: 'components', detail: {components: 2}}`. When B captures P: `SpaceComponentLost {civ: 0, project: 'proj.launch_booster', city: P}`, `spaceComponents[0] = {'proj.launch_guidance': Q}`, key `0:science:components` removed, Booster buildable again in another Factory city.
8. **Mid-round science victory and Keep playing (VIC-610, VIC-720).** Given B holds Booster and Guidance and completes the Capsule in step 6 of turn 175, then `VictoryAchieved {civ: 1, type: 'science', turn: 175}`, `GameEnded {winner: 1, type: 'science', humanResult: 'defeat'}`, steps 7 to 22, 24 and 25 do not run, `meta.turn = 175`, `resume = {phase: 'player', activeCiv: 0, nextStep: 7}`. After `ContinueAfterVictory`, the step 2 yields are recomputed and steps 7 to 25 run, `meta.turn = 176`, `history.turns` holds one turn-175 record, and a later domination by A records nothing.
9. **Score (VIC-760).** Given A has 4 cities, population 26, 22 techs, 9 policies, 2 wonders, 6 complete non-centre districts, 2 great people, a founded religion, no foreign capital or component and lifetime era score 41, `score` is 20 + 26 + 66 + 18 + 30 + 12 + 10 + 10 + 41 = 233 with table 3.9's parts in order.
10. **Hall of Fame (VIC-780 to VIC-800).** Given King and a human science victory on turn 172 with final score 610: `winBonus = 200 + 2 x 78 = 356`, `hofScore = floor(966 x 125 / 100) = 1207`, band 6 "Sovereign". A Prince defeat with 480 gives 480 (band 2); an Emperor retirement with 300 gives 450. With 50 stored records whose lowest is 500, the 480 record is deleted at once; finishing the same `gameId` again replaces its record.
11. **Setup validation (VIC-020).** `mapsize.large` with 1 opponent: `ERR_VICTORY_SETUP_OPPONENTS {min: 2, max: 3}`; all victories off: `ERR_VICTORY_SETUP_NO_VICTORY`; `[civ.rome, civ.rome]`: `ERR_VICTORY_SETUP_CIV_DUPLICATE`; seed `"  my seed "` trims to `"my seed"` and fails `ERR_VICTORY_SETUP_SEED`; seed `"Ab-12"` passes; `cityStateCount` 6 on Small: `ERR_VICTORY_SETUP_CITY_STATES {max: 5}`.
12. **Random resolution (VIC-030).** Given seed `"vic-12"`, players `[civ.korea, 'random', 'random']` and `mapType 'random'`, two `createGame` runs give equal `meta.setup` without `'random'`, two AI civilizations distinct from each other and from `civ.korea`, and equal `hashState`.
13. **Difficulty effects (VIC-160).** An AI city with production 40 and no other modifier: on King `P` is 46 toward a Library and 40 toward `won.pyramids`; on Chieftain 32 toward both; a human city gets 40. A King AI city with science 200 tenths and no other percentage shows "Difficulty (King) +15%" = 30, total 230. A Chieftain AI city with food surplus 30 tenths and no other growth modifier grows by `floor(30 x 80 / 100) = 24` tenths.
14. **War grace (VIC-180).** On Prince, B's declaration of war on A is refused on turn 23 and valid on turn 24. On turn 23 A declares war on C and B, C's defensive-pact partner, joins against A: allowed.
15. **Blockers (VIC-280, VIC-290).** Given the human has a Warrior with 2 moves and no order, a Scout on `explore` and a sleeping Builder, `EndTurn {force: false}` fails `ERR_TURN_BLOCKED {kind: 'unitsNeedOrders'}`, `getBlockers` holds one `unitsNeedOrders` entry (the Warrior), and `EndTurn {force: true}` succeeds with `CivTurnEnded {civ: 0}` then `CivTurnStarted {civ: 1}`.
16. **Retire (VIC-710).** On turn 80 with no victory, `Retire` sets `retiredTurn = 80`, `phase = 'ended'` and emits `GameEnded {winner: null, type: null, humanResult: 'retired'}`; `EndTurn` is then refused; `Retire` by civilization 1 fails `ERR_TURN_RETIRE_NOT_HUMAN`.
17. **History and replay (VIC-840 to VIC-870).** Given 3 city-states owning 7 tiles each at creation, `history.turns[0]` has 21 `ownerDelta` entries. When A founds its capital (7 tiles) on turn 1 and nothing else changes, the turn-1 record has 7 entries of value 1; `replayOwnersAt(0)` has 21 owned tiles and `replayOwnersAt(1)` 28. A city razed on turn 50 on tile x and refounded on x on turn 60 is shown at turn 49 and 60, not at 55.
18. **Starting units (VIC-110, VIC-120).** Given Emperor and Aztec AI B whose start tile's direction-0 neighbour is water and direction-1 and direction-2 neighbours are grassland: Settler and Eagle Warrior stand on the start tile, the Scout on the direction-1 tile, the extra Eagle Warrior on the direction-2 tile, the Builder on the direction-1 tile (free civilian slot); both Eagle Warriors and the Scout have `PromotionAvailable`. The human has exactly a Settler, a Warrior and a Scout.
19. **Autosave (VIC-910).** With 10 autosaves, the start of turn 31 (interval 1) writes one and deletes the oldest, leaving 10. With interval 5, autosaves are written at the starts of turns 1, 6, 11 and 16 only.

## 10. Out of scope

- Score victory, turn limit, Hegemony and "Declare victory" or "Concede" offers (decision 3; `world-systems.md` 3.1, `player-feedback.md` 3.3, removed by G4).
- Diplomatic, religious and tourism victories; K-of-N capital domination (`world-systems.md` 3.1; decision 3 requires every capital).
- Civ VI's sequential space projects, Spaceport, Apollo Program and travel phase (ruling A13); `world-systems.md`'s capital-only stages and the economy check's 250 / 275 / 300 chain.
- AI combat bonuses, free AI settlers or techs, per-era AI ramps, AI wonder discounts (`research/ai.md` 3.8); Settler and Deity levels; game speeds; calendar years (G4 Still missing 5: turns only).
- Reviving eliminated majors (G2); spectating after elimination; ironman mode, cloud saves, achievements, multiplayer.

## 11. Derivation

- **Victories.** Domination per decision 3 and ruling A14 with Civ VI's "whether or not they are still in play" (G1); conquest from Civ VI and ARCH section 5. Science per ruling A13; component loss on capture, the first-component map reveal (Civ VI's Earth Satellite) and parallel building are G3, which ranks above `world-systems.md`. Culture per ruling A12 and POL.
- **Warnings.** Ruling A16. The extra `tree` stage exists because three Factory cities can finish all three components in one round, so "second component done" alone could be a same-turn surprise; tree completion leaves 8 to 10 turns (500 production at the 51 to 65 best-city production the economy check found then). Re-arming covers capitals that change hands (G1). Global scope follows Civ V's milestone alerts.
- **Difficulty.** Ruling B5 with `research/ai.md` 3.8: Easy "costs x1.25" is a −20% yield (1 / 1.25 = 0.8), Hard +15%, Very hard +30% (bracketed by Civ V King 85% and Emperor 80% costs). Every yield is covered because ruling B5 ties AI faith to "the AI's other yields", POL-220 names culture and CS-300 influence; ai.md's "growth" is `growth.pct`. Wonder exemption: DIST-820 (Civ V, Vox Populi). Start units, the Emperor promotion and Chieftain's barbarian border turn (0.10T, via G5) are ai.md 3.8; war grace and the barbarian bonus are ruling B5 with T = 200. `hofPct` follows Civ V's difficulty-weighted Hall of Fame.
- **Starting units.** Civ VI's Settler and Warrior plus a Scout (`player-feedback.md` 3.3 "First ten turns": "a warrior and a scout"; exploration tops its fun budget). The Aztec substitution applies REG-110.
- **Score.** Civ VI R&F weights (city 5, citizen 1, wonder 15, district 2, great person 5, religion 10, era score 1); techs 3 so the tree is worth 120 (G4); policies 2 (G4, for Civ VI's civics); 20 per foreign capital and 15 per component (`world-systems.md` 3.2) credit unfinished conquest and science. The economy check's balanced civilization at T200 (7 cities, population 87, 40 techs, 18 policies, 4 wonders, 31 districts, 11 great people, about 90 era score) scores about 545, techs the largest part at 22%.
- **Hall of Fame.** G4 (top 50, filters, retired marked); the win bonus follows Civ IV's early-victory bonus: a T170 win adds 360, so a win outranks a defeat with the same score.
- **Turn, history, saves.** ARCH-500 to ARCH-720 unchanged; summaries from G8 and `player-feedback.md` 3.3; G4's delta history (ARCH-920) plus markers, because the log keeps only 20 turns; export because Safari evicts storage (`tech-arch.md` 1.4).

## 12. Tuning notes

- **Watch** (nightly simulation at Prince, testing-balance.md): victory type shares and median turn per type (ruling A17: T160 to T185 per focused type, all wins T150 to T200); the science-focused AI's median win T165 to T185 (ruling A13); turns from the `tree` warning to a science win (target at least 5) and from `utopia` to a culture win (at least 6); share of wins preceded by a warning (100% except two-major domination); games without a winner at T250 (under 5%).
- **Move first:** `SPACE_COMPONENT_COST` for the science win turn (50 production is about one turn in a 60-production city); `UTOPIA_COST` (POL) for culture; domination through original-capital defence (units-combat.md), not here.
- **Difficulty:** run 20 games on Emperor; if a focused AI wins before T145, lower Emperor `aiYieldPct` to 25 before touching King; if Chieftain AIs hold fewer than 3 cities at T60, raise Chieftain to −10.
- **Score** weights are display only; adjust one that exceeds 35% of a typical T200 score, and keep the median Prince `hofScore` in band 3 or 4.
