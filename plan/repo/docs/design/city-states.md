# City-states (CS)

City-state types and roster, how many play and how they are drawn, meeting, influence and envoys, envoy bonuses, suzerainty and the unique suzerain bonuses, quests, levying a city-state's military, city-state behaviour (territory, defence, joining the suzerain's wars), conquest and liberation, and city-states in diplomacy. Content IDs come from `content-registry.md` (REG 3.16); code names (system `citystates`, `CityStatesSlice`, commands, events, round step 15) from `architecture.md` (ARCH). Major-civilization diplomacy (attitude, grievances, deals, treaties, war and peace procedures) is `diplomacy.md`'s; this document states only what is specific to city-states.

## 1. Purpose and player experience

City-states are neutral one-city civilizations that every major competes to influence. They reward early scouting (the first civilization to meet one gets an envoy), add a peaceful contest beside the race for land and wonders, and give each civilization flat bonuses it can steer toward its victory plan. They run themselves: the player spends envoys a few times per era and otherwise reads results.

| Player feedback (research) | Answer |
|---|---|
| Civ V gold-buying of city-states was "pay-to-win" (trade report section 2) | Envoys are earned, never bought: no gold gifts, tribute or influence decay (CS-350) |
| Civ VI city-states feel like "an afterthought", "a contest of counts"; Civ V's frequent quests felt alive | Quests on meeting, on each new era and 15 turns after the last one ended, flavoured by type (CS-600 to CS-640); first-meet envoys (CS-210) |
| The AI banks envoys and flips a city-state right after the player levies: "very annoying" | The incumbent keeps suzerainty on a tie (CS-500); levied units stay for the full term whatever happens to suzerainty (CS-730); rivals' banked envoys and a "rival is 1 envoy behind" warning are shown (section 7) |
| Opaque numbers (player-feedback.md; ruling D3) | Every bonus is a labelled `Breakdown` part; the influence bar shows rate and turns to the next envoy; the suzerain margin is always shown |
| Liked suzerain bonuses are "broadly useful and simple"; Industrial and Militaristic type bonuses are rated poor | The roster keeps top-rated bonuses (Auckland, Zanzibar, Brussels, Valletta's faith purchases as Jerusalem, Kabul); Geneva cut to +10%; Industrial production is unconditional (CS-410) |
| Micromanagement; "5 separate notifications that 5 city-states joined a war" (`_check-completeness.md` G8) | Envoys bank with no deadline and no end-turn blocker; quests track themselves; city-states join wars automatically; notifications are grouped |
| Early capture of a defenceless city-state is the known exploit (trade report 3.3) | Ancient Walls, a Warrior and an Archer at start, free upgrades, no razing (CS-080, CS-140, CS-910) |
| Slog (ruling B12) | Fixed build list, unit cap and 3-tile leash; ARCH budgets 15 ms p95 per city-state turn |

## 2. Rules

### 2.1 Definitions, roster and selection

- **CS-010** A **city-state** is a civilization with `kind = 'cityState'` (ARCH 3.6) made from one row of table 3.2; it is **living** while `Civ.alive`. War and peace between a city-state and a major read `state.diplomacy.pairs`. City-states are never at war with each other and always at war with `faction.barbarian` and `faction.free_city` (UNIT-460).
- **CS-020** **Tech test.** A city-state **knows** tech T when the tech system's `isHalfKnown(state, T)` is true (technology.md TECH-900: with `L` living majors, at least `ceil(L / 2)` of them know T; UNIT-640, ruling B6). Every rule of any document asking whether a city-state knows a tech (unit, building, district and improvement availability; resource visibility; `abl.urban_defenses` in UNIT-650) uses this test, recomputed when read. City-states never research.
- **CS-030** City-states have no civ era (ERA-050); wherever a rule needs their era or `eraIndex` (DIST-020 costs, TILE-330 roads, CS-130 cap) it is the world era.
- **CS-040** The roster is table 3.2's 8 city-states of table 3.1's six types. `city-states.json` holds one `CityStateDef` per table 3.2 row (ARCH 3.7 `Ruleset.cityStates`, keyed by the `cs.*` ID, which ARCH types as `CityStateTypeId`), whose `type` field names one of the six types (`CityStateKind`); one `CityStateKindDef` per table 3.1 row (`Ruleset.cityStateKinds`, keyed by `CityStateKind`, in table 3.1 order); and one `QuestDef` per table 3.4 row (`Ruleset.quests`). Their fields are table 3.7's.
- **CS-050** **Count:** `k = setup.cityStateCount`; default 3, 5, 6 for 2, 3, 4 majors (ruling B7); the setup allows 0 to the size's maximum (MAP-110; Small 5, Medium 7, Large 8).
- **CS-060** **Selection** in `createGame` after map generation, with generator `rngFor(seed, 'setup', 'citystates')` (`rng.int(a, b)` inclusive): (1) `types` = table 3.1's order; for `i` = 5 down to 1, `j = rng.int(0, i)`, swap `types[i]`, `types[j]`; (2) for each type in that order, pick its table 3.2 rows (table order) at index `rng.int(0, count - 1)`, drawing even when count is 1; (3) `rest` = unpicked rows in table order, shuffled the same way (`i` = length - 1 down to 1); (4) the selection is the first `k` entries of the list `picks` followed by `rest`. No type repeats until all six are used. `citystates` exports the selection as `selectCityStates(setup, rules, siteCount): CityStateTypeId[]` (ARCH Table 3.1b), which returns the selection's first `min(k, siteCount)` entries in order (CS-070's drop) and is called by `createGame` in its step 5 (ARCH-490) with `siteCount` = the number of `cityStateSites` entries (MAP-130).
- **CS-070** **Creation.** The `j`-th selected (0-based) gets `CivId` = number of majors + `j` (ARCH-230) and is founded on `cityStateSites[j]` (MAP-130). Selections without a site (map.md fallback) are dropped from the end. Its `Civ` fields: `kind = 'cityState'`; `cityStateType` = its `cs.*` ID; `colour` = its type's `colourIndex` (table 3.1: 8 plus the position of its type in table 3.1, CIV-030); `isHuman` false; `alive` true; `eliminatedTurn` null; `civType` and `leader` null; `difficulty` = `setup.difficulty` (VIC-100); `gold` and `faith` 0; `capital` set by CS-080; `originalCapital` null; `explored` `''` and `seen` empty (ARCH 3.6: memory is kept for majors only); every counter 0.
- **CS-080** **Founding** (`citystates` `init`, ARCH-430, ARCH-490), for each city-state record in ascending `CivId`, in this order. `createGame` runs the reactions and the settle pass of the events emitted in its steps 6 and 7 but delivers none of them (ARCH-490, ruling E15). The exports this founding calls emit no `CityFounded`, `TileClaimed` or `BuildingCompleted`, so no other system's founding or completion reaction runs for a city-state city; each per-city record that other systems give a founded city in their reactions to `CityFounded` or `BuildingCompleted`, and that a city-state city needs, is therefore created here; every record outside the `citystates` slice is created through an exported function of its owning system, each earlier than `citystates` (order 180) in ARCH Table 3.1b (ARCH-100, ARCH-450 (a)):
  1. **City, City Center and territory:** cities' exported `createCityStateCity(state, ctx, civ, tile, extraTiles): CityId` (CITY-035), with `tile` = `cityStateSites[j]` (CS-070) and `extraTiles` = every unowned tile at distance 2 holding a luxury resource (the MAP-750 luxury), in `TileIndex` order. It applies CITY-030 steps 2 to 8 only (no Settler; no `CityFounded` or `TileClaimed`): step 2 creates the `City` with cities.md table 3.1's values (population 1, `hp` = `CITY_MAX_HP` (200, UNIT-630), `wallHp` 0); step 3 creates the complete `dist.city_center` through the districts system, as at every founding (DIST-010); step 5 also claims `extraTiles`, so step 8's citizen manager sees them; step 6 applies CITY-110's city-state clause (`capital` = the city, no Palace, `originalCapital` null); step 7 gives the row's name key (CITY-910).
  2. **Walls:** districts' exported `appendBuilding(state, ctx, city, bld.ancient_walls)` (DIST-497) appends `{id: bld.ancient_walls, builtAs: bld.ancient_walls, pillaged: false, turn: 1}` to the City Center's `buildings` (DIST-490's record), emitting no `BuildingCompleted`.
  3. **Hit points and wall HP:** combat's exported `initCityDefense(state, ctx, city, 75)` (units-combat.md UNIT-735; ARCH Table 3.1b, combat row, which lists it beside `setCityHp(state, ctx, city, hp)` of ruling E21; `setCityHp` changes only `hp` and leaves `wallHp` as it is, as WORLD-330's sack needs, so it cannot give the starting wall HP) sets `hp` = `CITY_MAX_HP` (UNIT-630) and `wallHp` = 75, the tier-1 maximum of UNIT-650 (the HP UNIT-730 would add for a completed walls building).
  4. **Religion:** religion's exported `createCityReligion(state, ctx, city)` (REL-515) creates the city's `CityReligion` record with REL-510's values (`pressure` `{none: NEW_CITY_PRESSURE_PER_POP x 1}`, `followers` `{none: 1}`, `majority`, `inquisitionReadyTurn` and `immuneUntil` null), which REL-500 requires for every city.
  5. **Units:** one `unit.warrior`, then one `unit.archer`, through the engine helper `createUnit` (ARCH-450, cause `start`) on tiles chosen by UNIT-080.
  6. **Improvements:** CS-120's improvements, over its territory in `TileIndex` order, through tiles' exported `placeImprovement(state, ctx, tile, civ, improvement, false)` (TILE-565; no `ImprovementBuilt`).
  7. **Record:** its CS-960 record, with `city` = the new city.

  The `init` returns nothing and emits no event of its own. The `UnitCreated` events that `createUnit` emits in item 5, and the events CITY-030 step 4 emits inside `createCityStateCity` (CITY-035), get their reactions and the settle pass like every event of `createGame`'s steps 6 and 7, so the Warrior and the Archer receive their `maxMoves` (UNIT-030) and full `moves` (UNIT-090); none of them is delivered to the client, notifications or the log (ARCH-490, ruling E15). No loyalty record is created (CS-100).

### 2.2 City-state cities, territory and units

- **CS-100** A city-state's city is a cities.md city except: always Content; no gold, purchase, maintenance or upkeep (CITY-790); no loyalty record or pressure (LOY-010, LOY-100); faith discarded (REL-010); culture used only for border growth (POL-040); citizen manager focus `balanced` (CITY-240); territory grows only by culture and growth claims (CITY-170, CITY-180), never purchase. Its tiles are open to every unit (UNIT-190).
- **CS-110** **Buildable items** (others refused, `ERR_CITY_NOT_BUILDABLE`): (a) military units by CS-130; (b) `bld.ancient_walls`, `bld.medieval_walls`, `bld.renaissance_walls` (units-combat.md); (c) one district of its type's district (table 3.1) and that district's non-unique buildings (DIST rules). The `chooseProduction` blocker applies; choices are ai.md's.
- **CS-120** **Self-improving tiles** (no Builders). In step 15, each territory tile with a resource and no improvement, district or wonder gets the resource's improvement (tiles-improvements.md table 3.4) when the city-state knows its unlock tech and, for a strategic resource, its reveal tech, through tiles' exported `placeImprovement(state, ctx, tile, S, improvement, true)` (TILE-565: a resource improvement keeps the tile's features; `ImprovementBuilt` and `TileChanged` are emitted). In the same step each pillaged improvement in its territory with no unit at war with it within distance 1 is repaired through tiles' exported `repairImprovementAt(state, ctx, tile)` (TILE-945; `ImprovementRepaired`, `TileChanged`). CS-080 applies the improvement part at creation with `emit` false.
- **CS-130** **Units and cap.** A city-state trains only classes melee, anti-cavalry and ranged, each only the latest type of its units-combat.md table 3.4 line whose tech it knows; no resources, no upkeep (UNIT-960). Cap `CS_UNIT_CAP[world eraIndex]` (table 3.3): while it owns at least that many military units, a queued military unit cannot complete (blocked, CITY-670). Units lent by a levy do not count while lent; units above the cap are never removed.
- **CS-140** **Free upgrades.** In step 15 each military unit it owns with a UNIT-880 target under CS-020 (resources ignored) upgrades at no cost through the units system's `applyUpgrade(state, ctx, unit, target, 0)` (UNIT-910, ARCH Table 3.1b).
- **CS-150** **Restrictions** on units a city-state owns: a move may not end farther from its territory (hex distance to the nearest tile the city-state owns) than `max(CS_LEASH, the unit's distance from its territory at the start of the move)` (`ERR_CS_UNIT_LEASH`); they never embark, enter an `imp.barbarian_camp` tile, pillage or capture a city (UNIT-740 does not apply) (`ERR_CS_UNIT_FORBIDDEN`), and gain no XP (UNIT-810 to UNIT-830 skip them).
- **CS-160** A city-state never founds cities, sends traders, missionaries or envoys, proposes, declares war or makes peace on its own; its wars follow CS-800. It issues only unit commands, `SetQueue`, `CityStrike`, `SetAIMemory` and `EndTurn`.

### 2.3 Meeting

- **CS-200** A living major **meets** a living city-state the first time a tile of its territory or a tile holding one of its units is in the major's visible set (MAP-940): checked in the reaction to each `TilesRevealed` of a major (several city-states met through one event in ascending city-state `CivId`) and, for unmet pairs, at the start of step 15. `CityStateMet {cityState, civ, first}` is emitted; diplomacy.md sets the pair's `met`; the Writing eureka listens (technology.md table 3.4).
- **CS-210** **First meet.** If `firstMet` is null it becomes the meeting major, `first` is true and that major gets `CS_FIRST_MEET_ENVOYS` envoy placed (CS-330). Within one step-15 scan, lower `CivId` meets first.
- **CS-220** On meeting, the major's quest slot is filled by CS-620 (CS-610).

### 2.4 Influence and envoys

- **CS-300** **Influence.** In step 15 each living major adds to `influence[civ].points` (tenths) `sum + floor(sum x p / 100)`, with `sum = (CS_INFLUENCE_BY_ERA[civ eraIndex] + f) x 10`, `f` the sum of the `amount` parameters of its `influence.flat` effects (whole points) and `p` the sum of its `influence.pct` effects (Consulates, culture-policies.md; difficulty, victory-flow.md). `Breakdown`: `BD_INFLUENCE_BASE`, one part per effect, the percentage part. When the game has no city-state records (count 0, or every selection dropped by CS-070), nothing accrues.
- **CS-310** Then, while `points >= CS_ENVOY_COST x 10`: subtract it and add 1 to `unspent`. If any were earned, one `EnvoysEarned {civ, count, source: 'influence'}` is emitted.
- **CS-320** **Era envoys:** on `CivEraEntered` with era index at least 1, `CS_ERA_ENVOYS` unspent (`EnvoysEarned`, `era`). Nothing happens when the game has no city-state records (CS-300).
- **CS-330** **Placed envoys.** First meet, quest rewards and liberation place `n` envoys directly: `envoys[civ] += n`, then `EnvoysEarned {source}`, `EnvoysSent {civ, cityState, count: n}`, then CS-510. A one-shot `grant {what: 'envoys', count: n}` (great-people.md) adds `n` unspent (`EnvoysEarned`, `greatPerson`); it does nothing when the game has no city-state records (CS-300).
- **CS-340** **`SendEnvoy {cityState, count}`** is valid when `civ` is a major (`ERR_CS_NOT_MAJOR`), `cityState` a living city-state (`ERR_CS_NOT_CITY_STATE`) it has met (`ERR_CS_NOT_MET`), they are not at war (`ERR_CS_AT_WAR`) and `1 <= count <= unspent` (`ERR_CS_NOT_ENOUGH_ENVOYS`). Effect: `unspent -= count`, `envoys[civ] += count`, `EnvoysSent`, CS-510.
- **CS-350** Envoys cannot be withdrawn, moved, traded or bought; nothing converts gold, faith or other resources into influence or envoys beyond CS-300 and CS-330. Unspent envoys never expire and never block the end of turn.
- **CS-360** **Removal** (to 0, no refund, then CS-510): a major's envoys at a city-state when it declares war on it (CS-810); every major's when it is conquered (CS-900, after the copy to `envoysAtConquest`). An eliminated major loses envoys, unspent envoys, influence, quest slots and its `envoysAtConquest` entries (`_check-completeness.md` G1).

### 2.5 Envoy bonuses

- **CS-400** Major M gets the envoy bonuses of city-state S while S is living, M has met S and they are not at war: with `e = envoys[M]`, each tier `i` with `e >= CS_TIER_ENVOYS[i]` (1, 3, 6).
- **CS-410** Tier 1 gives the type's amount (table 3.1) to M's capital; tiers 2 and 3 each give it to every city of M with a completed, unpillaged district of the type's district (uniques count as the type they replace, REG-110). Amount: the constant named by the type's `tierAmount` (`CS_TIER_YIELD`, or `CS_TIER_GOLD` for Trade) of its `tierYield`. A type with `unitsOnly` (Militaristic) gives its production only while the city's `queue[0]` is of class `unitLand` or `unitNaval` (cities.md table 3.16); Industrial production is unconditional. Bonuses of several city-states stack.
- **CS-420** The `citystates` effect provider (ARCH-460) supplies each tier as a `yield.flat` effect, scope `thisCity`, source kind `cityState` (`id` the `cs.*` ID, `civ` the city-state), so it is a CITY-540 flat addition labelled "{city-state} ({n} envoys)"; tiers of a `unitsOnly` type carry the condition `city.producing {classes: [unitLand, unitNaval]}`.

### 2.6 Suzerainty

- **CS-500** **Computation** for living S: `max` = highest `envoys` among living majors. Below `CS_SUZERAIN_MIN_ENVOYS`: no suzerain. Otherwise the current suzerain stays if it has `max` (the incumbent keeps ties); else a single major with `max` becomes suzerain; else none.
- **CS-510** It runs after every change to an `envoys` entry or a major's `alive`, and per living city-state in step 15. A different result sets `suzerain` and emits `SuzerainChanged {cityState, from, to}`.
- **CS-520** The suzerain Z of S also gets: (a) S's unique bonus: the effect provider returns S's table 3.2 effects (source kind `cityState`) for Z's targets, which are Z itself, Z's cities and units, and tiles Z owns (`{kind: 'tile', tile, civ: Z}` with `Tile.owner = Z`); (b) S's resources (CS-530); (c) a `territory` vision grant from S (MAP-940); (d) S in its wars (CS-800); (e) the levy (CS-700).
- **CS-530** **Resources:** Z gets one copy of each luxury type, and one source per tile of each strategic resource, for which S has a tile that is a source under TILE-430 with C = S, where R is visible to S when S knows R's reveal tech by CS-020; a strategic copy counts only if Z has revealed the resource (TECH-510). They reach Z as `resource.copy` effects (TILE-450, CITY-450, UNIT-920).
- **CS-540** On `SuzerainChanged`, CS-520's effects follow the new suzerain from the next read; diplomacy.md reconciles wars (CS-820); quests, envoys and an active levy are unchanged; eras-ages.md awards `moment.first_suzerain`.

### 2.7 Quests

- **CS-600** Each pair of a living city-state S and a living major M that has met it has one slot `quests[M]` holding at most one `Quest {kind, target, issued}`; several majors may hold the same kind.
- **CS-610** **Issue times:** an empty slot is filled by CS-620 (a) on meeting, (b) on M's `CivEraEntered`, for each living city-state M has met, in ascending city-state `CivId`, (c) in step 15 once `turn >= questEmptied[M] + CS_QUEST_REFILL_TURNS`. If it cannot be filled (M and S at war, or no eligible kind), `questEmptied[M]` = current turn.
- **CS-620** **Choice:** eligible kinds are table 3.4 rows whose condition holds, weighted `CS_QUEST_WEIGHT_PREFERRED` for S's type's preferred kind (table 3.1), else `CS_QUEST_WEIGHT_OTHER`; with total weight `W`, `r = rng.int(0, W - 1)` from the stored `cityStates` stream selects by cumulative weight in table 3.4 order; then, when the chosen row needs one, a uniform target choice among `n` sorted candidates uses `rng.int(0, n - 1)` from the same stream (the kind draw always precedes the target draw). `QuestIssued {cityState, civ, quest}` is emitted.
- **CS-630** **Completion:** the row's completion event for M and the target, emitted after the quest was issued, while M and S are at peace: `QuestCompleted`, the slot empties, `questEmptied[M]` = current turn, and `CS_QUEST_ENVOYS` envoy is placed for M at S (CS-330, `quest`).
- **CS-640** **Ending** (`QuestEnded {cause}`, slot empties, `questEmptied[M]` = turn): `war` when M and S become at war; `impossible` by the row's rule or when S is conquered; `otherCompleted` by the row's rule; `expired` in step 15 when `turn >= issued + CS_QUEST_MAX_TURNS`. An eliminated major's slots are deleted silently.

### 2.8 Levying the military

- **CS-700** **`LevyMilitary {cityState}`** (in turn) is valid when `civ` is the living city-state's suzerain (`ERR_CS_LEVY_NOT_SUZERAIN`), no levy of it is active and `turn >= levyReadyTurn` (`ERR_CS_LEVY_UNAVAILABLE`), it owns a military unit (`ERR_CS_LEVY_NO_UNITS`) and `civ` holds the price: `Civ.gold` (tenths) at least the `levyPrice` total (CS-710) (`ERR_CS_LEVY_GOLD`).
- **CS-710** **Price.** In whole gold, `g = max(CS_LEVY_MIN_GOLD, b)` with `b = floor(sum x CS_LEVY_GOLD_PCT / 100)` and `sum` = the production costs (units-combat.md table 3.1, before `cost.pct`) of its military units. The selector `levyPrice(state, ctx, cityState)` returns a `T10` `Breakdown` (whole gold x 10, as cities.md CITY-570's prices; ui-ux.md UI-030 renders it with kind `cost`) whose total is `g x 10`, with these parts in order: (1) one `add` part `BD_LEVY_UNIT {unit, unitType}` per military unit it owns, by ascending unit ID, with value the unit's cost x 10; (2) only when `CS_LEVY_GOLD_PCT` is not 100, a `pct` part `BD_LEVY_PCT` with `pct` = `CS_LEVY_GOLD_PCT - 100` and value `(b - sum) x 10`; (3) only when `CS_LEVY_MIN_GOLD > b`, a `clamp` part `BD_LEVY_MIN` with value `(CS_LEVY_MIN_GOLD - b) x 10`. CS-700's gold test, CS-720's payment and `LevyStarted.gold` (T10, ARCH Table 3.10) all use this total.
- **CS-720** **Effects**, in order: the price is paid (engine `addGold(state, ctx, civ, -total, 'levy')` with the `levyPrice` total, ARCH-450); each of its military units, by ascending unit ID, changes owner to `civ` (engine `transferUnit`) keeping HP, moves, XP and promotions, order cleared, and `UnitCreated {cause: 'levy', owner: civ}` is emitted for it (as UNIT-910 does for upgrades); then a unit on the City Center is expelled to the nearest tile by hex distance where it may stand (UNIT-180; ties lowest `TileIndex`, as UNIT-200) (`UnitMoved`, `expelled`); `levy = {by, until: turn + CS_LEVY_TURNS, units}`; `LevyStarted {cityState, civ, units, gold, until}` with `gold` the `levyPrice` total in tenths.
- **CS-730** Levied units follow every rule for the levier's units except: no upkeep (UNIT-100), no resource slot (UNIT-940), `UpgradeUnit` and `DisbandUnit` refused (`ERR_CS_LEVIED_UNIT`). While lent they count as the levier's units for TECH-430 eureka predicates, for military power (victory-flow.md table 3.12) and for every other count of owned units (intended: a levy is a military purchase). Losing suzerainty does not end a levy.
- **CS-740** **End:** (a) step 15 when `turn >= until` (`expired`), whether or not the city-state is living (CS-950); (b) at once when levier and city-state become at war (`war`); (c) the levier's elimination (`eliminated`; the units go with it). On (a) and (b), each surviving levied unit, by ascending unit ID: if the city-state is not living, it is removed while still the levier's (`UnitRemoved`, `expired`); otherwise it changes owner to the city-state through `transferUnit`, keeping HP, XP and promotions, with moves 0, order cleared and `embarked` false, and `UnitCreated {cause: 'levy', owner: city-state}` is emitted; then, if it stands outside the city-state's territory or on a water tile, it moves to the nearest land tile of that territory where it may stand or, failing that, the nearest land tile within distance 3 of its City Center where it may stand (nearest by hex distance from the unit, ties lowest `TileIndex`, as UNIT-200) (`UnitMoved`, `expelled`, after its `UnitCreated`); with no such tile it is removed (`UnitRemoved`, `expired`). Then `levy` = null, `levyReadyTurn = turn + CS_LEVY_COOLDOWN`, `LevyEnded {cityState, civ, units, cause}`.

### 2.9 War, peace and diplomacy

- **CS-800** **War state.** Living S with suzerain Z is at war with exactly the majors in `directWars` and every living major M other than Z at war with Z; at peace with all others. diplomacy.md enforces this through `selectors.citystates.warTargets(state, S)` whenever a war or peace involving Z starts or ends, on `SuzerainChanged`, and on CS-810 and CS-830, listing S as a joined party in its war and peace events.
- **CS-810** **War on a city-state** (`DeclareWar {target: S}`, diplomacy.md) is refused for S's suzerain (`ERR_CS_WAR_SUZERAIN`). On success the declarer joins `directWars`, its envoys at S become 0 and its quest there ends (`war`); grievances and the suzerain's justified casus belli are diplomacy.md's.
- **CS-820** When S's suzerain changes, S leaves wars it had only through the old one and joins the new one's (CS-800); `directWars` is unchanged.
- **CS-830** **Peace.** A `Propose {to: S, terms: {kind: 'peace', give: [], take: []}}` from M that passes DIP-410's validation (which already refuses it with `ERR_DIP_MIN_WAR` before the minimum war length) is accepted (ARCH-410) when both hold, and otherwise rejected with the reason of the first failing condition: (1) M is in `directWars` and not at war with S's suzerain (else `CS_PEACE_SUZERAIN_WAR`); (2) the pair's last combat (CS-850) is null or `turn - lastCombatTurn >= CS_PEACE_QUIET_TURNS` (else `CS_PEACE_RECENT_COMBAT`). On acceptance M leaves `directWars` and diplomacy.md makes peace (treaty included). Wars S has only through Z end only with Z's.
- **CS-840** Every other proposal to a city-state is refused at validation (`ERR_CS_PROPOSAL_KIND`). City-states have no attitude, deals or treaties other than peace treaties.
- **CS-850** **Last combat** between S and M is the S–M pair's `war.lastCombatTurn` (DIP-300; set by DIP-340 on each `CombatResolved` between S, a unit or its city, and M). This system keeps no record of its own.

### 2.10 Conquest, liberation and elimination

- **CS-900** **Conquest.** On `CityTransferred` with `from` = S and `how = 'captured'`: `envoysAtConquest` = a copy of `envoys`; then `city` and `suzerain` become null (`SuzerainChanged` if it was set); every envoy count becomes 0; every quest ends (`impossible`); `directWars` is cleared; S's remaining units are removed (`UnitRemoved`, `eliminated`); an active levy runs on and ends by CS-740 (a) in step 15 (CS-950). victory-flow.md marks S not alive (ARCH section 5); it takes no turns and never counts for domination (ruling A14). Later captures of the city between other owners do not touch S's record.
- **CS-910** A city founded by a city-state cannot be razed (CITY-830, ruling B2); taken from the city-state it is kept automatically, taken from a third party it may be liberated (cities.md table 3.15). Its district becomes an ordinary district of the owner.
- **CS-920** **Liberation.** On `CityTransferred` to the founding city-state with `how = 'liberated'` (CITY-880): victory-flow.md sets it alive; `city` is set; `envoysAtConquest` becomes empty; the liberator gets `CS_LIBERATION_ENVOYS[civ eraIndex]` envoys placed (CS-330, `liberation`) and becomes suzerain; diplomacy.md sets all its pairs to peace, then applies CS-800; one unit of its CS-130 melee type is placed (UNIT-080, cause `spawned`); every met major at peace with it gets a quest by CS-620 in ascending `CivId`.

### 2.11 Round step and state

- **CS-950** Step 15 (`cityStates`) order: (1) meeting scan, majors then city-states in ascending `CivId` (CS-200); (2) influence and envoys per living major (CS-300, CS-310); (3) for every city-state record in ascending `CivId`: levy expiry (CS-740 (a)), whether the city-state is living or not; then, only if it is living: quest expiry, quest refill per major in ascending `CivId`, free upgrades by unit ID, improvements and repairs by `TileIndex`, suzerain recomputation.
- **CS-960** **State** (`CityStatesSlice`, with table 3.6's additions): per city-state `type`, `city`, `envoys`, `suzerain`, `quests`, `firstMet`, `questEmptied: Record<CivId, Turn>`, `directWars: CivId[]` (sorted), `envoysAtConquest: Record<CivId, number>` (CS-900, CS-920), `levy: {by, until, units} | null`, `levyReadyTurn` (initially 0; the records empty, the others null); per major `influence[civ] = {points: 0, unspent: 0}`. Stats counter (ARCH-330): `citystates.quests_completed` (+1 per `QuestCompleted`). Antananarivo reads great-people.md's `greatPeople.recruited[civ]` (GP-330); this system keeps no copy.

## 3. Data tables

### 3.1 City-state types (`cityStateKinds`)

One `CityStateKindDef` per row, in this order (CS-060 and CIV-030 read it). Colour keys are art-audio.md's; `colourIndex` is the palette index of CIV-030 and civilizations.md table 3.8; `glyph` is the art key of art-audio.md 3.6.10.

| Type (`CityStateKind`) | `district` (bonus and build) | `tierYield`, `tierAmount` (CS-410) | `unitsOnly` | `preferredQuest` | `gpClass` (`quest.great_person`) | Colour key, `colourIndex` | `glyph` |
|---|---|---|---|---|---|---|---|
| `scientific` | `dist.campus` | science, `CS_TIER_YIELD` (+2) | false | `quest.eureka` | `gp.great_scientist` | blue, 8 | `cstype/scientific` (flask) |
| `cultural` | `dist.theater_square` | culture, `CS_TIER_YIELD` (+2) | false | `quest.great_person` | `gp.great_artist` | purple, 9 | `cstype/cultural` (lyre) |
| `religious` | `dist.holy_site` | faith, `CS_TIER_YIELD` (+2) | false | `quest.convert` | null | white, 10 | `cstype/religious` (temple) |
| `trade` | `dist.commercial_hub` | gold, `CS_TIER_GOLD` (+4) | false | `quest.trade_route` | `gp.great_merchant` | yellow, 11 | `cstype/trade` (coins) |
| `militaristic` | `dist.encampment` | production, `CS_TIER_YIELD` (+2, toward military units) | true | `quest.clear_camp` | `gp.great_general` | red, 12 | `cstype/militaristic` (crossed swords) |
| `industrial` | `dist.industrial_zone` | production, `CS_TIER_YIELD` (+2) | false | `quest.district` | `gp.great_engineer` | orange, 13 | `cstype/industrial` (gear) |

Example: 6 envoys at Geneva and a Campus in 4 cities including the capital give +2 (tier 1) + 4 x 2 (tier 2) + 4 x 2 (tier 3) = +18 science.

### 3.2 Roster (`cityStates`)

Display names are registry 3.16's (name keys by REG-050, for example `CS_GENEVA_NAME`). Every row starts with CS-080's walls and units.

| ID | Type | Suzerain bonus |
|---|---|---|
| `cs.geneva` | scientific | +10% science in all cities while at war with no major |
| `cs.antananarivo` | cultural | +3% culture in all cities per great person ever recruited, max +30% |
| `cs.jerusalem` | religious | City Center buildings (walls included) and Encampment buildings may be bought with faith |
| `cs.zanzibar` | trade | Cinnamon and Cloves, two extra luxury types |
| `cs.mogadishu` | trade | Traders cannot be plundered; +2 gold per international route |
| `cs.kabul` | militaristic | Double XP from combats your units start |
| `cs.brussels` | industrial | +15% production toward wonders |
| `cs.auckland` | industrial | +1 production on Coast tiles, +1 more in the Industrial era |

Each row's `effects` (table 3.7), one `Effect {kind, scope, params, when}` per line (ARCH 3.8); `when` `[]` is shown as "none". Parameter names follow the kind's owning schema (cited).

| ID | `kind` `{params}` | `scope` | `when` | Kind owner |
|---|---|---|---|---|
| `cs.geneva` | `yield.pct {yield: 'science', pct: GENEVA_SCIENCE_PCT}` | `allCities` | `civ.noMajorWar {}` | districts-buildings-wonders.md 3.10, cities.md CITY-540 |
| `cs.antananarivo` | `yield.pctPerCount {yield: 'culture', each: ANTANANARIVO_PCT_PER_GP, max: ANTANANARIVO_MAX_PCT, count: 'greatPeopleRecruited'}` | `allCities` | none | table 3.5 |
| `cs.jerusalem` | `purchase.allow {districts: [dist.city_center, dist.encampment], currency: 'faith'}` (price CITY-710) | `allCities` | none | cities.md CITY-710 |
| `cs.zanzibar` | `resource.copy {resource: res.cinnamon, count: 1}` | `civ` | none | table 3.5 |
| `cs.zanzibar` | `resource.copy {resource: res.cloves, count: 1}` | `civ` | none | table 3.5 |
| `cs.mogadishu` | `tradeRoute.plunderImmune {where: 'everywhere'}` | `civ` | none | trade.md table 3.6, TRADE-730 |
| `cs.mogadishu` | `tradeRoute.yield {routeKind: 'international', partner: 'any', yield: 'gold', amount: MOGADISHU_ROUTE_GOLD, per: 'route'}` | `civ` | none | trade.md table 3.6, TRADE-560 |
| `cs.kabul` | `xp.pct {pct: KABUL_XP_PCT}` | `units` | `combat.role {is: 'attack'}` | units-combat.md 3.14 |
| `cs.brussels` | `production.pct {class: 'wonder', pct: BRUSSELS_WONDER_PCT}` | `allCities` | none | cities.md CITY-610, table 3.16 |
| `cs.auckland` | `yield.flat {yield: 'production', amount: AUCKLAND_COAST_PRODUCTION}`, reaching tile targets `{kind: 'tile', civ}` of tiles the suzerain owns (CS-520 (a), TILE-200) | `civ` | `tile.terrain {terrain: ter.coast}` | culture-policies.md 3.6, TILE-200 |
| `cs.auckland` | the same `yield.flat` (Industrial-era copy) | `civ` | `tile.terrain {terrain: ter.coast}`, `civ.eraAtLeast {era: era.industrial}` | as above |

### 3.3 Per-era values

| eraIndex | 0 | 1 | 2 | 3 | 4 | 5 | Era used |
|---|---|---|---|---|---|---|---|
| `CS_INFLUENCE_BY_ERA` (points per turn) | 2 | 2 | 3 | 3 | 4 | 4 | major's civ era |
| `CS_UNIT_CAP` (military units) | 2 | 3 | 3 | 3 | 4 | 4 | world era |
| `CS_LIBERATION_ENVOYS` | 3 | 3 | 3 | 6 | 6 | 6 | liberator's civ era |

### 3.4 Quest kinds (`quests`; `quest.*`, REG-070 kind created here)

| ID | Text (`textKey` English value) | Eligible when (M, S) | Target (`targetKind`) | Completes on | Ends otherwise |
|---|---|---|---|---|---|
| `quest.trade_route` | Send a trade route to {S}. | M knows `tech.the_wheel`; no active route of M to S's city | null (`none`) | `TradeRouteStarted` of M to S's city, or `TradeRouteChanged` of a route of M whose new destination is S's city | expiry only |
| `quest.clear_camp` | Destroy the barbarian camp near {S}. | an `imp.barbarian_camp` within `CS_QUEST_CAMP_RADIUS` of S's City Center; the tile is revealed to M on issue (`revealTiles`) | nearest such tile (distance, then `TileIndex`), decimal string (`tile`) | `CampDestroyed` at the target by M | `otherCompleted`: `CampDestroyed` there by another civilization; `impossible`: the camp vanishes otherwise |
| `quest.eureka` | Trigger the eureka for {tech}. | M has a tech with a eureka (TECH-400), not known, not boosted, prerequisites known | uniform; sorted by column, row (`tech`) | `EurekaTriggered` of M for the target (any cause) | `impossible`: M learns the target unboosted |
| `quest.district` | Build a {district}. | M has an eligible type: a generic specialty district type (a registry 3.7 row with no Replaces entry, other than `dist.city_center` and `dist.aqueduct`) whose unlock tech M knows, of which M owns fewer completed districts than it has cities; M's unique district counts as the type it replaces, both in this count and for completion (REG-110); `dist.harbor` is eligible only if a tile in the territory of one of M's cities meets DIST-210's Harbor terrain | S's type district (table 3.1) if eligible, else uniform among eligible types in registry order (`district`) | `DistrictCompleted` of the type, or of M's unique replacing it, in M's city | expiry only |
| `quest.great_person` | Recruit a {class}. | M has a completed district of the class's "Points from" district (REG 3.14; uniques count, REG-110) and the class is not closed for M (GP-150); Great Prophet excluded | S's type's `gpClass` (table 3.1) if eligible, else uniform among eligible classes in registry order (`gpClass`) | `GreatPersonRecruited` of M of that class (any method) | `impossible`: the class becomes closed for M (checked after each `GreatPersonRecruited`) |
| `quest.convert` | Convert {S} to your religion. | M founded a religion; S's majority is not it | M's religion (`religion`) | `CityConverted` of S's city to it | expiry only |

### 3.5 Effect and condition kinds defined here

| Kind | Parameters | Applied by |
|---|---|---|
| `influence.flat`, `influence.pct` | `amount` (whole influence points per turn; x10 internally, CS-300) or `pct`; scope `civ` | CS-300 (Consulates, difficulty) |
| `resource.copy` | `resource`, `count`; scope `civ` | TILE-450, CITY-450, UNIT-920 |
| `yield.pctPerCount` | `yield`, `each` (percent), `max` (0 = none), `count`: `'greatPeopleRecruited'` = `greatPeople.recruited[civ]` (GP-330, prophets included); the city gets `yield.pct` `min(each x count, max)` (`each x count` when `max` is 0) | cities.md percentage step (CITY-540) |
| `yield.perCityState` (named by culture-policies.md) | `yield`, `amount`, `minEnvoys`; counts living, met city-states not at war with the civ where it has at least `minEnvoys` | cities.md via `countCityStates` |
| `grant {what: 'envoys', count}` | one-shot | CS-330 |
| Condition `civ.noMajorWar` | none | true while the civ is at war with no living major |
| Condition `civ.eraAtLeast` | `era` | true while the civ's civ era index is at least the era's |
| Condition `city.producing` | `classes` (cities.md table 3.16) | true while the city's `queue[0]` is of a listed class |
| Condition `tile.terrain` | `terrain` | true for a tile of that terrain |

ARCH 3.8's `envoy.flat` family is realised as `influence.flat`, `influence.pct` and the envoy `grant`. Greece's "+5% culture per suzerain city-state" is not `yield.pctPerCount`: it is civilizations.md's dynamic kind `yield.pctPerSuzerainty` (CIV-400, civilizations.md tables 3.3 and 3.12).

### 3.6 Commands, events, selectors, refusals and contract additions

| Kind | Items |
|---|---|
| Commands | `SendEnvoy {cityState, count}`; `LevyMilitary {cityState}` (new) |
| Events | `CityStateMet`, `EnvoysEarned`, `EnvoysSent`, `SuzerainChanged`, `QuestIssued`, `QuestCompleted`, `QuestEnded` (cause adds `expired`), `LevyStarted {cityState, civ, units, gold: T10, until}` (new), `LevyEnded {cityState, civ, units, cause: 'expired' \| 'war' \| 'eliminated'}` (new); `UnitCreated {cause: 'levy'}` both when a unit goes to the levier (CS-720) and when it returns (CS-740) |
| Step; blockers; acceptance | step 15 (CS-950); no blocker; peace proposals to city-states (CS-830) |
| Selectors | `influenceRate`, `turnsToNextEnvoy`, `envoyTiers`, `suzerainOf`, `suzerainMargin` (section 7), `bonusesFor`, `levyPrice` (a `T10` `Breakdown`, CS-710), `questFor`, `knowsTech` (CS-020), `warTargets`, `isLevied`, `countCityStates(civ, minEnvoys, suzerainOnly)`, `unitCap`, `peaceAnswer`, `heldEnvoysBeforeConquest(S, civ)` (`envoysAtConquest[civ]`, 0 when absent) |
| Refusals (each `ERR_CS_` + suffix) | `NOT_MAJOR`, `NOT_CITY_STATE`, `NOT_MET`, `AT_WAR`, `NOT_ENOUGH_ENVOYS`, `LEVY_NOT_SUZERAIN`, `LEVY_UNAVAILABLE`, `LEVY_NO_UNITS`, `LEVY_GOLD`, `LEVIED_UNIT`, `UNIT_LEASH`, `UNIT_FORBIDDEN`, `WAR_SUZERAIN`, `PROPOSAL_KIND`; peace rejection reasons `CS_PEACE_SUZERAIN_WAR`, `CS_PEACE_RECENT_COMBAT` |
| ARCH contract additions (all in architecture.md; only the parameters of `selectCityStates` are new) | ARCH-450: the engine helper `transferUnit` also moves levied units to the levier and back (CS-720, CS-740), not only captured civilians; Table 3.1b's citystates export `selectCityStates(setup, rules, siteCount): CityStateTypeId[]` (CS-060); Table 3.1b exports used by CS-080: cities `createCityStateCity(state, ctx, civ, tile, extraTiles)` (CITY-035), districts `appendBuilding(state, ctx, city, building)` (DIST-497), combat `initCityDefense(state, ctx, city, wallHp)` (beside combat's `setCityHp`, which sets only `hp`) and religion `createCityReligion(state, ctx, city)` (REL-515) (tiles' `placeImprovement` and `repairImprovementAt` are already TILE-565 and TILE-945, and units' `applyUpgrade`, called by CS-140 with `gold` 0, is already UNIT-910); 3.6 `CityStateRecord`: `questEmptied`, `directWars`, `envoysAtConquest`, `levy`, `levyReadyTurn`; 3.7 the type `CityStateKind`, `Ruleset.cityStateKinds: Record<CityStateKind, CityStateKindDef>` (`city-states.json`, CS), and the fields of `CityStateDef`, `CityStateKindDef` and `QuestDef` (table 3.7); `buildRuleset` resolves `"CS.<NAME>"` parameter strings in `city-states.json` effects (table 3.7); 3.9 `LevyMilitary`; 3.10 `LevyStarted`, `LevyEnded`, `QuestEnded` cause `expired`; Table 3.11 step 15 text in CS-950's order (meeting scan; influence to envoys; levy expiry for every city-state record; then, per living city-state, quest expiry and refill, free upgrades, improvements and repairs, suzerain recomputation); 3.12 setup sub-key `'citystates'` |

### 3.7 JSON fields (`city-states.json`)

| Definition | Fields |
|---|---|
| `CityStateDef` (`Ruleset.cityStates`, one per table 3.2 row, in table order) | `id: CityStateTypeId` (`cs.*`); `type: CityStateKind`; `effects: Effect[]` (table 3.2's effect lines for the ID, in table order, each a full `{kind, scope, params, when}`) |
| `CityStateKindDef` (`Ruleset.cityStateKinds`, one per table 3.1 row, in table order; `CityStateKind` = `'scientific' \| 'cultural' \| 'religious' \| 'trade' \| 'militaristic' \| 'industrial'`) | `district: DistrictTypeId`; `tierYield: 'science' \| 'culture' \| 'faith' \| 'gold' \| 'production'`; `tierAmount: 'CS_TIER_YIELD' \| 'CS_TIER_GOLD'` (a CS constant name; rules read `ctx.rules.constants.CS[tierAmount]`, as eras-ages.md's `EraDef` does); `unitsOnly: boolean`; `preferredQuest: QuestKindId`; `gpClass: GreatPersonClassId \| null`; `colourIndex: number` (8 to 13); `glyph: string` (art key) |
| `QuestDef` (`Ruleset.quests`, one per table 3.4 row, in table order) | `id: QuestKindId`; `textKey: string` (the REG-050 description key, for example `QUEST_CLEAR_CAMP_DESC`, with placeholders `{S}`, `{tech}`, `{district}`, `{class}`); `targetKind: 'none' \| 'tile' \| 'tech' \| 'district' \| 'gpClass' \| 'religion'` |

A parameter that table 3.2 writes as a constant name (for example `GENEVA_SCIENCE_PCT`) is stored in `city-states.json` as the string `"CS.GENEVA_SCIENCE_PCT"`; `buildRuleset` replaces each such string with the constant's section 4 value, as if that number were written in its place, before the kind's schema check and unit conversion, so the number lives only in `data/rules/constants/cs.json` (ARCH-760). A string naming no section 4 constant fails the ruleset build.

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `CS_ENVOY_COST` | 40 | influence points | 30 to 60 | trade report 3.3 (Civ VI 100 x 0.4) |
| `CS_INFLUENCE_BY_ERA` | 2/2/3/3/4/4 | points per turn | ±1 per era | trade report 3.3 |
| `CS_ERA_ENVOYS` | 1 | envoys | 1 to 2 | trade report 3.3 |
| `CS_FIRST_MEET_ENVOYS`, `CS_QUEST_ENVOYS` | 1, 1 | envoys | fixed, 1 to 2 | Civ VI |
| `CS_TIER_ENVOYS` | 1/3/6 | envoys | fixed | Civ VI |
| `CS_TIER_YIELD`, `CS_TIER_GOLD` | 2, 4 | per tier | 1 to 3, 2 to 6 | Civ VI vanilla |
| `CS_SUZERAIN_MIN_ENVOYS` | 3 | envoys | fixed | Civ VI |
| `CS_UNIT_CAP` | 2/3/3/3/4/4 | units | ±1 | trade report 3.3 |
| `CS_LEASH` | 3 | tiles | 2 to 4 | rulings section C |
| `CS_LIBERATION_ENVOYS` | 3/3/3/6/6/6 | envoys | fixed | `_check-completeness.md` G2 |
| `CS_QUEST_REFILL_TURNS` | 15 | turns | 10 to 30 | design |
| `CS_QUEST_MAX_TURNS` | 30 | turns | 20 to 50 | design |
| `CS_QUEST_CAMP_RADIUS` | 8 | tiles | 7 to 10 | Civ VI 5, widened because ruling B6 keeps camps at least 5 tiles from every city |
| `CS_QUEST_WEIGHT_PREFERRED`, `CS_QUEST_WEIGHT_OTHER` | 2, 1 | weight | 1 to 4, 1 | design |
| `CS_LEVY_TURNS` | 12 | turns | 8 to 15 | Civ VI 30 x 0.4 |
| `CS_LEVY_GOLD_PCT` | 100 | percent | 75 to 150 | Civ VI |
| `CS_LEVY_MIN_GOLD` | 30 | gold | 20 to 60 | design |
| `CS_LEVY_COOLDOWN` | 10 | turns | 5 to 20 | design |
| `CS_PEACE_QUIET_TURNS` | 3 | turns | 2 to 5 | design |
| `GENEVA_SCIENCE_PCT` | 10 | percent | 5 to 15 | trade report 3.3 |
| `ANTANANARIVO_PCT_PER_GP`, `ANTANANARIVO_MAX_PCT` | 3, 30 | percent | 2 to 3, 20 to 30 | trade report 3.3 |
| `MOGADISHU_ROUTE_GOLD` | 2 | gold per route | 1 to 3 | BBG 7.5 |
| `KABUL_XP_PCT` | 100 | percent | 50 to 100 | Civ VI |
| `BRUSSELS_WONDER_PCT` | 15 | percent | 10 to 20 | Civ VI |
| `AUCKLAND_COAST_PRODUCTION` | 1 | production per effect | fixed | Civ VI |

## 5. Edge cases

- **No city-states:** step 15 does nothing; no influence accrues, and era envoys and great-person envoy grants give nothing (CS-300, CS-320, CS-330); envoy UI hidden; `influence.pct` effects idle.
- **Two challengers tie, no incumbent:** no suzerain until one has strictly more.
- **Suzerain eliminated:** its envoys vanish; CS-510 may pick a major that was at war with S through the old suzerain; CS-800 then recomputes wars from the new one.
- **Envoys during a war through the suzerain:** sending is refused; placed envoys stay and bonuses pause (CS-400). A first meeting during such a war still places the first-meet envoy; no quest until peace.
- **Levy and a suzerainty change:** the levier keeps the units until `until`; the new suzerain cannot levy before the levy ends and the cooldown passes.
- **City-state conquered during a levy:** the levy runs to `until`; in that turn's step 15 the units, still the levier's, are removed (`UnitRemoved`, `expired`) and `LevyEnded {expired}` follows (CS-740, CS-950). If the city-state is liberated first, they return to it as usual.
- **Levied unit embarked or at sea when the levy ends:** it returns disembarked and moves to a land tile of the territory (CS-740), since city-state units never embark.
- **Over-cap city-state after a levy returns:** keeps all units, trains none until below the cap.
- **City-state unit beyond the leash** (placed there by `relocateIllegalUnits`, UNIT-200, after a peace or border change): it may move only to tiles no farther from its territory than where it starts each move, so it can walk home but not away (CS-150).
- **Strategic resource before half the majors know its reveal tech:** not improved, so no source for the suzerain.
- **Camp of a `clear_camp` quest destroyed by a Free City unit:** `otherCompleted`.
- **District quest for a civilization with a unique district:** Korea is never asked for a Seowon; it may be asked for a Campus, and completing a Seowon completes it. A civilization with no coast in any city's territory is never asked for a Harbor.
- **Great-person quest whose class runs out:** the quest ends `impossible` once the class is closed for M (GP-150); closed classes are never chosen.
- **Liberator at war with the conqueror:** the revived city-state joins that war at once (CS-800).
- **Barbarian sack of a city-state's city** (world.md): HP and population losses only; it stays alive.
- **A city-state's last unit dies:** it trains new ones; the walled city still strikes.

## 6. Interactions

| Document | What this document reads or supplies |
|---|---|
| architecture.md | `citystates` (order 180), slice and table 3.6 additions, step 15 (Table 3.11 text), stored `cityStates` stream, keyed `setup` sub-key, ARCH-410 acceptance, source kind `cityState`, `transferUnit`, `createUnit`, `removeUnit`, `addGold` (CS-720), `init` emitting no event of its own (ARCH-430; ARCH-490 and ruling E15: the `UnitCreated` events of its `createUnit` calls get their reactions and the settle pass but are not delivered), writes outside the slice only through earlier systems' exports (ARCH-100, ARCH-450 (a); Table 3.1b's `selectCityStates` (CS-060) and CS-080's four exports, besides units' `applyUpgrade` for CS-140 (UNIT-910), table 3.6), `LevyStarted.gold` as `T10` (Table 3.10), `Ruleset.cityStates`, `cityStateKinds`, `quests`, `buildRuleset` constant-name resolution (table 3.7), section 5 (city-state loses its city) |
| map.md | `cityStateSites` (MAP-130, MAP-630 to MAP-650), luxury near each site (MAP-750), vision grant (MAP-940), counts (MAP-110), camp sites at least `CAMP_MIN_DIST_CITY` from every city (MAP-870), which sets `CS_QUEST_CAMP_RADIUS` |
| cities.md | founding (CITY-030 steps 2 to 8, CITY-110, CITY-910) through cities' export `createCityStateCity` (CITY-035, ARCH Table 3.1b; CS-080 item 1; its step 5 also claims the distance-2 luxury tiles), table 3.1's initial `hp`, the citizen manager and its focus (CITY-240, CS-100), claims, blocking (CITY-670: CS-130's cap is a "cannot complete now" case), CITY-790, luxuries from suzerainty (CITY-450), faith purchase (CITY-710), raze and liberation (CITY-830 to CITY-880, table 3.15); applies `yield.perCityState`, `yield.pctPerCount`, condition `city.producing`; its section 8 liberation choice reads `heldEnvoysBeforeConquest` |
| units-combat.md | unit choice and city strength (UNIT-630, UNIT-640), walls and wall HP (UNIT-650, UNIT-730), combat's export `initCityDefense` setting a city-state city's `hp` (`CITY_MAX_HP`) and `wallHp` (75) at creation (CS-080 item 3; in ARCH Table 3.1b's combat row beside `setCityHp`, which sets only `hp`; both defined by UNIT-735, ruling E21), placement (UNIT-080), free upgrades through units' export `applyUpgrade` with `gold` 0 (UNIT-880, UNIT-910), no upkeep or resources (UNIT-960), expulsion and its tie-break (UNIT-200), Kabul `xp.pct`, `combat.role`, no XP for city-state units, levied-unit exemptions (CS-730), suzerain sources (UNIT-920), open tiles (UNIT-190) |
| tiles-improvements.md | improvement validity and `ImprovementBuilt` (CS-120); `placeImprovement` (TILE-565: `emit` false in CS-080, true in CS-120) and `repairImprovementAt` (TILE-945, CS-120); sources (TILE-430); `resource.copy` in TILE-450; Auckland's tile effect through tile targets (TILE-200) |
| districts-buildings-wonders.md | the City Center created by founding (DIST-010, CITY-030 step 3); districts' export `appendBuilding` for the starting `bld.ancient_walls`, DIST-490's building record without `BuildingCompleted` (DIST-497, CS-080 item 2); district build and cost by world era (DIST-020); Harbor terrain (DIST-210); envoy bonuses per district (DIST-440); pillaged districts give none (DIST-680) |
| technology.md, eras-ages.md | Writing eureka on `CityStateMet`; levied units count for TECH-430 predicates (`UnitCreated` cause `levy`); `CivEraEntered`; row "Every era" of technology.md table 3.7; `moment.first_suzerain` (row 22); specialty districts (ERA-060) |
| culture-policies.md, civilizations.md | Consulates (`influence.pct`, `yield.perCityState`); Greece's `yield.pctPerSuzerainty` (CIV-400) counts suzerainties; palette indices 8 to 13 (CIV-030, civilizations.md table 3.8); civilization city lists exclude table 3.2 names |
| religion.md | religion's export `createCityReligion` (REL-515, CS-080 item 4), giving every city-state city its `CityReligion` record (REL-500) with REL-510's values; pressure on city-states (REL-980); `quest.convert`; Jerusalem purchases |
| loyalty.md | no loyalty or pressure for city-state cities (LOY-010, LOY-100); its table 3.1 row for a city captured by a city-state never occurs (CS-150) |
| trade.md | international routes to city-states; Mogadishu's `tradeRoute.plunderImmune` (TRADE-730) and `tradeRoute.yield` (TRADE-560); `TradeRouteStarted`, `TradeRouteChanged` |
| great-people.md | envoy grants (GP-790); `recruited[civ]` for Antananarivo (GP-330); closed classes (GP-150); `GreatPersonRecruited` |
| world.md | camps (WORLD-110, WORLD-120), `CampDestroyed`, sacking |
| diplomacy.md | pairs and `met`; war and peace application (CS-800 to CS-840, DIP-880); minimum war length checked at validation (DIP-410); the pair's `war.lastCombatTurn` (DIP-300, DIP-340); peace treaties; grievances; war preview listing joining city-states |
| victory-flow.md, ai.md | `alive` on conquest and revival; no domination count; `difficulty` for every civilization (VIC-100); military power counts levied units; AI difficulty `influence.pct` equal to its other yield bonus; ai.md section 8 and AI-690 |

## 7. Player-facing information

Screens are ui-ux.md's; every number is a `Breakdown` or selector value.

- **Top bar:** influence `points / CS_ENVOY_COST`, `+rate` (era base, effects, percentage), "Next envoy in N turns" (`ceil((CS_ENVOY_COST x 10 - points) / rate)`), and an unspent-envoy badge opening the City-states screen.
- **City-states screen** (met city-states): name, type glyph and colour, suzerain, envoys of every major ("Unmet civilization" for majors the viewer has not met), each major's banked envoys, the margin (`suzerainMargin`; `other` = the highest envoys among the other living majors): for the suzerain "Suzerain by N" (N = own - `other`; "Suzerain, holding the tie" when N = 0); for a challenger while there is a suzerain "N more envoys to become suzerain" (N = suzerain's envoys - own + 1); with no suzerain "N more envoys to become suzerain" (N = `max(CS_SUZERAIN_MIN_ENVOYS, other + 1) - own`); "envoy" is singular when N = 1; tiers with the next tier's gain ("3 envoys: +2 science in 4 cities = +8"), the unique bonus with its current value ("+18% now"), the viewer's quest and turns left (`issued + CS_QUEST_MAX_TURNS - turn`), war status, "+1" and "+N" buttons, and "Levy military" with the `levyPrice` breakdown (CS-710: one line per unit, then the percentage and minimum-price lines when present), duration, cooldown or refusal reason.
- **Tooltips:** "Geneva (6 envoys): +2" in city science; "Brussels (suzerain): +15%".
- **Map:** banner with type glyph and suzerain colour; territory in the type colour; the quest camp marked for holders.
- **Notifications** (grouped per turn): met (with first-meet envoy), envoys earned, quest issued, completed or ended, suzerainty gained or lost, a rival becomes suzerain of a met city-state, "a rival is 1 envoy behind you at {S}", levy started or ended, city-states joined a war (one entry), conquered or liberated.

## 8. AI hooks

Logic in ai.md, through table 3.6's selectors:

- **Envoys:** target and banking (trade report 3.5: first-envoy and tier values, flips, victory-focus weights, one envoy banked on King and Emperor).
- **Quests:** which to pursue within a cost limit.
- **Levy:** when a suzerain levies (at war or planning an operation, with gold to spare).
- **War and peace:** majors never declare war on a city-state and fight one only through its suzerain (trade report 3.5 rule 5); peace proposals once DIP-410 and CS-830 would accept.
- **Capture:** liberate a city-state where it held an envoy before conquest (`envoysAtConquest`, selector `heldEnvoysBeforeConquest`; cities.md section 8, AI-690).
- **City-state AI** (rulings section C): defend within `CS_LEASH`, fight the suzerain's enemies there, build walls, its district and units to the cap, city strikes.

## 9. Test scenarios

1. **Selection (CS-060).** Given draws 2, 4, 0, 1, 0 (shuffle), 0, 1, 0, 0, 0, 0 (picks) and 0 (rest), when selecting, then `types` = [industrial, trade, cultural, scientific, militaristic, religious], picks = [`cs.brussels`, `cs.mogadishu`, `cs.antananarivo`, `cs.geneva`, `cs.kabul`, `cs.jerusalem`], `rest` = [`cs.auckland`, `cs.zanzibar`]; `k` = 3 gives the first three picks, `k` = 7 adds `cs.auckland`.
2. **Founding (CS-070, CS-080).** Given site tile 500 with unowned grassland around and Silk at distance 2, when the game is created with 3 majors and a cultural city-state selected first, then it has `CivId` 3, `colour` 9, `isHuman` false, `gold` 0 and `capital` = its city; its city owns 8 tiles (centre, 6 neighbours, the Silk tile), has population 1, no Palace, `hp` 200, a complete `dist.city_center` whose `buildings` are exactly [`bld.ancient_walls`] and `wallHp` 75 (so `cityStrength` has a wall part of +3), a `CityReligion` record with `pressure` `{none: 100}`, `followers` `{none: 1}` and `majority` null (REL-510), no loyalty record, a Warrior on the City Center and an Archer on a tile at distance 1 (UNIT-080); no `CityFounded`, `TileClaimed`, `BuildingCompleted` or `ImprovementBuilt` is emitted (CS-080's calls emit its units' `UnitCreated`, whose units reaction gives the Warrior and the Archer their `maxMoves` and full `moves`, UNIT-030, UNIT-090, ruling E15), `createGame` returns no events, and its log holds only `GameCreated` (ARCH-490). `checkInvariants` on the created state returns no error.
3. **Influence (CS-300, CS-310).** Given a Medieval major with 380 tenths and Consulates (+50%), when step 15 runs, then it gains `30 + floor(30 x 50 / 100) = 45`, earns 1 envoy, keeps 25 tenths, and one `EnvoysEarned {count: 1, source: 'influence'}` is emitted. An Ancient major without effects earns its first envoy in the step of turn 20. With `setup.cityStateCount` 0, a major entering the Classical era gets no envoy and its influence stays 0.
4. **Tiers (CS-400 to CS-420).** Given A with 3 envoys at Geneva and Campuses in its capital and in city X (X's pillaged), then the capital gets +2 (tier 1) and +2 (tier 2) as two "Geneva (3 envoys)" parts and X gets nothing; at 6 envoys the capital gets +6.
5. **Militaristic condition.** Given A with 1 envoy at Kabul and a Swordsman in the capital's `queue[0]`, then its production has a +2 Kabul part; after switching to a Library, the part is gone at the next yields step.
6. **Incumbent (CS-500, section 7).** Given Geneva with A 3, B 2, suzerain A, A's screen shows "Suzerain by 1" and B's "2 more envoys to become suzerain"; when B sends 1, then A stays suzerain, A's screen shows "Suzerain, holding the tie", and no event is emitted; when B sends another, `SuzerainChanged {from: A, to: B}` is emitted and A's +10% science and vision pass to B. With A 3, B 3 and no suzerain before, there is none, and each sees "1 more envoy to become suzerain".
7. **First meet and quest (CS-210, CS-620).** Given A (no techs, no eurekas triggered) reveals a tile of Kabul's territory on turn 16, nobody has met Kabul, and a camp is 6 tiles from Kabul's City Center, then `CityStateMet {first: true}`, A has 1 envoy there, and the eligible kinds are `quest.clear_camp` (weight 2) and `quest.eureka` (weight 1: Sailing, Astrology); with `r` = 1 the quest is `clear_camp` targeting the camp tile, which becomes revealed to A, and no target draw is made; with `r` = 2 and then target draw 1, the quest is `quest.eureka` for `tech.astrology`.
8. **Quest completion (CS-630, CS-640).** Given A and B both hold `quest.clear_camp` at Kabul for tile 812, when A's unit destroys that camp on turn 30, then A completes, gets 1 envoy placed (`EnvoysEarned {quest}`, `EnvoysSent`), B's quest ends `otherCompleted`, and both slots refill in the step of turn 45 if a kind is eligible. Given A holds `quest.trade_route` at Geneva and its route to Babylon is changed to Geneva's city (`TradeRouteChanged`), the quest completes.
9. **Levy (CS-700 to CS-740).** Given A suzerain of Kabul (Swordsman 70, Archer 50) with 150 gold (1,500 tenths), `levyPrice` is a `T10` `Breakdown` with total 1,200: one `BD_LEVY_UNIT` part per unit, 700 for the Swordsman and 500 for the Archer, and no percentage or clamp part; when A levies on turn 40, then A pays 120 gold (`Civ.gold` 300 tenths, `LevyStarted.gold` = 1,200), both units are A's (`UnitCreated {levy, owner: A}` each), the one on the City Center is then expelled to the nearest free neighbour (lowest `TileIndex` among equals), `until` = 52, and A's upkeep is unchanged. B becoming suzerain on turn 45 changes nothing; in the step of turn 52 each unit becomes Kabul's (`UnitCreated {levy, owner: Kabul}`, moves 0); the Swordsman, which A left embarked on a Coast tile of Kabul's territory, is disembarked and moved to the nearest free land tile of the territory (`UnitMoved {expelled}`, after its `UnitCreated`); then `LevyEnded {expired}` follows; levies are refused until turn 62. With `CS_LEVY_GOLD_PCT` set to 75 and only a Warrior (30), `b` = `floor(22.5)` = 22 and the parts are 300 (`BD_LEVY_UNIT`), −80 (`BD_LEVY_PCT`, `pct` −25) and +80 (`BD_LEVY_MIN`, clamp), total 300 (30 gold); a suzerain holding 299 tenths is refused (`ERR_CS_LEVY_GOLD`).
10. **Joining wars (CS-800, CS-820).** Given A suzerain of Geneva, B suzerain of Brussels, all at peace, when A declares war on B, then Geneva is at war with B and Brussels with A (both in `WarDeclared.joined`) and Geneva and Brussels stay at peace. Given A at war with C and suzerain of Geneva, when B (at peace with all) becomes Geneva's suzerain, Geneva makes peace with C.
11. **War on and peace with a city-state (CS-810, CS-830, CS-850).** Given B with 4 envoys at Geneva (suzerain A): A declaring war on Geneva is refused (`ERR_CS_WAR_SUZERAIN`); B declares war on turn 50, so B's envoys there are 0 and its quest ends `war`. B's peace proposal on turn 52 is refused at validation with `ERR_DIP_MIN_WAR` (DIP-410); A declares war on B on turn 56; B's proposal on turn 58 is rejected (`CS_PEACE_SUZERAIN_WAR`); A and B make peace on turn 70; with the last combat between Geneva and B on turn 69 (the Geneva–B pair's `war.lastCombatTurn` = 69), B's proposal is rejected on turn 71 (`CS_PEACE_RECENT_COMBAT`) and accepted on turn 72.
12. **Conquest and liberation (CS-900, CS-920).** Given B captures Geneva's city (A suzerain with 5 envoys), then no raze option is offered, the city is kept automatically, Geneva is not alive, every envoy count is 0, `envoysAtConquest[A]` = 5 (`heldEnvoysBeforeConquest(Geneva, A)` = 5) and `SuzerainChanged {to: null}` is emitted. Given A, in the Renaissance era, retakes the city from B and liberates it, with both majors knowing Gunpowder but not Rifling, then Geneva is alive, `envoysAtConquest` is empty, A has 6 envoys and is suzerain, Geneva is at war with B, and a Musketman is placed at the city.
13. **Restrictions and upgrades (CS-020, CS-140, CS-150).** Given a city-state Warrior at distance 3 from its territory, a move one tile farther is refused (`ERR_CS_UNIT_LEASH`); moving onto a camp tile or embarking is refused (`ERR_CS_UNIT_FORBIDDEN`). A Warrior expelled to distance 5 may end a move at distance 4 or 5 but not 6. With 3 living majors of which 2 know Iron Working, step 15 turns each city-state Warrior into a Swordsman (`UnitUpgraded {gold: 0}`); with 1 of 3, nothing changes.
14. **Resources and Antananarivo (CS-530, table 3.2).** Given Zanzibar with an improved Silk tile and a mined Iron tile, and suzerain A without Bronze Working, then A's luxury types gain Silk, Cinnamon and Cloves and A gets no Iron; after A learns Bronze Working it gets 1 Iron source. Given A suzerain of Antananarivo with `greatPeople.recruited[A]` = 7, A's cities show a +21% culture part; at 12, +30%.
15. **Levy on a conquered city-state (CS-740, CS-950).** Given scenario 9's levy (until 52), when B captures Kabul's city on turn 45, then Kabul is not alive and both levied units stay A's; in step 15 of turn 52 each is removed (`UnitRemoved {owner: A, cause: 'expired'}`), then `LevyEnded {cause: 'expired'}` is emitted, `levy` is null and `levyReadyTurn` = 62.
16. **District quest with a unique (table 3.4).** Given Korea knows exactly Pottery, Astrology and Writing and has 2 cities, the capital with a completed Seowon, when Brussels issues Korea `quest.district`, then the Industrial Zone is not eligible, the candidates are [`dist.campus`, `dist.holy_site`] (`dist.seowon` is never a candidate), and target draw 0 gives `dist.campus`; Korea completing a Seowon in its second city completes the quest. With Seowons in both cities, only `dist.holy_site` is a candidate.
17. **Levied units and eurekas (CS-730).** Given A owns 1 Archer and levies a city-state's 2 Archers, then A owns 3 ranged-class units and, if Machinery is neither known nor boosted, its eureka triggers in the reaction to the levy's `UnitCreated {cause: 'levy'}` events (TECH-430).

## 10. Out of scope

- Civ V influence decay, gold and unit gifts, tribute and bullying, pledges to protect, Friend/Ally bands.
- Civ VI envoy sources tied to cut systems: civics and policy cards granting envoys, governor Amani, World Congress and favour, emergencies, suzerain-count wonders, unique city-state improvements; Civ VI's original Jerusalem and Valletta bonuses (Jerusalem carries Valletta's).
- City-states that settle, capture or raze cities, research, found religions, send traders or envoys, own ships, gain XP or promote; Maritime and Mercantile types; more than one city per city-state.
- Deals, attitude and treaties with city-states other than peace; razing city-states (ruling B2); an unspent-envoy blocker.

## 11. Derivation

- **Count and draw:** ruling B7, map.md limits, trade report 3.3's "no type repeated until all six are used"; pool of 8 per REG-300.
- **Envoy economy:** trade report 3.3 (Civ VI government influence rates x 0.4, flattened without governments; 40 points per envoy). `plan/research/_work/spec/city-states/envoy_pace.py`, run with the science civ's era entries at technology.md section 11's recalibrated costs (T45/68/91/113/136: its fuller model's medians 45/67.5/91/112.5/136, halves rounded up), gives influence envoys on turns 20, 40, 60, 76, 89, 103, 115 and 15 by T200, plus 5 era envoys on those turns. The script as stored still holds the superseded single-seed era ends T43/66/87/110/133, which give 75, 102 and 114 for the fourth, sixth and seventh envoys; the re-run with the new entries is `plan/research/_work/followup/scratch/envoy_pace_recal.py`. With first-meet and quest envoys a major earns about 25 to 35, Civ VI's density of about 5 per city-state for 6. The economy check simulated a focused civ with its type's tier 1 from T20, tier 2 from T60 and tier 3 from T120. A civilization that puts every envoy into one city-state is faster (`envoy_concentrated.py` in the same folder, re-run with the same era entries as `plan/research/_work/followup/scratch/envoy_concentrated_recal.py`): the first-meet envoy, influence envoys on T20, T40, T60 and T76 and era envoys on T45 and T68 give tier 2 by T40 to T45 and tier 3 (6 envoys) by T68 to T76 (T68 with the first-meet envoy), about 50 turns before the simulation's T120; quest envoys move both earlier. Section 12 watches the effect.
- **Tiers:** Civ VI vanilla, district-based because our districts are Civ VI's. Industrial is unconditional because players rate the conditional Industrial and Militaristic bonuses poor; Militaristic keeps Civ VI's condition so Kabul serves armies instead of copying Industrial.
- **Suzerainty:** Civ VI's 3 envoys and "strictly most", except that the incumbent keeps ties (Civ VI's tie rule produced the flip-flops players complain about). Resources, vision and war-joining are Civ VI's.
- **Suzerain bonuses:** trade report 3.3's eight; Geneva 15% to 10% ("ripe for a nerf"); Antananarivo +3% per great person because fewer are recruited in 200 turns; Auckland on Coast only, as in the registry.
- **Quests:** the trade report's five kinds plus Civ VI's conversion quest, which gives religion a use without a religious victory. The 15-turn refill and 30-turn expiry answer "afterthought" while keeping about one quest per city-state per era per major. The camp radius is Civ VI's 5 widened to 8: ruling B6 (MAP-870) keeps camps at least 5 tiles from every city, city-states included, so a radius of 5 would leave only camps at exactly distance 5.
- **Levy:** Civ VI (gold equal to the units' production cost; 30 turns x 0.4 = 12). Deviation: losing suzerainty does not recall the units. Cooldown and minimum price stop chain and near-free levies. Levied units count as the levier's for eurekas as in Civ VI, where levied units are the player's own while lent.
- **Defence:** walls and two units at start (trade report 3.3, Gathering Storm walls), cap 2/3/4, free upgrades in place of production, the 3-tile leash of rulings section C; a unit pushed past the leash may still walk home.
- **Liberation:** `_check-completeness.md` G2 (3 envoys, 6 from the Renaissance, suzerainty); the free unit prevents an instant recapture. `envoysAtConquest` keeps G2's "liberate a city-state where it holds an envoy" meaningful after CS-900 clears the live counts.
- **Peace:** Civ VI allows peace with city-states after a delay (here diplomacy.md's minimum war length, ruling B11); the quiet-turn rule stops peace while besieging. Grievances stay in diplomacy.md (diplomacy report 3.4).

## 12. Tuning notes

- **Watch:** envoys per major per game (25 to 35) and the quest share (20 to 40%); share of city-states with a suzerain at T60, T120, T180 (40 to 70%, 60 to 90%, 70 to 100%); games where one civ holds over 60% of city-states (alarm above 25%); quest completion by kind (`quest.clear_camp` issued in at least 30% of the games with a militaristic city-state); levies per game; city-states conquered per game (at most 1 on Prince); suzerain flips per city-state per 100 turns (alarm above 4); the turn the first major reaches 6 envoys at its focus-type city-state (expect T65 to T90); if science or culture wins fall before T160, raise `CS_ENVOY_COST` to 50 first.
- **Pacing:** Geneva's +10% science and Antananarivo's up to +30% culture were not in the economy simulation; check that their suzerains' median science and culture wins stay at or after T160, else lower `ANTANANARIVO_MAX_PCT` to 20, then `GENEVA_SCIENCE_PCT` to 5.
- **Move first:** `CS_ENVOY_COST` (to 50 if one civ routinely holds every city-state, trade report section 4), then `CS_QUEST_REFILL_TURNS`, then `CS_ERA_ENVOYS`. If city-states fall too often, raise `CS_UNIT_CAP` by 1 before touching walls; if levies dominate wars, raise `CS_LEVY_GOLD_PCT` to 150; if the camp quest is rarely issued, raise `CS_QUEST_CAMP_RADIUS` to 10.
