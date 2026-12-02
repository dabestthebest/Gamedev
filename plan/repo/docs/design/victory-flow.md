# Victory, defeat, game setup, difficulty, turn structure and game end (VIC)

How a game is set up, created, played turn by turn and ended: setup options and validation, starting units, spectator (all-AI) games, the four difficulty levels, the turn as the player experiences it (consistent with `architecture.md` 2.9 and Table 3.11), elimination, the domination, science and culture victories (decision 3; there is no conquest victory, VIC-455), victory warnings and progress, retiring and playing on, the display score and Hall of Fame, history and replay data, and save, load and autosave. The culture victory's eligibility and project are `culture-policies.md` 2.8 (POL-700 to POL-760); this document records that victory, defines the shape of every victory project and issues the warnings. Screens are `ui-ux.md`'s. Content IDs come from `content-registry.md` (REG).

## 1. Purpose and player experience

A game should end between turns 150 and 200 (decision 4, ruling A17) with a clear, earned, never surprising result, and the end should feel like an ending: summary, graphs, replay, Hall of Fame, and the choice to keep playing. Every victory is a race to a fixed target shown from turn 1, every known rival's progress is visible, and every last step is announced to everyone.

Feedback answered (`research/player-feedback.md` 2.1 and 3.1, `research/world-systems.md` 2, `research/_check-completeness.md` G1 to G5):

| Complaint | Answer |
|---|---|
| "A surprise ending to a 20-hour 4X game is not a good ending" (Soren Johnson); Civ VI gives no milestone alerts | Warnings to every major one clear step before any victory, plus earlier tree, policy and launch-start stages (VIC-620, ruling A16); every known major's progress always shown (VIC-670) |
| The late game is a slog; under half of Civ VI games are finished (Ed Beach); Civ VI's space race: "now I have to wait around 40 turns for no reason" (CFC 647171) | Fixed targets; three components built at once in any Factory cities, the third winning immediately (VIC-500, VIC-540); turn summary (VIC-300); AI turns within 2 s (ruling B12) |
| Culture victory "so incredibly confusing", a moving target | Fixed "x / 20" policies plus one project (POL-700), shown from turn 1 |
| "Dragging units to capitals is so incredibly tedious" | Domination stays "every original capital" (decision 3), but it wins on the capturing command (VIC-440) |
| "The AI doesn't get smarter, it just gets more bonuses"; free units under fog felt like cheating | Visible AI percentages of at most +30%, never on wonders; no free settlers or techs; the setup screen shows every number (VIC-160, section 7) |
| AI rushes and barbarian swarms on easy levels | AI war grace of 50 / 24 / 16 / 10 turns; human strength bonus against barbarians (ruling B5) |
| A two-line victory screen was resented; Civ VI's missing replay was "a HUGE disappointment" | End screens with summary, graphs, replay, timeline and Hall of Fame (VIC-880); "Keep playing" (VIC-720) |
| Saves are hard to resume ("the world has moved on"); Safari evicts storage | Autosave every turn by default, resume summary on load, file export (VIC-310, VIC-910, VIC-950) |
| Opaque numbers | Score and every difficulty modifier are `Breakdown` parts (VIC-760, VIC-160) |
| Micromanagement: "tiresome 'click here, click here' decisions" (Ed Beach) | Only units without any order block the turn, and softly; automated, sleeping and fortified units never do (VIC-290) |

## 2. Rules

"Major" means `Civ.kind = 'major'`; "AI-controlled" a major with `isHuman = false`; "living" means `alive`. The human is CivId 0 (ARCH-230) whenever `players[0].human` is true; a setup with no human seat is a spectator game (VIC-105).

### 2.1 Game setup

- **VIC-010** A game is created from a `GameSetup` (architecture.md 3.6) with the fields, values and defaults of table 3.1, built by the setup screen (ui-ux.md), `__game.newGame`, `tools/sim.ts` (ARCH-970) or a test. Missing fields, and missing keys of `flags`, take table 3.1's defaults, so `meta.setup.flags` always holds every flag key of table 3.1.
- **VIC-020** `validateSetup(setup, rules): SetupError[]` (exported by `rules/victory`; `SetupError = {key, params}`) applies the checks of table 3.2 in order and returns every failure. `createGame` calls it first and throws the first failure; the setup screen disables Start and shows each failure at its field.
- **VIC-030** **Random choices**, resolved by `createGame` before map generation: (1) `mapType 'random'`: `rngFor(seed, 'setup', 'maptype')` draws `int(0, 1)` as the index into `[maptype.continents, maptype.pangaea]`; (2) the pool is every civilization in ruleset order minus every concrete `civType`; with one generator `rngFor(seed, 'setup', 'civs')`, each player in index order whose `civType` is `'random'` takes `pool[int(0, pool.length - 1)]`, which leaves the pool. `meta.setup` stores the resolved setup and never contains `'random'`; the same input always gives the same `meta.setup` and `hashState` (MAP-140).
- **VIC-040** **Seed:** the trimmed text the player typed, case-sensitive; if empty, the host draws `SEED_RANDOM_LENGTH` characters from `0-9a-z` (ARCH-620).
- **VIC-050** **Game ID** is host session data, never part of `GameSetup` or `GameState`, so two games with the same seed and setup hash equal. The host draws `GAME_ID_LENGTH` characters from `0-9a-z` for every game the setup screen, `__game.newGame` or Quick start creates, keeps it with the open game, writes it into every `SaveFile` and `SaveMeta` (VIC-900) and every Hall of Fame record (VIC-800), and on load restores it from `SaveFile.gameId`; a decoded file whose `gameId` is missing or does not match `^[0-9a-z]{GAME_ID_LENGTH}$` gets a newly drawn one. Rules never see it; it keys autosaves, named-save record IDs and the Hall of Fame. Headless callers that never save (simulations, goldens, tests) need none.
- **VIC-060** **Linked fields:** changing the map size clamps the opponent count into the size's range and resets the city-state count to the default for the new number of majors (map.md table 3.1), or, if the player edited it, clamps it to the size's maximum. Changing the opponent count does the same to an unedited city-state count.
- **VIC-070** **Presets.** *Quick start*: the last started setup (VIC-080) with a new seed and a new game ID. *Learn to play*: `mapsize.small`, 1 opponent, `diff.chieftain`, `maptype.continents`, other fields default, tutorial lessons on (a setting, ui-ux.md). There is no Restart command (ui-ux.md UI-980's game menu has none); Quick start from the main menu gives a fresh game from the same setup.
- **VIC-080** The host keeps the raw values of the last started setup, `'random'` choices included, in settings (`SETTINGS_KEY`, field `lastSetup`), read and written inside try/catch; on failure table 3.1's defaults apply.

### 2.2 Game creation and starting units

- **VIC-100** `createGame` sets for every civilization `difficulty = setup.difficulty`, `alive = true`, `eliminatedTurn = null`, and for majors `isHuman = players[i].human`; `players[i]` becomes CivId `i`.
- **VIC-105** **Spectator game:** a setup in which no `SetupPlayer` has `human = true`. It is used by headless simulations, goldens, determinism, bench and fixture games (testing-balance.md TEST-420, ARCH-970), never by the setup screen. In it: (a) CivId 0 is an AI-controlled major (`isHuman = false`), so the AI difficulty effects (VIC-160, `owner.controller ai`), the extra starting units (table 3.3) and the Emperor promotion (VIC-120) apply to it; (b) VIC-130, VIC-270 (step 25) and VIC-610 set `phase = 'ai'` where they say `'player'`, so CivId 0 plays in the AI phase; (c) VIC-170, VIC-180, VIC-190 and VIC-290 apply to nobody; (d) VIC-700 emits `GameEnded` with `humanResult: 'none'`; (e) `Retire` (`ERR_TURN_RETIRE_NOT_HUMAN`) and `ContinueAfterVictory` (`ERR_TURN_CONTINUE_NOT_ALLOWED`) are never valid; (f) the host writes no autosave (VIC-910) and no Hall of Fame record (VIC-800) and shows no turn or resume summary; a tool saves only when told to (ARCH-970 `--save-every`).
- **VIC-110** **Starting units** (table 3.3) are created for every major after map generation and before the systems' `init` (ARCH-490 step 6), through the engine helper `createUnit` (cause `start`), with full `moves` (units-combat.md UNIT-090: the units reaction to their `UnitCreated` runs after `createGame` step 7, ARCH-490, ruling E15). The difficulty extras of table 3.3 (`aiExtraStartUnits`) use the same cause. Starting and difficulty Warriors are `unit.warrior` for every civilization, the Aztecs included (civilizations.md CIV-220; REG-110 bars training a replaced unit, not being granted one). Each unit, in table order, stands on the first tile of this sequence that is passable land, has a free stacking slot for the unit's layer and holds no unit of another civilization: the start tile `map.starts[civ]`; its ring 1 in direction order 0 to 5; its ring 2 in ARCH-260 ring order. MAP-530 leaves at least 3 passable land tiles in ring 1, so every unit stands on or next to the start (MAP-990) and ring 2 is only a fallback.
- **VIC-120** An AI-controlled major on a level with `aiStartPromotions = 1` calls `grantPromotionLevel` (UNIT-860) once per starting military unit at creation, so each has 1 pending promotion (UNIT-840); `createGame` returns no events, so the `PromotionAvailable` it emits gets its reactions but is not delivered (ARCH-490, ruling E15). ai.md picks the promotions on turn 1.
- **VIC-130** Majors start with `STARTING_GOLD` (CITY-740), no techs, policies or cities; `meta.turn = 1`, `activeCiv = 0` and `phase = 'player'` (`'ai'` in a spectator game, VIC-105).

### 2.3 Difficulty

- **VIC-150** The four levels are table 3.4 (`difficulties.json`); one level applies to the whole game. The human gets no yield or cost modifier at any level. Table 3.4 is the only copy of every difficulty number; other documents read it through the engine helper `difficultyRow(state, ctx)` (ARCH-450; table 3.15).
- **VIC-160** **AI percentages.** An AI-controlled major gets the effects of table 3.5 (source kind `difficulty`, ID the level, label `BD_DIFFICULTY` with the level name), with `p = aiYieldPct` and `g = aiGrowthPct`: `production.pct` `p` for the item classes listed there, which include `wonder` only when `p < 0` (DIST-820); `yield.pct` `p` on science, culture, faith and gold in the percentage step (CITY-540); `growth.pct` `g` (the `G` of CITY-350); `influence.pct` `p` (CS-300). Food yield, great-person points, era score, combat strength, loyalty, costs and prices are unchanged. An effect whose value is 0 is omitted.
- **VIC-170** **Human bonus against barbarians:** `combat.strength` `humanBarbarianCs` for every combatant of the human (unit, city, Encampment) whose opponent belongs to `faction.barbarian` (scope `civ`, conditions `owner.controller human` and `combat.opponentOwner barbarian`; part label "Difficulty against barbarians"; UNIT-530 applies it to every combatant of the civilization).
- **VIC-180** **War grace:** before turn `warGraceTurn`, an AI-controlled major's own `DeclareWar` on the human and its declaration in a joint war against the human (DIP-610) are refused (`ERR_DIP_GRACE`, DIP-940); automatic joins under DIP-320 (the human declared war on the AI's defensive-pact or alliance partner) are allowed. diplomacy.md enforces this in its war-declaration validation, reading `difficultyRow(state, ctx).warGraceTurn`.
- **VIC-190** **Barbarian border turn:** while `meta.turn < barbarianBorderTurn`, barbarian units other than rebels may not enter tiles the human owns or attack the human's units, cities or Encampments on them. world.md WORLD-320 applies it, reading `difficultyRow(state, ctx).barbarianBorderTurn`; there is no other copy of the value.
- **VIC-200** **AI behaviour fields** `aiTopChoices`, `aiWarMotivation`, `victoryDenialMax`, `aiEnvoyKeep` and `ratioHumanDivisorPct` are read only by ai.md: AI-930 picks production uniformly among the `aiTopChoices` best jittered utilities (1 = always the best) and adds `aiWarMotivation` to every war motivation; at most `victoryDenialMax` AIs at a time act against a leader's victory (AI-850, ruling B11); AI-870 keeps `aiEnvoyKeep` envoys unspent while the AI is suzerain of a contested city-state; AI-940 divides the power ratio against the human by `ratioHumanDivisorPct` / 100. Table 3.5 generates no effect from any of them. ai.md keeps no copy of these numbers (section 6). They change decisions, never rules.
- **VIC-205** **Close-to-victory weight** (ruling E14): `closeToVictoryPct` scales diplomacy.md's `attitude.close_to_victory` modifier (near -5, imminent -10, each x `closeToVictoryPct` / 100) in each AI's attitude toward a major close to victory. diplomacy.md reads `difficultyRow(state, ctx).closeToVictoryPct` and keeps no constant of its own.
- **VIC-210** Difficulty never changes tech, policy or faith costs (TECH-220, POL-220, REL-810), map generation or city-states.

### 2.4 Turn structure

- **VIC-250** A turn is one round (ARCH-500). `meta.turn` starts at 1 and rises only in round step 25. There is no turn limit; nothing happens at turn 200 (decision 4). The player sees "Turn n"; there are no calendar years.
- **VIC-260** **Order:** the human's turn (player phase); each living AI-controlled major, each living city-state, the Free Cities and the barbarians in ascending CivId (AI phase); then `processRound` (Table 3.11). Eliminated civilizations are skipped. In a spectator game the lowest living CivId opens the AI phase (VIC-105, ARCH-500).
- **VIC-270** **Turn start:** step 25 sets `turn += 1`, `phase = 'player'` (`'ai'` in a spectator game), `activeCiv` = the lowest living CivId (always 0 while a human seat exists, because the human's elimination ends the game; ARCH-500, Table 3.11) and emits `TurnStarted {turn}` (global) and `CivTurnStarted {civ: activeCiv}`. With a human seat, the host then writes the autosave (VIC-910), shows the turn summary (VIC-300) and computes blockers (`getBlockers`). Step 1 emits `RoundStarted {turn}`; step 24 deletes `state.log` entries with `turn <= meta.turn - LOG_KEEP_TURNS`.
- **VIC-280** **Turn end:** `EndTurn {force}` is refused with `ERR_TURN_BLOCKED {kind}` (first blocker in Table 3.11b order) while a hard blocker applies, or any blocker when `force` is false. The host first dispatches the human's standing moves and automation (ARCH-510); a blocker they create refuses `EndTurn`. Applying it emits `CivTurnEnded {civ}`, expires proposals pending to the human (ARCH-410) and activates the next living civilization in CivId order (`phase = 'ai'`, `CivTurnStarted`), or runs `processRound` after the last.
- **VIC-290** **`unitsNeedOrders`** (owner `turn`, soft, human only): one entry per human unit, in ascending ID, with `moves > 0`, `movementLocked = false` and `order = null`; a Trader counts only under TRADE-170. A unit with any standing order (`goto`, `explore`, `automate`, `skip`, `sleep`, `fortify`, `alert`, `heal`) never counts (TILE-690).
- **VIC-300** **Turn summary** ("Since your last turn"): shown at each human `TurnStarted` (VIC-270, VIC-720), not shown when empty. Its event scope, filter and grouping are ui-ux.md UI-710's and only UI-710's: the events from the first standing-move command dispatched at the human's last turn end (or from that `EndTurn` itself if there were none, ARCH-510) up to and including `TurnStarted`, whose `seenBy` contains the human and which map to a ui-ux.md table 3.7 kind not at level off, plus UI-710's derived alerts, expired proposals and `TurnStarted` checks, grouped by kind in table 3.7 order, each row with jump-to. Presentation is ui-ux.md's; AI-phase playback is ARCH-850.
- **VIC-310** **Resume summary** after a load: the newest `RESUME_EVENTS` entries of `state.log` seen by the human with consumer N, newest first; the current research and turns left; the human's city item completing soonest and its turns left; the human's progress line for each enabled victory (VIC-670).
- **VIC-320** During the AI phase the human may pan, select and open every screen; commands are refused with `ERR_TURN_AI_IN_PROGRESS` (ARCH-520).

### 2.5 Elimination

- **VIC-350** A living major M is **eliminated** when (a) `M.originalCapital` is not null and M owns no city, or (b) `M.originalCapital` is null and M owns no `unit.settler`. Founding never triggers (b): reactions run after the founding command, when the city exists.
- **VIC-360** The test runs in the victory system's reactions to `CityTransferred` (for `from`), `CityRemoved` (former owner), `UnitRemoved` and `UnitCaptured` (former owner), and for every living major in CivId order in step 22.
- **VIC-370** **Effects, in order:** `alive = false`; `eliminatedTurn = meta.turn`; every unit of M removed in ascending ID (`UnitRemoved`, cause `eliminated`); `victory.spaceComponents[M]` emptied; every key of M removed from `victory.warnings`; `CivEliminated {civ: M, by}` with global scope, where `by` is the taker of M's last city (`CityTransferred.to`) or of its last Settler (`UnitRemoved.by`, `UnitCaptured.to`), else null; then the domination test (VIC-440) for every living major in CivId order. Other systems react (section 6). M's slices stay for history.
- **VIC-380** Majors are never revived (liberation needs a living founder, CITY-840). An eliminated major's original capital still counts for domination.
- **VIC-390** **City-states:** losing its city sets `alive = false` and `eliminatedTurn = meta.turn` without `CivEliminated` (CS-900); a transfer of its city to it with `how = 'liberated'` sets `alive = true`, `eliminatedTurn = null` (CS-920). The Free Cities and barbarians are never eliminated (LOY-500).
- **VIC-400** The human's elimination ends the game (VIC-700).

### 2.6 Domination

- **VIC-420** The victory types are table 3.6: domination, science and culture (decision 3), each of which can be switched off in setup (at least one stays on, table 3.2 check 10, except under the test flag `noVictory`, which records none, VIC-600). There is no other victory type; eliminating every rival is not a victory of its own (VIC-455). At most one victory is recorded per game (VIC-600).
- **VIC-430** **Required capitals** `R(X)`: the `originalCapital` cities of every major that started the game, living or eliminated, whose `originalCapital` is not null, X's own included. City-states never count (ruling A14).
- **VIC-440** **Domination:** X wins when domination is enabled, X is living with `originalCapital` not null, X owns every city of `R(X)`, and either `R(X)` holds at least 2 cities or X is the only living major (every rival was eliminated before founding a city, so none has an original capital to take). Tested for every living major in CivId order in the reaction to every `CityTransferred` (any `how`) after its elimination test, at the end of every elimination (VIC-370), and in step 22; a second test in the same reaction records nothing more (VIC-600). A pending capture choice does not delay it.
- **VIC-450** (withdrawn: there is no conquest victory, decision 3; see VIC-455)
- **VIC-455** **Last major living:** when exactly one major is living, nothing is recorded for that alone. The game continues until VIC-440 or an enabled science or culture victory (VIC-540, VIC-580) qualifies for it; city-states, the Free Cities and barbarians keep their turns, and the major may retake the original capitals they hold (VIC-460). With domination switched off, eliminating every rival therefore wins nothing by itself.
- **VIC-460** City-states, the Free Cities and barbarians never win; one holding an original capital blocks every domination until a major takes it.

### 2.7 Science victory and victory projects

- **VIC-500** The science victory needs the three space components of table 3.7 (ruling A13), each a `project` item costing `SPACE_COMPONENT_COST` production. Different cities may build them at once; there is no launch or travel phase.
- **VIC-505** **Victory projects** are the `projects.json` rows of kind `'victory'`: the three components (table 3.7) and `proj.utopia` (culture-policies.md table 3.8), all in table 3.7's one `VictoryProjectDef` shape. cities evaluates every such row generically from its fields: it is buildable (CITY-590) only when every condition of table 3.7b holds, the first failing one giving its refusal key; it is removed (CITY-670) when `oncePerCiv` is true and the project is done for the owner (table 3.7b row 6); it is blocked (CITY-670 (e)) while its `requiresDistrict` or `requiresBuilding` is not active (DIST-030); and when `SetQueue` puts it into a city's queue, its stored progress in the owner's other cities is deleted (VIC-515).
- **VIC-510** **Buildable:** component `p` in city `c` of X (table 3.7b for its row) only when all hold: (1) science victory enabled (`ERR_VICTORY_SCIENCE_DISABLED`); (2) X knows `tech.rocketry` (TECH-560; before that the item is not offered); (3) `c` has a complete `dist.industrial_zone` with `bld.factory`, in any state, pillaged or occupied included (`ERR_VICTORY_COMPONENT_FACTORY`); (4) `victory.spaceComponents[X]` lacks `p` (`ERR_VICTORY_COMPONENT_DONE`); (5) no other city of X has `p` queued (`ERR_VICTORY_COMPONENT_QUEUED`); (6) `c`'s queue holds no other component (`ERR_VICTORY_COMPONENT_ONE_PER_CITY`). An Industrial Zone or Factory that is not active (pillaged, or a military unit of a civilization at war with X on the district's tile, DIST-030) blocks the item (CITY-670 (e), DIST-310 (2)).
- **VIC-515** **One progress record per victory project** (ruling F7): every victory project (VIC-505: each of the three components and `proj.utopia`) has stored progress in at most one city of X. When `SetQueue` (CITY-580) puts victory project `p` into city `c`'s queue, `p`'s stored progress in every other city of X is deleted; `c`'s own progress on `p` is kept (an exception to CITY-680's "progress stays when an item leaves the queue"; cities applies it in `SetQueue`, keyed on the row's `kind: 'victory'`, so it needs no `VictoryProjectDef` field; culture-policies.md POL-710 cites it for Utopia). Re-queuing `p` in the city that holds its progress, while no other city queues it (table 3.7b row 7), resumes that progress (CITY-680). CITY-670's "once-per-civilization project done" test for kind `'victory'` is table 3.7b row 6, which for a component reads `victory.spaceComponents[X]` (currently held), so a component lost under VIC-550 is buildable again.
- **VIC-520** Components are never bought (CITY-690) and no great person completes them. Toward a component, CITY-610's `q` sums the `production.pct` effects for item class `project` whose conditions hold for that item: the class-wide ones (AI difficulty, VIC-160) and those whose optional `item` filter (culture-policies.md table 3.6, applied by CITY-610) names the component (the legacy of a recruited `person.robert_goddard`, +15% toward `proj.launch_booster`, `proj.launch_guidance` and `proj.launch_capsule` only, great-people.md table 3.5; never toward `proj.utopia` or district projects); lump production enters under CITY-680.
- **VIC-530** **Completion:** on `ProjectCompleted {city, project, civ}` of a component, `victory.spaceComponents[civ][project] = city`. If `stats[civ]['victory.first_component']` is 0, it becomes 1 and every map tile is revealed to `civ` through map.md's `revealTiles`. Era score: eras-ages.md row 26.
- **VIC-540** When `victory.spaceComponents[X]` holds all three, X wins a science victory (tested in the VIC-530 reaction).
- **VIC-550** **Loss:** when city `c` is transferred away from X (any `how`), every component of X stored in `c` is deleted and `SpaceComponentLost {civ: X, project, city: c}` is emitted with global scope, in table 3.7 order. X may build it again (VIC-515). In-production and stored progress in `c` is deleted by CITY-810.

### 2.8 Culture victory

- **VIC-580** The culture victory is POL-700 to POL-760 (`UTOPIA_POLICIES` policies, an Industrial-era tech, then `proj.utopia`, `UTOPIA_COST` production, in a Theater Square or Acropolis city). On `ProjectCompleted` of `proj.utopia` the victory system sets `stats[civ]['victory.utopia'] = 1` (table 3.7b row 6) and records a culture victory for the city's owner (VIC-600).

### 2.9 Recording, warnings and progress

- **VIC-600** **Recording:** when a victory of type `t` for X qualifies, `victory.winner` is null and `meta.setup.flags.noVictory` is false: `winner = X`, `type = t`, `turn = meta.turn`; `warnings = []` (no key is added afterwards, VIC-620); `resume` per VIC-610; `meta.phase = 'ended'`; `VictoryAchieved {civ: X, type: t, turn}` (global); then VIC-700. Once `winner` is set, nothing more is recorded. When several qualify in one step, the first in processing order wins (production: ascending CivId, then city ID; POL-760); the engine finishes the reaction chain and skips to step 23 (ARCH-560). **Test flag:** while `meta.setup.flags.noVictory` is true (table 3.1, ruling E18) nothing is recorded: VIC-440, VIC-540 and VIC-580 may qualify, but `winner` stays null and no `VictoryAchieved` or victory `GameEnded` follows; VIC-580's `victory.utopia` stat, warnings (VIC-620 to VIC-640) and the end at the human's elimination (VIC-700) work as usual.
- **VIC-610** **Resume point** `victory.resume = {phase, activeCiv, nextStep}`: outside `processRound`, the current `phase` and `activeCiv` with `nextStep = null`; inside it during step `s`, `{phase: 'player', activeCiv, nextStep: s + 1}` with `activeCiv` the lowest living CivId (0 while a human seat exists, as in VIC-270; `phase: 'ai'` in a spectator game). The rest of step `s` is not run.
- **VIC-620** **Warnings** (ruling A16, table 3.8): when a stage's condition holds for a living major X, its kind is enabled, `winner` is null and the key `${X}:${kind}:${stage}` is not in `victory.warnings`, the key is added (kept sorted) and `VictoryWarning {civ: X, kind, stage, detail}` is emitted with global scope, so every major, X included, receives it. `detail` holds the stage's table 3.8 fields as numbers; a field whose value is null (an unknown `turnsLeft`) is omitted.
- **VIC-630** A **warning test** checks every living major in CivId order and, for each, every stage of table 3.8 in table order. It runs in the victory system's reaction to each trigger event of table 3.8 (all stages, not only the triggering one) and in step 22.
- **VIC-640** **Re-arming:** at the end of every warning test, each key is removed whose major is eliminated (whatever its Re-arms value; VIC-370 already removes them at the elimination) or whose condition no longer holds, so a re-arming stage can be issued again (a recaptured capital, a lost component, a lost Utopia city). The conditions of stages marked "Re-arms: no" never become false while the major lives. POL-740 states the same re-arming for the `utopia` stage.
- **VIC-670** **Progress:** `victoryProgress(state, viewer): VictoryProgressView` (table 3.15; ruling A16 "every known civilization") returns rows in CivId order for the viewer and for every major the viewer has met (DIP-030), living or eliminated, with full numbers; an eliminated row gives only "Eliminated on turn n". A living major the viewer has not met adds 1 to `unmetCount`, unless it holds a key in `victory.warnings`: then it gets a row with `met = false` ("Unmet civilization") carrying only the blocks of its warned kinds. Unmet eliminated majors are left out. Cities on tiles the viewer has not explored are given as null. A space component is "in progress" whenever a city of its civilization holds it in a queue or holds progress above 0 on it, queued or not.

### 2.10 Game end, retiring and playing on

- **VIC-700** **End procedure:** after the victory system handles an event or step in which the human was eliminated or a victory was recorded, it emits one `GameEnded {winner, type, humanResult}` with global scope: `winner`, `type` from `victory` (null if none); `humanResult` `'none'` in a spectator game (VIC-105), else `'eliminated'` if the human was eliminated in this handling, else `'victory'` if the human won, else `'defeat'`. A human elimination sets `phase = 'ended'` and `resume = null`. History then runs once (ARCH-560).
- **VIC-710** **Retire** (owner `turn`): valid for the human (`ERR_TURN_RETIRE_NOT_HUMAN`) while `victory.winner` is null (`ERR_TURN_RETIRE_DECIDED`); sets `retiredTurn = meta.turn`, `phase = 'ended'`, `resume = null` and emits `GameEnded {winner: null, type: null, humanResult: 'retired'}` with global scope; then the history step runs once (VIC-850, ARCH-560). It counts as a defeat (ruling A15).
- **VIC-720** **Keep playing:** `ContinueAfterVictory` is valid when `phase = 'ended'`, `winner` is not null, `continued` is false and a human seat exists and is living (`ERR_TURN_CONTINUE_NOT_ALLOWED`). It sets `continued = true`, takes `resume` and sets `resume = null`, restores `phase` and `activeCiv` from it and emits `GameContinued {civ: 0}`. If `nextStep` is not null it then calls the engine's `runRoundSteps(state, ctx, nextStep)` (section 6), which runs step 2 on the current state into a fresh `RoundScratch` and then steps `nextStep` to 25 in order (step 23 updates the existing record, VIC-850; step 25 starts the next turn). The rebuilt scratch counts items completed earlier in the stopped step, and step 4's science shortfall, which lived only in the discarded scratch, is not taken again. **Host:** after the command succeeds, (1) if `meta.phase = 'ai'` (a victory recorded during an AI turn), the controller calls `AIHost.plan` from `meta.activeCiv`, as after the human's `EndTurn` (ARCH-520); (2) if the command's events include `TurnStarted`, the host handles the new turn as after any round: VIC-910's autosave test for that turn, the VIC-300 summary (UI-710's scope) and blockers.
- **VIC-730** After "Keep playing" all rules continue except that no victory, warning or second Hall of Fame record follows. A later human elimination emits `GameEnded {winner: victory.winner, type: victory.type, humanResult: 'eliminated'}` (global), sets `phase = 'ended'` and `resume = null` and runs history once; no Hall of Fame record is written (VIC-800: `continued` is true).
- **VIC-740** After the human's elimination or retirement only `Debug` is accepted (ARCH-560); end screens, loading and the main menu stay available.

### 2.11 Score and Hall of Fame

- **VIC-760** **Score** (ruling A15: display, ranking, Hall of Fame) is `score(state, civ): Breakdown` with the parts of table 3.9 in order, for any major. No rule reads it; the AI may, as a public fact (ARCH-540).
- **VIC-770** **Final score:** the human's score total when `GameEnded` is emitted.
- **VIC-780** **Hall of Fame score:** `hofScore = floor((finalScore + winBonus) x hofPct / 100)`, `hofPct` from table 3.4, `winBonus = HOF_WIN_BONUS + HOF_WIN_BONUS_PER_TURN x max(0, HOF_WIN_BONUS_TURN - victory.turn)` when `humanResult = 'victory'`, else 0.
- **VIC-790** **Rank title:** band `min(7, floor(hofScore / RANK_BAND))` of table 3.10.
- **VIC-800** **Records** (table 3.11) are written by the host to the IndexedDB store `hallOfFame` (ARCH-670) when `GameEnded` is emitted while `continued` is false in a game with a human seat, replacing any record with the same `gameId`. The store keeps the `HALL_OF_FAME_MAX` best by `hofScore` descending, `turn` ascending, `recordedAt` ascending, deleting any other at once. Without IndexedDB records live in memory (ARCH-680).

### 2.12 History, replay and end-game data

- **VIC-840** **Turn 0:** the victory system's `init` (after city-states exist) appends `TurnRecord {turn: 0, ownerDelta, stats}` with `[tile, owner + 1]` for every owned tile in ascending TileIndex and table 3.12 stats, and writes `history.owners`.
- **VIC-850** **History step** (step 23, and once after a victory or game end): `ownerDelta` lists, ascending, every tile whose owner differs from `history.owners` as `[tile, owner + 1]` (0 = unowned); stats per table 3.12. If the last record's `turn` equals `meta.turn`, that record is updated in place (entries for the same tile replaced, new ones inserted in order, stats replaced); otherwise a record is appended. `history.owners` is rewritten. There is one record per turn.
- **VIC-860** The victory system appends a `MomentRecord` per `MomentEarned` (ERA-600) and a `HistoryMarker` per event of table 3.13, for all civilizations regardless of visibility, never pruned.
- **VIC-870** **Replay:** `replayOwnersAt(state, t)` starts from all tiles unowned and applies the `ownerDelta` of every record with `turn <= t` in order. A city is shown on tile `x` at turn `t` when the latest `cityFounded` or `cityRazed` marker on `x` with `turn <= t` is `cityFounded`. The end-screen replay shows the whole map.
- **VIC-880** **End-game data** (`endGameSummary(state, ctx, playSeconds): EndGameSummary`, table 3.15): *Summary*: `humanResult`, victory type, winner's civilization and leader, turn, difficulty, map size and type, seed, play time, final score `Breakdown`, `hofScore`, rank title. *Graphs*: each table 3.12 series per major by turn, plus cumulative era score from `history.moments`. *Replay*: VIC-870 frames and markers. *Timeline*: moments and markers by turn. *Final table* per major: result (winner, living, eliminated on turn n), last recorded score, cities, population, techs, policies, wonders, great people recruited, military power, lifetime science and culture (`CivTech.lifetime`, `CivCulture.lifetime`). *Hall of Fame*: VIC-800 records.

### 2.13 Saves, load and autosave

- **VIC-900** Saving is allowed while `phase` is `'player'` or `'ended'` and no AI plan is in flight (during the AI phase only through the debug API, ARCH-700). Format and codec: ARCH-660, ARCH-680, with `gameId` and `playSeconds` in `SaveFile` and `SaveMeta` (VIC-050, VIC-940); records: table 3.14.
- **VIC-910** **Autosave** (kind `auto`) after `createGame`; after every `processRound`, or `ContinueAfterVictory` that ran step 25 (VIC-720), that starts human turn `t` with `(t - 1) mod autosaveInterval = 0`; and once per `GameEnded`. `autosaveInterval` is a setting with choices 1, 2 and 5 (default `AUTOSAVE_INTERVAL_DEFAULT`, ui-ux.md table 3.14). After a successful write, autosaves beyond the setting `autosaveKeep` (choices 3, 5, 10 and 20; default `AUTOSAVE_SLOTS`), counted across all games, are deleted oldest `savedAt` first. A failed autosave shows a toast and never blocks play. Spectator games write none (VIC-105).
- **VIC-920** **Quicksave and quickload** (F5, F6) use the single record `quick`; quickload without one shows "No quicksave". **Named saves** need a trimmed name of 1 to `SAVE_NAME_MAX` characters (`ERR_SAVE_NAME_LENGTH`); the default is the leader's name and "Turn n". Saving under the name of an existing named save (chosen in the Save tab's list, or typed exactly; the newest by `savedAt` if several share it) asks for confirmation (UI-980) and then replaces that record: it is deleted and the new one written. Otherwise a new record is created; names repeat only through import (VIC-950).
- **VIC-930** **Load** refuses with `ERR_SAVE_CORRUPT` (gzip or JSON failure, wrong `format`), `ERR_SAVE_NEWER`, `ERR_SAVE_UNKNOWN_CONTENT` (ARCH-690) or `ERR_SAVE_INVALID` (invariant failure, naming the first). Success follows ARCH-700, restores `gameId` (VIC-050) and `playSeconds` (VIC-940) from the file, then shows the resume summary; a save with `phase = 'ended'` opens the end screens. **Continue** (main menu) loads the newest save by `savedAt` and is disabled when there is none.
- **VIC-940** **Play time:** whole seconds counted by the host while a game is open and the tab visible, stored in `SaveFile.playSeconds` and `SaveMeta.playSeconds`, restored on load; never in `GameState`.
- **VIC-950** **Export and import:** any save exports as a `.civsave` file; an imported file is decoded as in VIC-930 and, on success, stored as a new named save named after the file (truncated to `SAVE_NAME_MAX`), keeping the file's `gameId`, and loaded.

### 2.14 Ownership, state and invariants

- **VIC-970** The `victory` system owns `state.victory`, `state.history`, steps 22 and 23, the events `VictoryWarning`, `CivEliminated`, `VictoryAchieved`, `GameEnded` and `SpaceComponentLost`, the stats keys `victory.first_component` and `victory.utopia`, the `VictoryProjectDef` shape (table 3.7), condition kind `owner.controller` (`is`: `human` or `ai`; holds when the owner of the effect's target, that is the civilization for a civilization target and the owner of the city, unit or tile otherwise, is the human, or an AI-controlled major, respectively) and `difficulties.json`. The `turn` system owns `EndTurn`, `Retire`, `ContinueAfterVictory`, the `unitsNeedOrders` blocker, steps 1, 24, 25 and the events `TurnStarted`, `CivTurnStarted`, `CivTurnEnded`, `RoundStarted`, `GameContinued`.
- **VIC-980** **Victory step** (step 22), in order: elimination tests (VIC-360); domination tests (VIC-440); the warning test (VIC-630) with its re-arming (VIC-640); VIC-700 if needed.
- **VIC-990** **Invariants** (ARCH-310): `winner`, `type` and `turn` are all null or all set; `warnings` is empty while `winner` is set; a non-null `resume` implies `phase = 'ended'`, `winner` set and `continued = false`; every `spaceComponents` city exists and belongs to that civilization; no two cities of one civilization hold stored progress on the same victory project, a component or `proj.utopia` (VIC-515); `warnings` is sorted and each key names a living major, an enabled kind and a table 3.8 stage; `history.turns` turns ascend strictly from 0; `alive = false` exactly when `eliminatedTurn` is set; at most one civilization has `isHuman = true`, and only CivId 0.

## 3. Data tables

### 3.1 Setup fields (`GameSetup`)

| Field | Values | Default | Where | Effect owner |
|---|---|---|---|---|
| `players[0].civType` | a `civ.*` row or `'random'` | last used, else `'random'` | main | civilizations.md |
| `players[i].human` | `players[0]`: true or false (false = spectator game, VIC-105); every other: false | true for `players[0]`, false for the others (TEST-420 setups set every seat false) | not shown | VIC-100, VIC-105 |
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
| `flags.continentsTwoPlusTwo` | boolean | build constant (false until ruling B11's landing test passes) | hidden | map.md MAP-120 |
| `flags.aiFocusPreferred` | boolean | false | hidden; tools and tests only (`tools/sim.ts --focus preferred`, TEST-415; test setups such as testing-balance.md AI-S16) | ai.md AI-115: every AI takes its leader's preferred focus (the highest `focusPref`, civilizations.md CIV-920) on turn 1 and skips the focus reviews |
| `flags.noVictory` | boolean | false | hidden; tools and tests only (testing-balance.md TEST-810 bench states, TEST-820 performance game; ruling E18) | this document: while true, check 10 is skipped and no victory of any type is recorded (VIC-600) |

The game ID is not a setup field: it is host session data (VIC-050).

### 3.2 Setup validation (VIC-020)

| # | Check | Error key (params) |
|---|---|---|
| 1 | `mapSize` is a `mapsize.*` row | `ERR_VICTORY_SETUP_MAP_SIZE` |
| 2 | `players.length` within the size's `civsMin` to `civsMax` | `ERR_VICTORY_SETUP_OPPONENTS` (`min`, `max` opponents) |
| 3 | at most one `SetupPlayer` has `human` true, and only `players[0]` may | `ERR_VICTORY_SETUP_HUMAN` |
| 4 | every `civType` a `civ.*` row or `'random'` | `ERR_VICTORY_SETUP_CIV` (`index`) |
| 5 | no concrete `civType` twice | `ERR_VICTORY_SETUP_CIV_DUPLICATE` (`civ`) |
| 6 | `mapType` a `maptype.*` row or `'random'` | `ERR_VICTORY_SETUP_MAP_TYPE` |
| 7 | `difficulty` a `diff.*` row | `ERR_VICTORY_SETUP_DIFFICULTY` |
| 8 | `cityStateCount` an integer from 0 to the size's `cityStatesMax` | `ERR_VICTORY_SETUP_CITY_STATES` (`max`) |
| 9 | trimmed `seed` 1 to `SEED_MAX_LENGTH` characters, each code 0x21 to 0x7E | `ERR_VICTORY_SETUP_SEED` |
| 10 | at least one of `victories` true, unless `flags.noVictory` is true | `ERR_VICTORY_SETUP_NO_VICTORY` |
| 11 | `barbarians`, `villages`, `religionLimit`, `startQuality` allowed values | `ERR_VICTORY_SETUP_OPTION` (`field`) |
| 12 | every key of `flags` is `continentsTwoPlusTwo`, `aiFocusPreferred` or `noVictory`, with a boolean value | `ERR_VICTORY_SETUP_FLAG` (`flag`) |
| 13 | (withdrawn: the game ID is host data, VIC-050; `ERR_VICTORY_SETUP_GAME_ID` is retired) | — |

map.md's `ERR_MAPGEN_SETUP` (MAP-110) stays as `mapgen`'s own guard and cannot fire after VIC-020 passes.

### 3.3 Starting units (VIC-110)

| Unit | Count | Who |
|---|---|---|
| `unit.settler` | 1 | every major |
| `unit.warrior` (for every major, `civ.aztec` included; CIV-220) | 1 | every major |
| `unit.scout` | 1 | every major |
| `unit.warrior` (as above) | +1 | AI-controlled majors on King and Emperor |
| `unit.builder` | +1 | AI-controlled majors on Emperor |

City-states' cities and units are city-states.md's (CS-060).

### 3.4 Difficulty levels (`difficulties.json`, ruling B5)

`DifficultyDef = { id, aiYieldPct, aiGrowthPct, warGraceTurn, humanBarbarianCs, aiExtraStartUnits: UnitTypeId[], aiStartPromotions, barbarianBorderTurn, aiTopChoices, aiWarMotivation, victoryDenialMax, aiEnvoyKeep, ratioHumanDivisorPct, closeToVictoryPct, hofPct, effects: Effect[] }`. `effects` is not authored: `buildRuleset` (ARCH-750) generates it from the row's `aiYieldPct`, `aiGrowthPct` and `humanBarbarianCs` per table 3.5, omitting effects whose value is 0; the other fields generate no effect and are read where the Used by column says. `difficulties.json`'s schema has no `effects` property, so an authored one fails `data:check` (`additionalProperties: false`, ARCH-740).

| Field | `diff.chieftain` | `diff.prince` (default) | `diff.king` | `diff.emperor` | Used by |
|---|---|---|---|---|---|
| `aiYieldPct` | -20 | 0 | 15 | 30 | VIC-160 |
| `aiGrowthPct` | -20 | 0 | 15 | 30 | VIC-160 |
| `warGraceTurn` (0.25T / 0.12T / 0.08T / 0.05T, T = `GAME_LENGTH_TARGET`) | 50 | 24 | 16 | 10 | VIC-180, DIP-940 |
| `humanBarbarianCs` | 7 | 5 | 2 | 0 | VIC-170, UNIT-530 |
| `aiExtraStartUnits` | none | none | `unit.warrior` | `unit.warrior`, `unit.builder` | VIC-110 |
| `aiStartPromotions` | 0 | 0 | 0 | 1 | VIC-120 |
| `barbarianBorderTurn` | 20 | 0 | 0 | 0 | VIC-190, WORLD-320 |
| `aiTopChoices` | 3 | 1 | 1 | 1 | VIC-200, AI-930 |
| `aiWarMotivation` | -10 | 0 | 0 | 0 | VIC-200, AI-930 |
| `victoryDenialMax` (AIs acting at once) | 1 | 1 | 3 | 3 | VIC-200, AI-850 |
| `aiEnvoyKeep` (envoys an AI suzerain of a contested city-state keeps unspent) | 0 | 0 | 1 | 1 | VIC-200, AI-870 |
| `ratioHumanDivisorPct` (divisor, in percent, of the AI power ratio against the human: `100 x (1 + aiYieldPct / 100)^1.5`, rounded, above Prince, after Unciv's `aiUnitCostModifier^1.5`; 100 at and below Prince) | 100 | 100 | 123 | 148 | VIC-200, AI-940 |
| `closeToVictoryPct` (% applied to the "Close to victory" attitude) | 100 | 100 | 200 | 200 | VIC-205, diplomacy.md table 3.2 `attitude.close_to_victory` |
| `hofPct` | 50 | 100 | 125 | 150 | VIC-780 |

### 3.5 Difficulty effects (generated into `effects` by `buildRuleset`; omitted where the value is 0)

| Kind | Params | Scope | Conditions |
|---|---|---|---|
| `production.pct` | `pct` = `aiYieldPct`; classes `unitLand`, `unitNaval`, `unitCivilian`, `unitReligious`, `building`, `district`, `project`, `repair`, plus `wonder` only when `aiYieldPct < 0` | `allCities` | `owner.controller ai` |
| `yield.pct` | one each for science, culture, faith, gold; `pct` = `aiYieldPct` | `allCities` | `owner.controller ai` |
| `growth.pct` | `pct` = `aiGrowthPct` | `allCities` | `owner.controller ai` |
| `influence.pct` | `pct` = `aiYieldPct` | `civ` | `owner.controller ai` |
| `combat.strength` | `amount` = `humanBarbarianCs` | `civ` (UNIT-530 applies it to every combatant of the civilization: unit, city, Encampment) | `owner.controller human`; `combat.opponentOwner barbarian` |

### 3.6 Victory types

| `type` | Condition | Toggle | Rules |
|---|---|---|---|
| `domination` | Own every city of `R(X)` (at least 2, or 1 when X is the only living major) | `victories.domination` | VIC-430, VIC-440 |
| `science` | Hold all three space components | `victories.science` | VIC-500 to VIC-550 |
| `culture` | `proj.utopia` completes | `victories.culture` | VIC-580, POL-700 |

Being the only living major is not a victory type (VIC-455).

### 3.7 Victory projects (`projects.json`, kind `'victory'`)

`projects.json` has one JSON Schema (ruling D4): a `oneOf` discriminated by `kind`, `'district'` rows being districts-buildings-wonders.md's and `'victory'` rows this shape, which culture-policies.md table 3.8 uses for `proj.utopia`:

```ts
type ProjectDef = DistrictProjectDef | VictoryProjectDef;   // DistrictProjectDef: districts-buildings-wonders.md
interface VictoryProjectDef {
  id: ProjectId;
  kind: 'victory';
  victory: 'science' | 'culture';
  tech: TechId | null;                  // unlocking tech (TECH-500); null = none
  baseCost: T10;                        // JSON in production, x10 at load (ARCH-740); see below for components
  requiresDistrict: DistrictTypeId;     // the generic type; its unique replacement counts (DIST-020)
  requiresBuilding: BuildingId | null;
  requiresPolicies: number;             // policies counted by POL-710; 0 = no requirement
  requiresEraIndex: number | null;      // the civ knows a tech of this era index or later; null = none
  oncePerCiv: boolean;                  // completes at most once per civilization (row 6 below)
  onePerCivQueued: boolean;             // at most one city of the civilization holds it in a queue
  onePerCityGroup: string | null;       // a city's queue may hold at most one item per non-null group
  repeats: false;
  purchasable: false;
}
```

The three component rows author no `baseCost`: `buildRuleset` sets it to `SPACE_COMPONENT_COST` (one tuning point, ARCH-760; the victory branch of the schema requires `baseCost` when `victory` is `'culture'` and forbids it when `'science'`).

**Table 3.7b: evaluation of a victory project in city `c` of civilization X** (VIC-505; first failing row gives the key)

| # | Field | Holds when | `science` key | `culture` key |
|---|---|---|---|---|
| 1 | `victory` | `meta.setup.victories[victory]` is true | `ERR_VICTORY_SCIENCE_DISABLED` | `ERR_POL_UTOPIA_DISABLED` |
| 2 | `tech` | null, or X knows it | not offered (TECH-500) | not offered |
| 3 | `requiresPolicies` | X's POL-710 count is at least the value | — | `ERR_POL_UTOPIA_POLICIES` (`adopted`, `required`) |
| 4 | `requiresEraIndex` | null, or X knows a tech whose era index is at least the value | — | `ERR_POL_UTOPIA_ERA` |
| 5 | `requiresDistrict`, `requiresBuilding` | `c` has a complete district of that type or its unique replacement, in any state, and, if `requiresBuilding` is not null, that building in it, in any state | `ERR_VICTORY_COMPONENT_FACTORY` | `ERR_POL_UTOPIA_DISTRICT` |
| 6 | `oncePerCiv` | false, or the project is not done for X: science, `victory.spaceComponents[X]` lacks it (currently held, VIC-515); culture, `stats[X]['victory.utopia']` is 0 (VIC-580) | `ERR_VICTORY_COMPONENT_DONE` | `ERR_VICTORY_UTOPIA_DONE` |
| 7 | `onePerCivQueued` | false, or no other city of X holds it in its queue | `ERR_VICTORY_COMPONENT_QUEUED` | `ERR_POL_UTOPIA_QUEUED` |
| 8 | `onePerCityGroup` | null, or `c`'s queue holds no other item with the same group | `ERR_VICTORY_COMPONENT_ONE_PER_CITY` | — |

Blocking (CITY-670 (e)) uses row 5's district and building, which must also be active (DIST-030).

**Rows**

| Field | `proj.launch_booster`, `proj.launch_guidance`, `proj.launch_capsule` | `proj.utopia` (culture-policies.md table 3.8) |
|---|---|---|
| `victory` | `'science'` | `'culture'` |
| `tech` | `tech.rocketry` | null |
| `baseCost` | `SPACE_COMPONENT_COST` (500 production, 5,000 tenths), set by `buildRuleset` | 450 (`UTOPIA_COST`, 4,500 tenths) |
| `requiresDistrict` | `dist.industrial_zone` | `dist.theater_square` (`dist.acropolis` counts) |
| `requiresBuilding` | `bld.factory` | null |
| `requiresPolicies` | 0 | 20 (`UTOPIA_POLICIES`) |
| `requiresEraIndex` | null | 4 (`UTOPIA_ERA`) |
| `oncePerCiv` | true | true |
| `onePerCivQueued` | true | true |
| `onePerCityGroup` | `'launch'` | null |
| `repeats`; `purchasable` | false; false | false; false |

| ID | Name | Unlocked by | Cost | Built in | Era score |
|---|---|---|---|---|---|
| `proj.launch_booster` | Space Launch: Booster | `tech.rocketry` | 500 | a city with Industrial Zone and Factory | 2 (eras-ages.md row 26) |
| `proj.launch_guidance` | Space Launch: Guidance | `tech.rocketry` | 500 | as above | 2 |
| `proj.launch_capsule` | Space Launch: Capsule | `tech.rocketry` | 500 | as above | 2 |

### 3.8 Victory warning stages (ruling A16)

`missing(X)`: cities of `R(X)` that X does not own; "foreign": in `R(X)` but not X's own. Every trigger event starts a full warning test (VIC-630).

| Kind | Stage | Condition | Trigger events | `detail` | Re-arms |
|---|---|---|---|---|---|
| `domination` | `capitals` | `missing(X) = DOMINATION_WARNING_MISSING` and X owns at least 1 foreign city of `R(X)` | `CityTransferred` | `held`, `required` | yes |
| `science` | `tree` | X knows all 40 techs | `TreeCompleted` | `techs` | no |
| `science` | `started` | a city of X has stored progress above 0 on any component | `ProjectStarted`, `ProjectCompleted`, `CityTransferred` | `components` (held), `turnsLeft` (least non-null `turnsLeft` of X's `inProgress` components, table 3.15) | yes |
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

`HallOfFameRecord = { gameId, recordedAt (ISO-8601 UTC), buildId, rulesetVersion, seed, civType, leader, difficulty, mapSize, mapType, opponents: CivTypeId[], humanResult, victoryType: 'domination' | 'science' | 'culture' | null, winnerCivType: CivTypeId | null, turn, finalScore, scoreParts: Record<string, number>, hofScore: number, rank: number (0 to 7, the table 3.10 band), playSeconds }`; `turn` is `victory.turn` if a victory was recorded, else the turn the game ended.

### 3.12 History stats (`TurnRecord.stats[civ]`, ARCH `HISTORY_STATS` order)

Majors only; other civilizations, and majors after elimination, get `[]`. Values come from the selectors when the history step runs.

| # | Stat | Definition |
|---|---|---|
| 0 | score | `score` total |
| 1 | science (T10) | civilization science total (CITY-550) |
| 2 | culture (T10) | culture total |
| 3 | gold (T10) | gold income before expenses (CITY-750) |
| 4 | production (T10) | sum of its cities' production totals |
| 5 | military power (hundredths) | the units system's selector `militaryPower(state, civ)` (units-combat.md section 8, exported by `rules/units`, ruling B11, AI-170): the sum over the civilization's living military units (levied units count for the levier, city-states.md CS-730) of `floor(AI_POWER_X100[cs] x hp / 100)`, `cs` being the unit type's base CS (units-combat.md table 3.1 CS column, or the unique unit's row) for every class, embarked or not, never RS, bombard strength or an embarked value. The victory system calls that selector and defines no formula of its own; diplomacy.md (DIP-850, DIP-860, DIP-960) and ai.md's public total power read the same selector |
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
| `auto` | `auto-<gameId>-<turn>-<tag>-<tabSession>`, `tag` = `start` (creation, turn start) or `end` (`GameEnded`); `tabSession` = `TAB_SESSION_LENGTH` characters of `0-9a-z` the host draws once per page load, so two tabs never overwrite each other | VIC-910 | the newest `autosaveKeep` of all games |
| `quick` | `quick` | F5 | 1, overwritten |
| `named` | `named-<gameId>-<savedAt in ms>` | save dialog, import | until deleted or replaced (VIC-920) |

`SaveMeta` (ARCH-670) gains `gameId`, `ended` (`phase = 'ended'`) and `playSeconds`; `SaveFile` gains `gameId` and `playSeconds`.

### 3.15 Selector return types (`rules/victory/selectors.ts`)

```ts
victoryProgress(state, viewer: CivId): VictoryProgressView                   // VIC-670
requiredCapitals(state, civ: CivId): CityId[]       // R(civ), in ascending original-owner CivId
missingCapitals(state, civ: CivId): CityId[]        // the cities of requiredCapitals civ does not own, same order
spaceStatus(state, civ: CivId): ComponentStatus[]   // victoryProgress(state, civ)'s own row: science.components
difficultyRow(state, ctx): DifficultyDef            // the rules/engine helper (ARCH-450), ctx.rules.difficulties[meta.setup.difficulty], re-exported here
score(state, civ: CivId): Breakdown                 // VIC-760, table 3.9
// military power (table 3.12 stat 5, FinalTableRow.militaryPower) is units-combat.md's
// militaryPower(state, civ) from rules/units/selectors.ts; rules/victory does not export one
endGameSummary(state, ctx, playSeconds: number): EndGameSummary            // VIC-880

interface VictoryProgressView { rows: VictoryProgress[]; unmetCount: number }
interface VictoryProgress {
  civ: CivId;
  met: boolean;                       // false only for an unmet major shown for its warning
  alive: boolean;
  eliminatedTurn: Turn | null;
  score: number | null;               // score total; null for an eliminated row or a met = false row
  warnings: string[];                 // its victory.warnings keys without the `${civ}:` prefix, sorted
  domination: DominationProgress | null;   // the three blocks are null for an eliminated row,
  science: ScienceProgress | null;         // and for a met = false row unless it holds
  culture: CultureProgress | null;         // a warning key of that kind
}
interface DominationProgress { enabled: boolean; held: number; required: number; capitals: CapitalStatus[] }
interface CapitalStatus { city: CityId | null; originalOwner: CivId; holder: CivId | null }
interface ScienceProgress { enabled: boolean; techs: number; components: ComponentStatus[] }
interface ComponentStatus {
  project: ProjectId;                 // table 3.7 order
  status: 'done' | 'inProgress' | 'none';
  city: CityId | null;
  progress: T10;
  cost: T10;
  turnsLeft: number | null;
}
type CultureProgress = CultureVictoryProgress & { enabled: boolean };     // POL-820
interface EndGameSummary {
  humanResult: 'victory' | 'defeat' | 'retired' | 'eliminated' | 'none';
  victoryType: 'domination' | 'science' | 'culture' | null;
  winner: { civ: CivId; civType: CivTypeId; leader: LeaderId } | null;
  turn: Turn;
  difficulty: DifficultyId; mapSize: MapSizeId; mapType: MapTypeId; seed: string;
  playSeconds: number;
  finalScore: Breakdown | null; hofScore: number | null; rank: number | null;   // null in a spectator game
  graphs: { turns: Turn[]; stats: number[][][]; eraScore: number[][] };
  replay: { lastTurn: Turn; markers: HistoryMarker[] };
  timeline: (MomentRecord | HistoryMarker)[];
  finalTable: FinalTableRow[];
}
interface FinalTableRow {
  civ: CivId; result: 'winner' | 'living' | 'eliminated'; eliminatedTurn: Turn | null;
  score: number; cities: number; population: number; techs: number; policies: number;
  wonders: number; greatPeople: number; militaryPower: number; lifetimeScience: T10; lifetimeCulture: T10;
}
```

Field rules:

- **Explored rule.** For a viewer other than the row's civilization, a `CapitalStatus.city`, a `ComponentStatus.city` or a `utopia.city` (POL-820) is null when that city's tile is not in the viewer's explored set (`Civ.explored`); the numbers stay. `CapitalStatus.holder` is the city's current owner, null when `city` is null or the owner is a major or city-state that the viewer neither is nor has met.
- **Domination.** `required` = size of `R(civ)`; `held` = how many of them civ owns; `capitals` has one entry per city of `R(civ)`, in ascending `originalOwner`.
- **Science.** `techs` = techs known of the 40. A component is `done` when `victory.spaceComponents[civ]` holds it (`city` the holder, `progress = cost`); `inProgress` when a city of civ holds it in its queue or holds stored progress above 0 on it (VIC-515 leaves at most one city with progress; a city that queues it without progress is that city), `progress` being its stored progress there (0 if none); else `none` (`city` null, `progress` 0). `cost` is the item's effective cost (CITY-600) in `city`, or `SPACE_COMPONENT_COST` in tenths when `city` is null. `turnsLeft = ceil((cost - progress) / P)`, `P` being the CITY-610 production toward the item in that city from the yields selector, when the status is `inProgress`, the item is that city's `queue[0]` and `P > 0`; otherwise null (the same rule as POL-820's Utopia).
- **End-game summary.** `humanResult`: `'none'` without a human seat; else `'retired'` if `retiredTurn` is set; else `'eliminated'` if CivId 0 is not living; else `'victory'` if `winner = 0`; else `'defeat'`. `turn`: `victory.turn`, else `retiredTurn`, else CivId 0's `eliminatedTurn`, else `meta.turn`. `finalScore` = `score(state, 0)`: while `continued` is false the state has not changed since `GameEnded`, so it is VIC-770's final score; after "Keep playing" it shows the current score and the Hall of Fame keeps the recorded one. `hofScore` and `rank` follow VIC-780 and VIC-790 from it. `graphs.turns[i]` = `history.turns[i].turn`, `stats[i][civ]` = that record's `stats[civ]`, `eraScore[i][civ]` = the sum of `score` over civ's `history.moments` records with `turn <= turns[i]`. Replay frames come from `replayOwnersAt(state, t)` for `t` = 0 to `replay.lastTurn` (the last record's turn). `timeline` is sorted by turn, moments before markers within a turn, each in recorded order. `finalTable` has one row per major in CivId order: `score` is stat 0 of the last record with a non-empty entry for it; the other fields are current values (0 for an eliminated major except `techs`, `policies`, `greatPeople` and the lifetime totals).

## 4. Constants

Game constants live in `data/rules/constants/vic.json` (read as `ctx.rules.constants.VIC.<NAME>`, ARCH-760), those marked (host) in `src/host/constants.ts`. `AUTOSAVE_SLOTS` (10, the default of the `autosaveKeep` setting), `LOG_KEEP_TURNS` (20), `SAVE_DB_NAME` and `SETTINGS_KEY` are architecture.md's. `UTOPIA_COST`, `UTOPIA_POLICIES` and `UTOPIA_ERA` are `proj.utopia`'s fields (culture-policies.md).

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `SPACE_COMPONENT_COST` | 500 | production per component (copied into each component's `baseCost`, table 3.7) | 350 to 700 | ruling A13 |
| `SCIENCE_WARNING_COMPONENTS` | 2 | components | fixed | ruling A16 |
| `DOMINATION_WARNING_MISSING` | 1 | capitals | fixed | ruling A16 |
| `GAME_LENGTH_TARGET` | 200 | turns | fixed | decision 4; T of ruling B5 |
| `SCORE_PER_CITY`; `SCORE_PER_CITIZEN` | 5; 2 | points | 3-8; 1-3 | Civ VI R&F; `world-systems.md` 3.2 and G4 |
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
| `TAB_SESSION_LENGTH` (host) | 8 | characters | fixed | design |
| `SAVE_NAME_MAX` (host) | 40 | characters | 24 to 64 | design |
| `AUTOSAVE_INTERVAL_DEFAULT` (host) | 1 | turns (setting choices 1, 2, 5) | fixed | `player-feedback.md` 3.3; ui-ux.md table 3.14 |
| `RESUME_EVENTS` (host) | 5 | events | 3 to 10 | `player-feedback.md` 3.3 |

## 5. Edge cases

| Situation | Outcome |
|---|---|
| One capture eliminates the last rival and completes domination | `CivEliminated`, then `VictoryAchieved {type: 'domination'}`; one `GameEnded` |
| Every rival is eliminated with domination switched off | `CivEliminated` only; no victory is recorded and the last major plays on toward an enabled science or culture victory (VIC-455) |
| Every rival is eliminated before founding a city | `R(X)` holds only X's own original capital; with domination on and X owning it, X wins domination at the last elimination (VIC-440, VIC-370); otherwise play continues (VIC-455) |
| The last living major does not own every city of `R(X)` (a Free City unit captured one, cities.md CITY-850) | No domination until it takes that city (VIC-460); science and culture stay open (VIC-455) |
| Two-major game | One capture of the rival's original capital wins; the `capitals` warning fires only when a third party holds X's own original capital. War grace and two capital defenders (ai.md) protect the opening |
| A captured original capital offers liberation (taken from a third civilization) | Domination is tested at the transfer, before the choice |
| X lost its own original capital but holds every foreign one | `missing(X) = 1`: `capitals` warning; recapturing it wins |
| The capture that gives an AI domination also eliminates the human | One `GameEnded {winner: AI, type: 'domination', humanResult: 'eliminated'}` |
| The third component completes in step 6 before later cities have produced | Victory; the rest of step 6 and steps 7 to 22 are skipped; on "Keep playing" step 2 is rebuilt and steps 7 to 25 run (VIC-720) and those cities lose that round's production |
| All three components complete in one step in three cities | The second issues `components`, the third wins in the same step; `started` was issued when the first received production, and `tree` before any component could start (components need `tech.rocketry`, the 40th tech) |
| Victory-project progress (a component or `proj.utopia`) left in a city whose queue no longer holds it | Kept (CITY-680) and shown as in progress (VIC-670; Utopia through POL-820's `utopia` city) until that project is queued in another city of X, which deletes it (VIC-515, ruling F7) |
| A component city revolts, is ceded or captured, then recaptured | The component is lost at the first transfer and not restored; it is buildable again at once (done means held, table 3.7b row 6) |
| Victory projects after "Keep playing" | Still buildable while not done; completion records nothing; era score applies |
| Retire after a victory and "Keep playing" | Refused (`ERR_TURN_RETIRE_DECIDED`); the player quits to the main menu |
| A victory recorded during the human's own move | `resume = {phase: 'player', activeCiv: 0, nextStep: null}`; history updates this turn's record; the same record is updated again by step 23 if play continues |
| A victory recorded during an AI major's turn | `resume = {phase: 'ai', activeCiv: <that AI>, nextStep: null}`; after "Keep playing" the controller restarts `AIHost.plan` at that civilization (VIC-720) |
| A victory is recorded while warning keys exist | `warnings = []` (VIC-600), so diplomacy.md's `attitude.close_to_victory` "imminent" ends; no key is added afterwards |
| A major holding warning keys is eliminated | Its keys, re-arming or not, are removed at the elimination (VIC-370, VIC-640) |
| A warning names a major the viewer has not met | The alert names "An unmet civilization"; the victory screen adds an "Unmet civilization" row with that victory only (VIC-670) |
| Spectator setup (no human seat) | VIC-105: CivId 0 plays in the AI phase; `GameEnded {humanResult: 'none'}`; no autosave or Hall of Fame |
| A spectator game's CivId 0 is eliminated | Step 25 makes the lowest living CivId active (VIC-270, ARCH-500); the AI host plays on until a victory or the tool's turn limit |
| Test flag `noVictory` set (bench, performance game) | Victories qualify but none is recorded (VIC-600); warnings are issued; the human's elimination still ends the game |

## 6. Interactions

| Document | Reads from VIC | Supplies to VIC |
|---|---|---|
| architecture.md | — | ARCH-500 to ARCH-570 turn and end model, Tables 3.11 and 3.11b, ARCH-620 seed, ARCH-660 to ARCH-720 saves, `victory` and `history` slices |
| cities.md | elimination (CITY-120, CITY-890); victory-project evaluation from `VictoryProjectDef` (VIC-505, table 3.7b) in CITY-590 and CITY-670, including the done test of row 6; VIC-515's progress deletion in `SetQueue` (CITY-580) for every victory project, `proj.utopia` included (ruling F7); difficulty effects in CITY-350, CITY-540, CITY-610 | CITY-110 to CITY-130 capitals, CITY-600 to CITY-690 production and purchase, CITY-810 transfer reset, `STARTING_GOLD`, `ERR_CITY_NOT_PURCHASABLE` |
| culture-policies.md | culture victory record (POL-700); POL-740 warnings (VIC-640); setup toggle (POL-710); the `VictoryProjectDef` shape for its `proj.utopia` row (table 3.8); `stats[civ]['victory.utopia']` as Utopia's done test; one Utopia progress record per civilization (VIC-515, cited by POL-710; ruling F7) | POL-710 policy count, `CULTURE_WARNING_POLICIES`, `UTOPIA_COST`, `UTOPIA_POLICIES`, `cultureVictoryProgress` |
| technology.md | AI science percentage (TECH-220); score from techs and Future Techs | `TreeCompleted` (TECH-350), TECH-560 unlock |
| districts-buildings-wonders.md | DIST-820 is applied by VIC-160; `projects.json`'s kind `'victory'` branch | Industrial Zone, Factory, pillage blocking, DIST-020 uniques, `DistrictProjectDef` |
| eras-ages.md | `MomentRecord`s (ERA-600); lifetime era score in the score; VIC-720 reruns step 21 when it was not reached | row 26 component moment, ERA-280 |
| great-people.md | GP-950 on `CivEliminated` | Goddard's legacy `production.pct`, limited to the three component IDs (table 3.5; VIC-520); `recruited` |
| units-combat.md | barbarian bonus (UNIT-530, scope `civ`); Emperor promotion (UNIT-860, UNIT-840 pending count) | stacking slots; the `militaryPower(state, civ)` selector (section 8, ruling B11) for table 3.12 stat 5 and the final table (VIC-880) |
| city-states.md | `alive` on conquest and liberation (VIC-390); AI `influence.pct` | CS-060 selection (`rngFor(seed, 'setup', 'citystates')`) |
| loyalty.md | — | original capitals never revolt (LOY-340); Free Cities never eliminated (LOY-500) |
| map.md | setup fields (MAP-100 to MAP-130, MAP-800); starting units on or next to the start (MAP-990) | `map.starts`, `revealTiles`, size limits |
| religion.md | `religionLimit`; AI faith percentage (REL-810) | founded religions |
| trade.md, tiles-improvements.md | `unitsNeedOrders` | TRADE-170, TILE-690 |
| diplomacy.md | enforces `warGraceTurn` for own and joint declarations, never for DIP-320 automatic joins (VIC-180, DIP-940, DIP-610); reacts to `CivEliminated` (treaties end with cause `eliminated`, last-city grievance); `victory.warnings` for `attitude.close_to_victory`, whose weight it reads as `difficultyRow(state, ctx).closeToVictoryPct` (VIC-205, ruling E14) | met status (DIP-030); `WarDeclared`, `PeaceMade` |
| world.md | `barbarians`, `villages`; WORLD-320 reads `difficultyRow(state, ctx).barbarianBorderTurn` (VIC-190) | — |
| ai.md | difficulty behaviour fields `aiTopChoices`, `aiWarMotivation`, `victoryDenialMax`, `aiEnvoyKeep` and `ratioHumanDivisorPct` (VIC-200; AI-850, AI-870, AI-930, AI-940, ai.md table 3.19), warnings, `victoryProgress`, `flags.aiFocusPreferred`, spectator seats (VIC-105) | — (total power is units-combat.md's `militaryPower`, which AI-170 also reads) |
| testing-balance.md | spectator setups (VIC-105) for TEST-420; `flags.aiFocusPreferred` (TEST-415); `flags.noVictory` (VIC-600) for TEST-810 and TEST-820; constants `SPACE_COMPONENT_COST` and the score weights | — |
| ui-ux.md, art-audio.md | setup, victory (UI-580), end (UI-950), Hall of Fame and save screens (UI-980); autosave settings `autosaveInterval` and `autosaveKeep` (table 3.14, UI-920); victory banner and music | the turn summary's scope, filter and grouping (UI-710, used by VIC-300) |

**Changes this document asks of other documents:** ruling F7 (VIC-515 now covers every victory project): cities.md applies the deletion to `proj.utopia` as well in CITY-580, in CITY-680's list of deletions and in its "space component moved to another city" edge case (which today keeps CITY-680's rule for Utopia), and culture-policies.md POL-710 cites VIC-515. Nothing else is outstanding.

**Contract additions** (this document's contract work package, ARCH-170):

- `GameSetup`: `'random'` accepted for `mapType` and `players[].civType` as `createGame` input only; `flags` keys `continentsTwoPlusTwo`, `aiFocusPreferred` and `noVictory` (VIC-600, TEST-810; ruling E18); the comment on `players` reads "players[0] is the human seat; `human: false` on every seat makes a spectator game (VIC-105)". `GameSetup` has no `gameId` (VIC-050).
- ARCH-230, ARCH-500, ARCH-520 and Table 3.11 step 25: in a spectator game CivId 0 is an AI-controlled major, step 25 sets `phase = 'ai'` and `activeCiv` = the lowest living CivId, and the AI host plays until `phase = 'ended'` or the tool's turn limit.
- The victory-type union of `VictorySlice.type`, `VictoryAchieved.type`, `GameEnded.type`, `HallOfFameRecord.victoryType` and `EndGameSummary.victoryType` is `'domination' | 'science' | 'culture'` (plus `null` where nullable); `'conquest'` is removed (VIC-455).
- `VictorySlice.resume.nextStep: number | null`; warning keys `${civ}:${kind}:${stage}`; `VictoryWarning.stage`; event `SpaceComponentLost {civ, project, city}` (owner victory, Log yes, consumers S, N, R); `GameEnded.humanResult` adds `'none'`; `HistorySlice.markers: HistoryMarker[]`.
- Engine export `runRoundSteps(state, ctx, fromStep)` in `rules/engine`, called only by the `ContinueAfterVictory` handler (VIC-720). ARCH-570 note: in that call step 2 is rerun on the post-victory state, so items completed earlier in the stopped step count in that round's yields, and step 4's science shortfall is not re-applied.
- ARCH-350's ended-game check refuses with `ERR_ENGINE_GAME_ENDED`.
- `SaveFile.gameId`, `SaveFile.playSeconds`; `SaveMeta.gameId`, `.ended`, `.playSeconds`. ARCH-680 codec: `encodeSave(state, name, session?)` with `session = {gameId, playSeconds}` (default `{gameId: '', playSeconds: 0}`), and `decodeSaveFile(bytes): Promise<{state, gameId, playSeconds}>` beside `decodeSave`. `HallOfFameRecord`.
- ARCH-670 and Table 3.11's autosave row: the interval and the kept count come from the settings `autosaveInterval` and `autosaveKeep` (VIC-910).
- ARCH Table 3.12 setup row: keys `rngFor(seed, 'setup', 'maptype' | 'civs' | 'citystates')`.
- `ProjectDef` kind `'victory'` as table 3.7's `VictoryProjectDef`; condition kind `owner.controller`; stats keys `victory.first_component` and `victory.utopia`.

## 7. Player-facing information

- **Setup screen** (ui-ux.md): table 3.1 fields; disabled choices show their table 3.2 reason ("Large maps need 2 to 3 opponents"). Each difficulty states the player-relevant fields of its table 3.4 row (UI-140's tooltip), in this order: the AI yield and growth bonuses (`aiYieldPct`, `aiGrowthPct`; omitted at 0); "AI may declare war on you from turn N" (`warGraceTurn`); "your units +N strength against barbarians" (`humanBarbarianCs`; omitted at 0); "barbarians stay out of your territory until turn N" (`barbarianBorderTurn`, VIC-190; omitted at 0); the AI starting extras (`aiExtraStartUnits`, `aiStartPromotions`; omitted when none); "AI dislike of a civilization close to victory xN" (`closeToVictoryPct` / 100; omitted at 100). For King: "AI production, science, culture, faith and gold +15%, growth +15%; AI may declare war on you from turn 16; your units +2 strength against barbarians; AI starts with 1 extra Warrior; AI dislike of a civilization close to victory x2". For Chieftain: "AI production, science, culture, faith and gold −20%, growth −20%; AI may declare war on you from turn 50; your units +7 strength against barbarians; barbarians stay out of your territory until turn 20". The seed is editable and copyable, with "Regenerate".
- **Victory screen** (VIC-670, table 3.15; layout UI-580), per row: score with its `Breakdown`; "original capitals `held` / `required`" with each capital's holder ("?" when null); "techs n / 40" and each component as done (city), in progress (city, progress / `SPACE_COMPONENT_COST`, turns left) or not started; culture per POL-820 ("policies n / `UTOPIA_POLICIES`", Industrial era, Utopia city, progress / `UTOPIA_COST`, turns left); "n civilizations not yet met" from `unmetCount`; an unmet warned major as "Unmet civilization" with only the warned victory. Switched-off types are greyed with "Switched off in setup"; after "Keep playing" a banner reads "Decided: <civilization>, <type> victory, turn n".
- **Score tooltip:** "Cities 4 x 5 = 20; Citizens 26 x 2 = 52; Techs 22 x 3 = 66; Policies 9 x 2 = 18; Wonders 2 x 15 = 30; Districts 6 x 2 = 12; Great people 2 x 5 = 10; Religion 10; Era score 41; Total 259".
- **AI yields:** wherever an AI city's yields appear, the line "Difficulty (King) +15%".
- **Notifications:** `VictoryWarning` (alert, never below toast), `CivEliminated` (alert), `SpaceComponentLost` (alert for the owner, info for others); `TreeCompleted` has no card of its own: another civilization's tree completion shows only as `VictoryWarning` stage `tree` (ruling E13), and the human's own is a line of its `tech.rocketry` card (ui-ux.md table 3.7); `VictoryAchieved` and `GameEnded` open a full-screen banner (type, leader, turn, one quote; music per art-audio.md), then the end screens.
- **End screens:** VIC-880 data (`endGameSummary`); tabs, controls and buttons: UI-950.
- **HUD:** "Turn n"; the end-turn button names the first blocker, or reads "AI turns... k / m" during the AI phase.
- **Saves:** rows from `SaveMeta` (leader, civilization, turn, difficulty, map, saved time, "Ended"); storage usage and export per ARCH section 7; load errors use the VIC-930 keys.

## 8. AI hooks

Logic is ai.md's; this document supplies data and selectors.

- **Victory focus** (ruling B11): chosen on turn 1, re-evaluated every 20 turns, among enabled types only. With `flags.aiFocusPreferred` (tools and tests only, table 3.1) every AI takes its leader's preferred focus (the highest `focusPref`, civilizations.md CIV-920; ai.md AI-115) on turn 1 and skips the focus reviews.
- **Science:** queue components as soon as VIC-510 allows, in up to three Factory cities by descending production, one each; queuing a component elsewhere deletes stored progress (VIC-515).
- **Victory denial:** react to `VictoryWarning` and `victoryProgress`; target the city holding components or Utopia (capture deletes them, VIC-550, POL-720) or the missing original capital; at most `victoryDenialMax` AIs at once.
- **Difficulty:** honour `aiTopChoices`, `aiWarMotivation`, `victoryDenialMax`, `aiEnvoyKeep`, `ratioHumanDivisorPct` and `warGraceTurn` through `difficultyRow(state, ctx)`; pick the Emperor starting promotions.
- **Turn end:** resolve every applicable blocker, then `EndTurn {force: false}`. AIs never `Retire` or `ContinueAfterVictory`.
- **Spectator seats:** in a spectator game the AI also plays CivId 0 (VIC-105).
- **Selectors** (signatures and types in table 3.15): `score`, `victoryProgress`, `requiredCapitals`, `missingCapitals`, `spaceStatus`, `difficultyRow`. Total military power is units-combat.md's `militaryPower` (section 8), not a victory selector.
- **Last major living:** with domination off, an AI that has eliminated every rival keeps its science or culture plan (VIC-455).

## 9. Test scenarios

Unless stated: Prince, every victory enabled, majors A (CivId 0, human), B (1), C (2) with original capitals `a`, `b`, `c`.

1. **Domination on capture (VIC-440, VIC-600, VIC-700).** Given A owns `a` and `b`, C owns `c` and one other city, when A's Swordsman captures `c` on turn 140, then `CityTransferred`, `VictoryAchieved {civ: 0, type: 'domination', turn: 140}` and `GameEnded {winner: 0, type: 'domination', humanResult: 'victory'}` (both with `seenBy [0, 1, 2]`) follow in that order; `phase = 'ended'`; `warnings = []`; `resume = {phase: 'player', activeCiv: 0, nextStep: null}`; `history.turns` ends with one turn-140 record; C is living.
2. **Warning and re-arm (VIC-620, VIC-640).** Given B owns `b` and `a`, step 22 emits `VictoryWarning {civ: 1, kind: 'domination', stage: 'capitals', detail: {held: 2, required: 3}}` with `seenBy [0, 1, 2]`, and `warnings = ["1:domination:capitals"]`. The next round emits nothing. A recapturing `a` removes the key; B retaking `a` emits the warning again.
3. **Elimination before founding (VIC-350, VIC-370).** Given C never founded a city and owns a Settler, a Warrior and a Scout, when a barbarian kills the Settler, then the Warrior and Scout are removed (cause `eliminated`), `alive = false`, `eliminatedTurn` is the current turn, `CivEliminated {civ: 2, by: <barbarian CivId>}` is emitted and `R(A) = {a, b}`.
4. **Last major living (VIC-440, VIC-455).** Given 2 majors and domination off, when A captures `b`, B's only city, on its own turn, then B is eliminated (`CivEliminated {civ: 1, by: 0}` after the `CityTransferred`), no `VictoryAchieved` or `GameEnded` is emitted, `victory.winner` stays null and `phase` stays `'player'`. With domination on, `VictoryAchieved {civ: 0, type: 'domination'}` and `GameEnded {winner: 0, type: 'domination', humanResult: 'victory'}` follow the `CivEliminated`. Separately, with 3 majors and domination on, B eliminated before founding a city and C never having founded one and owning only a Settler, A owning `a` and at war with C: while C lives, `R(A) = {a}` and nothing is recorded; when A's Warrior captures C's Settler (`UnitCaptured`, UNIT-760), then `CivEliminated {civ: 2, by: 0}` and `VictoryAchieved {civ: 0, type: 'domination'}` follow in that order (VIC-370, VIC-440); with domination off, only `CivEliminated`.
5. **Component buildability (VIC-510).** Given A knows Rocketry, cities P and Q with Industrial Zone and Factory, R with an Industrial Zone only: `SetQueue P [booster]` is valid; then `SetQueue Q [booster]` fails `ERR_VICTORY_COMPONENT_QUEUED`, `SetQueue Q [guidance]` is valid, `SetQueue P [booster, capsule]` fails `ERR_VICTORY_COMPONENT_ONE_PER_CITY`, `SetQueue R [capsule]` fails `ERR_VICTORY_COMPONENT_FACTORY`, and `PurchaseItem {P, booster, gold}` fails `ERR_CITY_NOT_PURCHASABLE` (CITY-690). With science off, P lists `ERR_VICTORY_SCIENCE_DISABLED`.
6. **Component production (VIC-520, VIC-160).** Given King, AI B has recruited Robert Goddard (his legacy is active), a B city with production 60 (600 tenths), no overflow, building the Booster: `q = 15 + 15`, `P = 600 + 180 = 780` tenths, so the Booster (5,000) completes on the 7th turn. A human city with production 60 whose owner has recruited Goddard gets `P = 690`: 8 turns.
7. **First component and loss (VIC-530, VIC-550).** Given A completes the Booster in P, then every tile is revealed to A and `stats[0]['victory.first_component'] = 1`. Guidance completes in Q: `VictoryWarning {civ: 0, kind: 'science', stage: 'components', detail: {components: 2}}`. When B captures P: `SpaceComponentLost {civ: 0, project: 'proj.launch_booster', city: P}`, `spaceComponents[0] = {'proj.launch_guidance': Q}`, key `0:science:components` removed, Booster buildable again in another Factory city.
8. **Mid-round science victory and Keep playing (VIC-610, VIC-720, VIC-910).** Given B holds Booster and Guidance and completes the Capsule in step 6 of turn 175, then `VictoryAchieved {civ: 1, type: 'science', turn: 175}`, `GameEnded {winner: 1, type: 'science', humanResult: 'defeat'}`, steps 7 to 22, 24 and 25 do not run, `meta.turn = 175`, `resume = {phase: 'player', activeCiv: 0, nextStep: 7}`. `ContinueAfterVictory` calls `runRoundSteps(state, ctx, 7)`: step 2 is rebuilt and steps 7 to 25 run; the command's events end with `TurnStarted {turn: 176}` and `CivTurnStarted {civ: 0}`; `meta.turn = 176`, `phase = 'player'`, `resume = null`, `history.turns` holds one turn-175 record; the host (interval 1) writes the turn-176 autosave and shows the turn summary. A later domination by A records nothing. Variant: if instead B's domination is recorded during B's own turn, `resume = {phase: 'ai', activeCiv: 1, nextStep: null}`; after `ContinueAfterVictory` no round step runs, `phase = 'ai'`, `activeCiv = 1`, and the controller calls `AIHost.plan`, which continues civilization 1's turn.
9. **Score (VIC-760).** Given A has 4 cities, population 26, 22 techs, 9 policies, 2 wonders, 6 complete non-centre districts, 2 great people, a founded religion, no foreign capital or component and lifetime era score 41, `score` is 20 + 52 + 66 + 18 + 30 + 12 + 10 + 10 + 41 = 259 with table 3.9's parts in order.
10. **Hall of Fame (VIC-780 to VIC-800).** Given King and a human science victory on turn 172 with final score 610: `winBonus = 200 + 2 x 78 = 356`, `hofScore = floor(966 x 125 / 100) = 1207`, band 6 "Sovereign". A Prince defeat with 480 gives 480 (band 2); an Emperor retirement with 300 gives 450. With 50 stored records whose lowest is 500, the 480 record is deleted at once; finishing the same `gameId` again replaces its record.
11. **Setup validation (VIC-020).** `mapsize.large` with 1 opponent: `ERR_VICTORY_SETUP_OPPONENTS {min: 2, max: 3}`; all victories off: `ERR_VICTORY_SETUP_NO_VICTORY`; `[civ.rome, civ.rome]`: `ERR_VICTORY_SETUP_CIV_DUPLICATE`; seed `"  my seed "` trims to `"my seed"` and fails `ERR_VICTORY_SETUP_SEED`; seed `"Ab-12"` passes; `cityStateCount` 6 on Small: `ERR_VICTORY_SETUP_CITY_STATES {max: 5}`; `human` true on `players[0]` and `players[1]`: `ERR_VICTORY_SETUP_HUMAN`; `flags {aiFocusPreferred: true}` passes; all victories off with `flags {noVictory: true}` passes (check 10 skipped); `flags {noVictory: 1}`: `ERR_VICTORY_SETUP_FLAG {flag: 'noVictory'}`; `flags {foo: true}`: `ERR_VICTORY_SETUP_FLAG {flag: 'foo'}`.
12. **Random resolution (VIC-030).** Given seed `"vic-12"`, players `[civ.korea, 'random', 'random']` and `mapType 'random'`, two `createGame` runs give equal `meta.setup` without `'random'`, two AI civilizations distinct from each other and from `civ.korea`, and equal `hashState`.
13. **Difficulty effects (VIC-160).** An AI city with production 40 and no other modifier: on King `P` is 46 toward a Library and 40 toward `won.pyramids`; on Chieftain 32 toward both; a human city gets 40. A King AI city with science 200 tenths and no other percentage shows "Difficulty (King) +15%" = 30, total 230. A Chieftain AI city with food surplus 30 tenths and no other growth modifier grows by `floor(30 x 80 / 100) = 24` tenths.
14. **War grace (VIC-180, DIP-940, DIP-320).** On Prince, B is Unfriendly toward A with `motivation[A] = 18` (above `WAR_MOTIVATION_UNFRIENDLY` 15) and `View(B→A).massingWarned = 20`: B's `DeclareWar` on A is refused `ERR_DIP_GRACE` on turn 23 and valid on turn 24. Separately, A, B and C know `tech.chivalry`, three majors live, B and C hold a defensive pact (DIP-530), and B has met A, is at peace with it and holds no treaty with it: on turn 23 A declares war on C and B joins against A automatically (in `WarDeclared.joined`). With an alliance between B and C instead of the pact, B also joins.
15. **Blockers (VIC-280, VIC-290).** Given the human has research and every city queue set and no other blocker, plus a Warrior with 2 moves and no order, a Scout on `explore` and a sleeping Builder, `EndTurn {force: false}` fails `ERR_TURN_BLOCKED {kind: 'unitsNeedOrders'}`, `getBlockers` holds one `unitsNeedOrders` entry (the Warrior), and `EndTurn {force: true}` succeeds with `CivTurnEnded {civ: 0}` then `CivTurnStarted {civ: 1}`.
16. **Retire (VIC-710).** On turn 80 with no victory, `Retire` sets `retiredTurn = 80`, `phase = 'ended'`, emits `GameEnded {winner: null, type: null, humanResult: 'retired'}` with `seenBy [0, 1, 2]`, and the history step updates the turn-80 record once; `EndTurn` is then refused `ERR_ENGINE_GAME_ENDED` (ARCH-350). In another game, `Retire` by civilization 1 on its own turn fails `ERR_TURN_RETIRE_NOT_HUMAN`.
17. **History and replay (VIC-840 to VIC-870).** Given 3 city-states owning 7 tiles each at creation, `history.turns[0]` has 21 `ownerDelta` entries. When A founds its capital (7 tiles) on turn 1 and nothing else changes, the turn-1 record has 7 entries of value 1; `replayOwnersAt(0)` has 21 owned tiles and `replayOwnersAt(1)` 28. A city razed on turn 50 on tile x and refounded on x on turn 60 is shown at turn 49 and 60, not at 55.
18. **Starting units (VIC-110, VIC-120).** Given Emperor and Aztec AI B whose start tile's direction-0 neighbour is water and direction-1 and direction-2 neighbours are grassland: Settler and `unit.warrior` stand on the start tile, the Scout on the direction-1 tile, the extra `unit.warrior` on the direction-2 tile, the Builder on the direction-1 tile (free civilian slot); both Warriors and the Scout have `pendingPromotions(unit) = 1`, every unit of B has `moves = maxMoves` (created by `createUnit` with cause `start`, UNIT-090), and B owns no `unit.eagle_warrior` (CIV-220). The human has exactly a Settler, a Warrior and a Scout.
19. **Autosave (VIC-910).** With `autosaveKeep` 10 and 10 autosaves stored, the start of turn 31 (interval 1) writes one and deletes the oldest by `savedAt`, leaving 10. With interval 5, autosaves are written at the starts of turns 1, 6, 11 and 16 only. Changing `autosaveKeep` to 3 makes the next autosave leave the 3 newest.
20. **Spectator game (VIC-105).** Given seed `"spec-1"`, `mapsize.medium`, players `[civ.korea, 'random', 'random']`, every `SetupPlayer` with `human: false`, Emperor: `validateSetup` returns `[]`; after `createGame` civilizations 0 to 2 have `isHuman = false`, `meta.phase = 'ai'`, `activeCiv = 0`, and civilization 0 has a Settler, 2 Warriors, a Scout and a Builder, each military unit with `pendingPromotions = 1`. On civilization 0's turn `Retire` fails `ERR_TURN_RETIRE_NOT_HUMAN`. After step 25 `phase = 'ai'`, `activeCiv = 0` and `CivTurnStarted {civ: 0}` is emitted; had civilization 0 been eliminated during the round, step 25 would set `activeCiv = 1` and emit `CivTurnStarted {civ: 1}` (VIC-270). When civilization 1 captures the last original capital it lacks, `VictoryAchieved {civ: 1, type: 'domination'}` and `GameEnded {winner: 1, type: 'domination', humanResult: 'none'}` follow, and `ContinueAfterVictory` by civilization 0 fails `ERR_TURN_CONTINUE_NOT_ALLOWED`. The host would write no autosave and no Hall of Fame record.
21. **Culture stages and victory (VIC-580, VIC-620 to VIC-640).** Given A with 17 policies, when A adopts its 18th, `VictoryWarning {civ: 0, kind: 'culture', stage: 'policies', detail: {policies: 18}}` is emitted and `0:culture:policies` added. Later A has 20 policies and an Industrial tech, and city M (Theater Square, production toward Utopia 120) receives its first Utopia production in step 6: `ProjectStarted`, then `VictoryWarning {civ: 0, kind: 'culture', stage: 'utopia', detail: {progress: 1200, cost: 4500, turnsLeft: 3}}` (`ceil(3,300 / 1,200)`). When B captures M, Utopia progress in M is deleted (CITY-810) and `0:culture:utopia` is removed while `0:culture:policies` stays. When Utopia, restarted in city N (warning issued again), completes on turn 168, `stats[0]['victory.utopia'] = 1`, `VictoryAchieved {civ: 0, type: 'culture', turn: 168}`, `warnings = []` and `GameEnded {winner: 0, type: 'culture', humanResult: 'victory'}` follow.
22. **Tree and launch-start warnings (table 3.8).** When A's research completes `tech.rocketry` in step 7 of turn 165, `TreeCompleted {civ: 0}` is followed by `VictoryWarning {civ: 0, kind: 'science', stage: 'tree', detail: {techs: 40}}` with `seenBy [0, 1, 2]` and key `0:science:tree`; with science switched off, neither. On turn 166 A's city P (production toward the Booster 600 tenths, Booster at `queue[0]`, Guidance next) receives its first Booster production: `VictoryWarning {civ: 0, kind: 'science', stage: 'started', detail: {components: 0, turnsLeft: 8}}` (`ceil(4,400 / 600)`). The Booster completes on turn 174 (5,400 of 5,000): no component has progress, so `0:science:started` is removed; on turn 175 the Guidance receives 1,000 (600 plus 400 overflow) and `started` is issued again with `detail: {components: 1, turnsLeft: 7}`.
23. **One progress record per victory project (VIC-515, VIC-670, POL-820; ruling F7).** Given A knows Rocketry, P and Q have an Industrial Zone and Factory, and P holds 4,000 tenths of Booster progress with the Booster in no queue: `spaceStatus(state, 0)[0]` is `{project: 'proj.launch_booster', status: 'inProgress', city: P, progress: 4000, cost: 5000, turnsLeft: null}`. `SetQueue Q [booster]` is valid and deletes P's Booster progress; with Q's production toward it 500 tenths, the entry becomes `{status: 'inProgress', city: Q, progress: 0, cost: 5000, turnsLeft: 10}`. Utopia follows the same rule: given A has 20 policies and knows an Industrial-era tech, M and N each have a Theater Square, no cost modifier applies, and M holds 2,000 tenths of Utopia progress with Utopia in no queue, `cultureVictoryProgress(0).utopia` is `{city: M, progress: 2000, cost: 4500, turnsLeft: null}`. `SetQueue N [utopia]` is valid (table 3.7b row 7: no other city queues it) and deletes M's Utopia progress; with N's production toward it 500 tenths, `utopia` becomes `{city: N, progress: 0, cost: 4500, turnsLeft: 9}` (`ceil(4,500 / 500)`); no city of A holds Utopia progress until N's next production step creates its record (`ProjectStarted`). Had `SetQueue M [utopia]` run instead, M's 2,000 would have been kept and counted (CITY-680).
24. **Unmet majors in the progress view (VIC-670).** Given A has met B but not C and no warning key exists, `victoryProgress(state, 0)` has rows for civilizations 0 and 1 (`met: true`, every block filled) and `unmetCount = 1`. When C holds 2 components (key `2:science:components`), the rows are 0, 1 and 2; row 2 has `met: false`, `score: null`, `domination: null`, `culture: null`, `warnings: ['science:components']` and a `science` block whose component cities are null where A has not explored them; `unmetCount = 0`.
25. **Load errors (VIC-930).** Bytes that are not gzip, and a file whose `format` is not `'game4x-save'`, fail `ERR_SAVE_CORRUPT`; a file with `schemaVersion = CURRENT_SCHEMA_VERSION + 1` fails `ERR_SAVE_NEWER`; a file whose state has a unit outside the map fails `ERR_SAVE_INVALID` naming that invariant; nothing changes on any failure. A valid file restores its `gameId` and `playSeconds`, and one saved with `phase = 'ended'` opens the end screens.
26. **Warning cleanup (VIC-370, VIC-600, VIC-640).** Given `warnings = ["1:science:tree", "2:culture:policies"]`, when C loses its last city, C is eliminated and VIC-370 removes `2:culture:policies` although that stage does not re-arm. When B then completes its third component, `warnings = []`; after `ContinueAfterVictory` no round adds a key, and diplomacy.md's `attitude.close_to_victory` toward B is no longer "imminent".
27. **Test flag `noVictory` (VIC-600).** Given scenario 1's position with `meta.setup.flags.noVictory` true, when A's Swordsman captures `c` on turn 140, then `CityTransferred` is emitted and no `VictoryAchieved` or `GameEnded`; `victory.winner` stays null, `phase` stays `'player'` and step 25 starts turn 141. Given scenario 2's position with the flag, the `capitals` warning is still emitted and keyed. When B completes its third component, `victory.spaceComponents[1]` holds all three and nothing is recorded. When the human's last city is captured, the human is eliminated and `GameEnded {winner: null, type: null, humanResult: 'eliminated'}` follows (VIC-700).

## 10. Out of scope

- Score victory, turn limit, Hegemony and "Declare victory" or "Concede" offers (decision 3; `world-systems.md` 3.1, `player-feedback.md` 3.3, removed by G4).
- Diplomatic, religious and tourism victories; K-of-N capital domination (`world-systems.md` 3.1; decision 3 requires every capital).
- A last-civilization-standing ("conquest") victory, proposed by `_check-completeness.md` G1 (decision 3 lists exactly three victories; VIC-455).
- Civ VI's sequential space projects, Spaceport, Apollo Program and travel phase (ruling A13); `world-systems.md`'s capital-only stages and the economy check's 250 / 275 / 300 chain.
- AI combat bonuses, free AI settlers or techs, per-era AI ramps, AI wonder discounts (`research/ai.md` 3.8); Settler and Deity levels; game speeds; calendar years (G4 Still missing 5: turns only).
- Reviving eliminated majors (G2); spectating after elimination, and spectator games from the setup screen (spectator games are for tools and tests, VIC-105); a Restart command (Quick start covers it, VIC-070); ironman mode, cloud saves, achievements, multiplayer.

## 11. Derivation

- **Victories.** Domination per decision 3 and ruling A14 with Civ VI's "whether or not they are still in play" (G1). G1 also proposed an always-on "last civilization standing" (conquest) victory; it is not adopted, because decision 3, which ranks first, lists exactly three victories, and an always-on fourth would let a player who switched domination off still win by eliminating every rival, with no warning stage or victory denial covering it. VIC-440's "only living major" clause keeps one consequence of that cut from deadlocking a game: when every rival was eliminated before founding a city, `R(X)` holds only X's own capital and "every rival's original capital" is met with nothing left to take. Science per ruling A13; component loss on capture, the first-component map reveal (Civ VI's Earth Satellite) and parallel building are G3, which ranks above `world-systems.md`. VIC-515 keeps G3's capture counterplay intact: without it a civilization could park a near-finished copy of a component in a second city (CITY-680 keeps unqueued progress). Ruling F7 extends it to `proj.utopia`, whose capture counterplay (POL-720's deletion at transfer, the AI's victory denial) a parked second Utopia would defeat the same way. Culture per ruling A12 and POL. One `VictoryProjectDef` shape serves both victory projects so that `projects.json` has one schema (ruling D4) and cities evaluates them without per-project code; the field names are the ones culture-policies.md and districts-buildings-wonders.md already use.
- **Warnings.** Ruling A16. The extra `tree` stage exists because three Factory cities can finish all three components in one round, so "second component done" alone could be a same-turn surprise; tree completion leaves about 13 to 24 turns before the win (model medians 16 to 18.5): the three 500-production components are built in parallel in Factory cities, so the slowest of the three cities governs, not the best city's 51 to 65 production the economy check found at tree completion. The figures are the consistency re-run of the economy model with AI-130's three-city preparation: the first component lands 7 to 16 turns after the tree, the third 13 to 24 (median 18.5), and the science win fell at T169.5 to T174 at the former district base of 60; with `DIST_BASE_COST` 75 and the recalibrated tech costs the tree completes at T157 to T160.5 and the science win falls at T175 to T176.5 (technology.md section 11), medians 16 to 18 turns apart, still inside ruling A13's T165 to T185. Section 12 keeps a floor of 8 turns from the `tree` warning to the win. The `started` stage is G3's "global alert at each component's start, with turns left": built in parallel, the three starts usually fall in one turn and give one alert; built one after another, each start alerts again because the key re-arms when no component has progress. G3's per-component finish alerts are covered by the `components` stage, the always-visible "components n / 3" and `SpaceComponentLost`. The tree and policies stages exist to lengthen the lead toward `player-feedback.md` 3.3's 15 turns for a 200-turn game: after the 18th policy the culture civilization still needs the 19th and 20th (1,075 and 1,165 culture at 6 cities, k = 18 and 19, `POLICY_COST_MULT` 11, culture-policies.md table 3.7), about 15 turns at the economy check's 154 culture per turn at T150, so its 18th policy lands near T144 to T147, its 20th at T158.5 to T161.5 and its win at T168.5 to T172 (culture-policies.md section 11): the `policies` stage gives about 24 to 25 turns. Science's earliest clear step is the tree, about 13 to 24 turns ahead (medians 16 to 18.5); the tech count is shown from turn 1 and diplomacy.md's "near" attitude starts at 28 techs, so no earlier, vaguer science stage is added (A16 asks for "one clear step"). Domination advances by discrete captures and has no fixed lead. Re-arming covers capitals that change hands (G1); clearing the keys at a victory stops a decided game's warnings from driving attitudes. Global scope follows Civ V's milestone alerts.
- **Difficulty.** Ruling B5 with `research/ai.md` 3.8: Easy "costs x1.25" is a −20% yield (1 / 1.25 = 0.8), Hard +15%, Very hard +30% (bracketed by Civ V King 85% and Emperor 80% costs). Every yield is covered because ruling B5 ties AI faith to "the AI's other yields", POL-220 names culture and CS-300 influence; ai.md's "growth" is `growth.pct`. Wonder exemption: DIST-820 (Civ V, Vox Populi). Start units, the Emperor promotion and Chieftain's barbarian border turn (0.10T, via G5) are ai.md 3.8; war grace and the barbarian bonus are ruling B5 with T = 200. `hofPct` follows Civ V's difficulty-weighted Hall of Fame. `closeToVictoryPct` is `research/diplomacy.md` 3.3's doubled "close to victory" dislike on the two hard levels, moved here from diplomacy.md's constants by ruling E14. `ratioHumanDivisorPct` follows Unciv's war motivation, which scales the strength ratio against a human by `aiUnitCostModifier^1.5` (`research/ai.md` 1.5), here `(1 + aiYieldPct / 100)^1.5` (1.15^1.5 and 1.30^1.5) on the levels above Prince, so AI yield bonuses do not also make the AI more warlike (AI-940); `aiEnvoyKeep` lets the AI on the two hard levels answer a challenge to a contested suzerainty at once (AI-870). Both moved here from ai.md under the pattern of ruling E14. Table 3.4 is the single source so that tuning one copy can never leave another behind.
- **Starting units.** Civ VI's Settler and Warrior plus a Scout (`player-feedback.md` 3.3 "First ten turns": "a warrior and a scout"; exploration tops its fun budget). Starting Warriors stay generic for every civilization (civilizations.md CIV-220), so the Aztecs do not start with a free 50-production Eagle Warrior; REG-110 bars training the replaced unit, not being granted it.
- **Spectator games.** TEST-420 and ARCH-970 play every seat with the AI; making CivId 0 an ordinary AI seat in the AI phase lets them use the same engine path as real games with no special host. The hidden `noVictory` flag (ruling E18) lets the bench and performance games (TEST-810, TEST-820) run 200 rounds without ending at a victory while every other rule, warnings included, runs as in play.
- **Score.** Civ VI R&F weights for cities (5), wonders (15), districts (2), great people (5), religion (10) and era score (1); population 2, `world-systems.md` 3.2 and G4, between Civ VI's 1 and Civ V's 3 to 4, "so tall play counts"; techs 3 so the tree is worth 120 (G4); policies 2 (G4, for Civ VI's civics); 20 per foreign capital and 15 per component (`world-systems.md` 3.2) credit unfinished conquest and science. Civ VI's 1 point per building is left out because districts already count development and a T200 empire's 60 to 90 buildings would mostly repeat its districts. The economy check's balanced civilization at T200 (7 cities, population 87, 40 techs, 18 policies, 4 wonders, 31 districts, 11 great people, about 90 era score) scores about 632: population the largest part at 28%, techs 19%.
- **Hall of Fame.** G4 (top 50, filters, retired marked); the win bonus follows Civ IV's early-victory bonus: a T170 win adds 360, so a win outranks a defeat with the same score.
- **Turn, history, saves.** ARCH-500 to ARCH-720, with the partial-round continuation made explicit (`runRoundSteps`); summaries from G8 and `player-feedback.md` 3.3; G4's delta history (ARCH-920) plus markers, because the log keeps only 20 turns; export because Safari evicts storage (`tech-arch.md` 1.4). The game ID is host data so that goldens and determinism runs with the same seed and setup hash equal (ARCH-640). Autosave choices and kept count follow ui-ux.md table 3.14 (G10: "autosave every turn, keep 10").

## 12. Tuning notes

- **Watch** (nightly simulation at Prince, testing-balance.md): victory type shares and median turn per type (ruling A17: T160 to T185 per focused type, all wins T150 to T200); the science-focused AI's median win T165 to T185 (ruling A13); warning leads: from the `tree` warning to a science win at least 8 turns, from `policies` to a culture win at least 15 (`player-feedback.md` 3.3), from `utopia` to a culture win at least 6, and a median lead of the first warning before a culture win of at least 15 turns; share of wins preceded by a warning (100% except two-major domination); games without a winner at T250 (under 5%).
- **Move first:** `SPACE_COMPONENT_COST` for the science win turn (50 production is about one turn in a 60-production city); `UTOPIA_COST` (POL) for culture; domination through original-capital defence (units-combat.md), not here. If the `tree`-to-science-win lead falls below 8, raise `SPACE_COMPONENT_COST` within its range before adding a stage.
- **Difficulty:** run 20 games on Emperor; if a focused AI wins before T145, lower Emperor `aiYieldPct` to 25 before touching King; if Chieftain AIs hold fewer than 3 cities at T60, raise Chieftain to −10.
- **Score** weights are display only; adjust one that exceeds 35% of a typical T200 score, and keep the median Prince `hofScore` in band 3 or 4.
