# City-states (CS)

City-state types and roster, how many play and how they are drawn, meeting, influence and envoys, envoy bonuses, suzerainty and the unique suzerain bonuses, quests, levying a city-state's military, city-state behaviour (territory, defence, joining the suzerain's wars), conquest and liberation, and city-states in diplomacy. Content IDs come from `content-registry.md` (REG 3.16); code names (system `citystates`, `CityStatesSlice`, commands, events, round step 15) from `architecture.md` (ARCH). Major-civilization diplomacy (attitude, grievances, deals, treaties, war and peace procedures) is `diplomacy.md`'s; this document states only what is specific to city-states.

## 1. Purpose and player experience

City-states are neutral one-city civilizations that every major competes to influence. They reward early scouting (the first civilization to meet one gets an envoy), add a peaceful contest beside the race for land and wonders, and give each civilization flat bonuses it can steer toward its victory plan. They run themselves: the player spends envoys a few times per era and otherwise reads results.

| Player feedback (research) | Answer |
|---|---|
| Civ V gold-buying of city-states was "pay-to-win" (trade report section 2) | Envoys are earned, never bought: no gold gifts, tribute or influence decay (CS-350) |
| Civ VI city-states feel like "an afterthought", "a contest of counts"; Civ V's frequent quests felt alive | Quests on meeting, on each new era and 15 turns after the last one ended, flavoured by type (CS-600 to CS-650); first-meet envoys (CS-210) |
| The AI banks envoys and flips a city-state right after the player levies: "very annoying" | The incumbent keeps suzerainty on a tie (CS-500); levied units stay for the full term whatever happens to suzerainty (CS-730); rivals' banked envoys and a "rival is 1 envoy behind" warning are shown (section 7) |
| Opaque numbers (player-feedback.md; ruling D3) | Every bonus is a labelled `Breakdown` part; the influence bar shows rate and turns to the next envoy; the suzerain margin is always shown |
| Liked suzerain bonuses are "broadly useful and simple"; Industrial and Militaristic type bonuses are rated poor | The roster keeps top-rated bonuses (Auckland, Zanzibar, Brussels, Valletta's faith purchases as Jerusalem, Kabul); Geneva cut to +10%; Industrial production is unconditional (CS-410) |
| Micromanagement; "5 separate notifications that 5 city-states joined a war" (`_check-completeness.md` G8) | Envoys bank with no deadline and no end-turn blocker; quests track themselves; city-states join wars automatically; notifications are grouped |
| Early capture of a defenceless city-state is the known exploit (trade report 3.3) | Ancient Walls, a Warrior and an Archer at start, free upgrades, no razing (CS-080, CS-150, CS-910) |
| Slog (ruling B12) | Fixed build list, unit cap and 3-tile leash; ARCH budgets 15 ms p95 per city-state turn |

## 2. Rules

### 2.1 Definitions, roster and selection

- **CS-010** A **city-state** is a civilization with `kind = 'cityState'` (ARCH 3.6) made from one row of table 3.2; it is **living** while `Civ.alive`. War and peace between a city-state and a major read `state.diplomacy.pairs`. City-states are never at war with each other and always at war with `faction.barbarian` and `faction.free_city` (UNIT-460).
- **CS-020** **Tech test.** With `L` living majors, a city-state **knows** tech T when at least `ceil(L / 2)` living majors know it (UNIT-640, ruling B6). Every rule of any document asking whether a city-state knows a tech (unit, building, district and improvement availability; `abl.urban_defenses` in UNIT-650) uses this test, recomputed when read. City-states never research.
- **CS-030** City-states have no civ era (ERA-050); wherever a rule needs their era or `eraIndex` (DIST-020 costs, TILE-330 roads, CS-140 cap) it is the world era.
- **CS-040** The roster is table 3.2's 8 city-states of table 3.1's six types, one `CityStateDef` each in `city-states.json` (ARCH 3.7, keyed by the `cs.*` ID, which ARCH types as `CityStateTypeId`; the type is the def's `type` field).
- **CS-050** **Count:** `k = setup.cityStateCount`; default 3, 5, 6 for 2, 3, 4 majors (ruling B7); the setup allows 0 to the size's maximum (MAP-110; Small 5, Medium 7, Large 8).
- **CS-060** **Selection** in `createGame` after map generation, with generator `rngFor(seed, 'setup', 'citystates')` (`rng.int(a, b)` inclusive): (1) `types` = table 3.1's order; for `i` = 5 down to 1, `j = rng.int(0, i)`, swap `types[i]`, `types[j]`; (2) for each type in that order, pick its table 3.2 rows (table order) at index `rng.int(0, count - 1)`, drawing even when count is 1; (3) `rest` = unpicked rows in table order, shuffled as in (1); (4) the selection is the first `k` of picks followed by `rest`. No type repeats until all six are used.
- **CS-070** **Creation.** The `j`-th selected (0-based) gets `CivId` = number of majors + `j` (ARCH-230), `cityStateType` = its `cs.*` ID, and is founded on `cityStateSites[j]` (MAP-130). Selections without a site (map.md fallback) are dropped from the end.
- **CS-080** **Founding** (`citystates` `init`, no events): the city is created by CITY-030 without step 1 (no Settler), with CITY-110's city-state clause in step 6 (`capital` = the city, no Palace, `originalCapital` null) and the row's name key (CITY-910). It also claims every unowned distance-2 tile holding a luxury (the MAP-750 luxury). It gets `bld.ancient_walls` with `wallHp` 75, one `unit.warrior` and one `unit.archer` (UNIT-080, cause `start`), CS-130 improvements and its CS-960 record.

### 2.2 City-state cities, territory and units

- **CS-100** A city-state's city is a cities.md city except: always Content; no gold, purchase, maintenance or upkeep (CITY-790); no loyalty record or pressure (LOY-010, LOY-100); faith discarded (REL-010); culture used only for border growth (POL-040); governor focus `balanced`; territory grows only by culture and growth claims (CITY-170, CITY-180), never purchase. Its tiles are open to every unit (UNIT-190).
- **CS-110** **Buildable items** (others refused, `ERR_CITY_NOT_BUILDABLE`): (a) military units by CS-140; (b) `bld.ancient_walls`, `bld.medieval_walls`, `bld.renaissance_walls` (units-combat.md); (c) one district of its type's district (table 3.1) and that district's non-unique buildings (DIST rules). The `chooseProduction` blocker applies; choices are ai.md's.
- **CS-130** **Self-improving tiles** (no Builders). In step 15, each territory tile with a resource and no improvement, district or wonder gets the resource's improvement (tiles-improvements.md table 3.4) when the city-state knows its unlock tech and, for a strategic resource, its reveal tech; a feature the improvement cannot coexist with is removed first without yield; `ImprovementBuilt` is emitted. In the same step each pillaged improvement in its territory with no unit at war with it within distance 1 is repaired. CS-080 applies this at creation.
- **CS-140** **Units and cap.** A city-state trains only classes melee, anti-cavalry and ranged, each only the latest type of its units-combat.md table 3.4 line whose tech it knows; no resources, no upkeep (UNIT-960). Cap `CS_UNIT_CAP[world eraIndex]` (table 3.3): while it owns that many military units, a queued military unit cannot complete (blocked, CITY-670). Units lent by a levy do not count while lent; units above the cap are never removed.
- **CS-150** **Free upgrades.** In step 15 each military unit it owns with a UNIT-880 target under CS-020 (resources ignored) upgrades at no cost (UNIT-910, `gold` 0).
- **CS-160** **Restrictions** on units a city-state owns: a move may not end farther than `CS_LEASH` from its territory (`ERR_CS_UNIT_LEASH`); they never embark, enter an `imp.barbarian_camp` tile, pillage or capture a city (UNIT-740 does not apply) (`ERR_CS_UNIT_FORBIDDEN`), and gain no XP (UNIT-810 to UNIT-830 skip them).
- **CS-170** A city-state never founds cities, sends traders, missionaries or envoys, proposes, declares war or makes peace on its own; its wars follow CS-800. It issues only unit commands, `SetQueue`, `CityStrike`, `SetAIMemory` and `EndTurn`.

### 2.3 Meeting

- **CS-200** A living major **meets** a living city-state the first time a tile of its territory or a tile holding one of its units is in the major's visible set (MAP-940): checked in the reaction to each `TilesRevealed` of a major and, for unmet pairs, at the start of step 15. `CityStateMet {cityState, civ, first}` is emitted; diplomacy.md sets the pair's `met`; the Writing eureka listens (technology.md table 3.4).
- **CS-210** **First meet.** If `firstMet` is null it becomes the meeting major, `first` is true and that major gets `CS_FIRST_MEET_ENVOYS` envoy placed (CS-330). Within one step-15 scan, lower `CivId` meets first.
- **CS-220** On meeting, the major's quest slot is filled by CS-620 (CS-610).

### 2.4 Influence and envoys

- **CS-300** **Influence.** In step 15 each living major adds to `influence[civ].points` (tenths) `sum + floor(sum x p / 100)`, with `sum = CS_INFLUENCE_BY_ERA[civ eraIndex] x 10` plus `influence.flat` effects and `p` the sum of `influence.pct` effects (Consulates, culture-policies.md; difficulty, victory-flow.md). `Breakdown`: `BD_INFLUENCE_BASE`, one part per effect, the percentage part. With no city-states in the game, nothing accrues.
- **CS-310** Then, while `points >= CS_ENVOY_COST x 10`: subtract it and add 1 to `unspent`. If any were earned, one `EnvoysEarned {civ, count, source: 'influence'}` is emitted.
- **CS-320** **Era envoys:** on `CivEraEntered` with era index at least 1, `CS_ERA_ENVOYS` unspent (`EnvoysEarned`, `era`).
- **CS-330** **Placed envoys.** First meet, quest rewards and liberation place `n` envoys directly: `envoys[civ] += n`, then `EnvoysEarned {source}`, `EnvoysSent {civ, cityState, count: n}`, then CS-510. A one-shot `grant {what: 'envoys', count: n}` (great-people.md) adds `n` unspent (`EnvoysEarned`, `greatPerson`).
- **CS-340** **`SendEnvoy {cityState, count}`** is valid when `civ` is a major (`ERR_CS_NOT_MAJOR`), `cityState` a living city-state (`ERR_CS_NOT_CITY_STATE`) it has met (`ERR_CS_NOT_MET`), they are not at war (`ERR_CS_AT_WAR`) and `1 <= count <= unspent` (`ERR_CS_NOT_ENOUGH_ENVOYS`). Effect: `unspent -= count`, `envoys[civ] += count`, `EnvoysSent`, CS-510.
- **CS-350** Envoys cannot be withdrawn, moved, traded or bought; nothing converts gold, faith or other resources into influence or envoys beyond CS-300 and CS-330. Unspent envoys never expire and never block the end of turn.
- **CS-360** **Removal** (to 0, no refund, then CS-510): a major's envoys at a city-state when it declares war on it (CS-810); every major's when it is conquered (CS-900). An eliminated major loses envoys, unspent envoys, influence and quest slots (`_check-completeness.md` G1).

### 2.5 Envoy bonuses

- **CS-400** Major M gets the envoy bonuses of city-state S while S is living, M has met S and they are not at war: with `e = envoys[M]`, each tier `i` with `e >= CS_TIER_ENVOYS[i]` (1, 3, 6).
- **CS-410** Tier 1 gives the type's amount (table 3.1) to M's capital; tiers 2 and 3 each give it to every city of M with a completed, unpillaged district of the type's district (uniques count as the type they replace, REG-110). Amount: `CS_TIER_YIELD` of the type's yield, `CS_TIER_GOLD` gold for Trade. Militaristic production applies only while the city's `queue[0]` is of class `unitLand` or `unitNaval` (cities.md table 3.16); Industrial production is unconditional. Bonuses of several city-states stack.
- **CS-420** The `citystates` effect provider (ARCH-460) supplies each tier as a `yield.flat` effect, scope `thisCity`, source kind `cityState` (`id` the `cs.*` ID, `civ` the city-state), so it is a CITY-540 flat addition labelled "{city-state} ({n} envoys)".

### 2.6 Suzerainty

- **CS-500** **Computation** for living S: `max` = highest `envoys` among living majors. Below `CS_SUZERAIN_MIN_ENVOYS`: no suzerain. Otherwise the current suzerain stays if it has `max` (the incumbent keeps ties); else a single major with `max` becomes suzerain; else none.
- **CS-510** It runs after every change to an `envoys` entry or a major's `alive`, and per living city-state in step 15. A different result sets `suzerain` and emits `SuzerainChanged {cityState, from, to}`.
- **CS-520** The suzerain Z of S also gets: (a) S's unique bonus (table 3.2, effect provider, source kind `cityState`); (b) S's resources (CS-530); (c) a `territory` vision grant from S (MAP-940); (d) S in its wars (CS-800); (e) the levy (CS-700).
- **CS-530** **Resources:** Z gets one copy of each luxury type, and one source per tile of each strategic resource, for which S has a tile that is a source under TILE-430 read with CS-020 visibility; a strategic copy counts only if Z has revealed the resource (TECH-510). They reach Z as `resource.copy` effects (TILE-450, CITY-450, UNIT-920).
- **CS-540** On `SuzerainChanged`, CS-520's effects follow the new suzerain from the next read; diplomacy.md reconciles wars (CS-820); quests, envoys and an active levy are unchanged; eras-ages.md awards `moment.first_suzerain`.

### 2.7 Quests

- **CS-600** Each pair of a living city-state S and a living major M that has met it has one slot `quests[M]` holding at most one `Quest {kind, target, issued}`; several majors may hold the same kind.
- **CS-610** **Issue times:** an empty slot is filled by CS-620 (a) on meeting, (b) on M's `CivEraEntered`, (c) in step 15 once `turn >= questEmptied[M] + CS_QUEST_REFILL_TURNS`. If it cannot be filled (M and S at war, or no eligible kind), `questEmptied[M]` = current turn.
- **CS-620** **Choice:** eligible kinds are table 3.4 rows whose condition holds, weighted `CS_QUEST_WEIGHT_PREFERRED` for S's type's preferred kind (table 3.1), else `CS_QUEST_WEIGHT_OTHER`. `r = rng.int(0, W - 1)` from the stored `cityStates` stream selects by cumulative weight in table 3.4 order; a uniform target choice among `n` sorted candidates uses `rng.int(0, n - 1)` from the same stream. `QuestIssued {cityState, civ, quest}` is emitted.
- **CS-630** **Completion:** the row's completion event for M and the target, emitted after the quest was issued, while M and S are at peace: `QuestCompleted`, the slot empties, `questEmptied[M]` = current turn, and `CS_QUEST_ENVOYS` envoy is placed for M at S (CS-330, `quest`).
- **CS-640** **Ending** (`QuestEnded {cause}`, slot empties, `questEmptied[M]` = turn): `war` when M and S become at war; `impossible` by the row's rule or when S is conquered; `otherCompleted` by the row's rule; `expired` in step 15 when `turn >= issued + CS_QUEST_MAX_TURNS`. An eliminated major's slots are deleted silently.

### 2.8 Levying the military

- **CS-700** **`LevyMilitary {cityState}`** (in turn) is valid when `civ` is the living city-state's suzerain (`ERR_CS_LEVY_NOT_SUZERAIN`), no levy of it is active and `turn >= levyReadyTurn` (`ERR_CS_LEVY_UNAVAILABLE`), it owns a military unit (`ERR_CS_LEVY_NO_UNITS`) and `civ` holds the price (`ERR_CS_LEVY_GOLD`).
- **CS-710** **Price** (whole gold): `max(CS_LEVY_MIN_GOLD, floor(sum x CS_LEVY_GOLD_PCT / 100))`, `sum` = production costs (units-combat.md table 3.1, before `cost.pct`) of its military units; `levyPrice` returns a `Breakdown` with one part per unit.
- **CS-720** **Effects:** price paid; each of its military units changes owner to `civ` (engine `transferUnit`) keeping HP, moves, XP and promotions, order cleared; a unit on the City Center is expelled to the nearest free legal tile (`UnitMoved`, `expelled`); `UnitCreated {cause: 'levy'}` per unit (as UNIT-910 does for upgrades); `levy = {by, until: turn + CS_LEVY_TURNS, units}`; `LevyStarted {cityState, civ, units, gold, until}`.
- **CS-730** Levied units follow every rule for the levier's units except: no upkeep (UNIT-100), no resource slot (UNIT-940), `UpgradeUnit` and `DisbandUnit` refused (`ERR_CS_LEVIED_UNIT`). Losing suzerainty does not end a levy.
- **CS-740** **End:** (a) step 15 when `turn >= until` (`expired`); (b) at once when levier and city-state become at war (`war`); (c) the levier's elimination (`eliminated`; the units go with it). On (a) and (b) each surviving levied unit returns to the city-state and, if outside its territory, moves to the nearest free legal territory tile, else within distance 3 of its City Center (`UnitMoved`, `expelled`); with none, or if the city-state is not living, it is removed (`UnitRemoved`, `expired`). Then `levy` = null, `levyReadyTurn = turn + CS_LEVY_COOLDOWN`, `LevyEnded {cityState, civ, units, cause}`.

### 2.9 War, peace and diplomacy

- **CS-800** **War state.** Living S with suzerain Z is at war with exactly the majors in `directWars` and every living major M other than Z at war with Z; at peace with all others. diplomacy.md enforces this through `selectors.citystates.warTargets(state, S)` whenever a war or peace involving Z starts or ends, on `SuzerainChanged`, and on CS-810 and CS-830, listing S as a joined party in its war and peace events.
- **CS-810** **War on a city-state** (`DeclareWar {target: S}`, diplomacy.md) is refused for S's suzerain (`ERR_CS_WAR_SUZERAIN`). On success the declarer joins `directWars`, its envoys at S become 0 and its quest there ends (`war`); grievances and the suzerain's justified casus belli are diplomacy.md's.
- **CS-820** When S's suzerain changes, S leaves wars it had only through the old one and joins the new one's (CS-800); `directWars` is unchanged.
- **CS-830** **Peace.** `Propose {to: S, terms: {kind: 'peace', give: [], take: []}}` from M is accepted (ARCH-410) when M is in `directWars`, the war has lasted at least diplomacy.md's minimum war length, M is not at war with S's suzerain, and `lastCombat[M]` is absent or `turn - lastCombat[M] >= CS_PEACE_QUIET_TURNS`; otherwise rejected with reason `CS_PEACE_TOO_SOON`, `CS_PEACE_SUZERAIN_WAR` or `CS_PEACE_RECENT_COMBAT` (first failing, in that order). On acceptance M leaves `directWars` and diplomacy.md makes peace (treaty included). Wars S has only through Z end only with Z's.
- **CS-840** Every other proposal to a city-state is refused at validation (`ERR_CS_PROPOSAL_KIND`). City-states have no attitude, deals or treaties other than peace treaties.
- **CS-850** `lastCombat[M]` = current turn after each `CombatResolved` between S (a unit or its city) and M.

### 2.10 Conquest, liberation and elimination

- **CS-900** **Conquest.** On `CityTransferred` of S's city with `how = 'captured'`: `city` and `suzerain` become null (`SuzerainChanged` if it was set); every envoy count becomes 0; every quest ends (`impossible`); `directWars` and `lastCombat` are cleared; S's remaining units are removed (`UnitRemoved`, `eliminated`); an active levy runs on and ends by CS-740. victory-flow.md marks S not alive (ARCH section 5); it takes no turns and never counts for domination (ruling A14).
- **CS-910** A city founded by a city-state cannot be razed (CITY-830, ruling B2); taken from the city-state it is kept automatically, taken from a third party it may be liberated (cities.md table 3.15). Its district becomes an ordinary district of the owner.
- **CS-920** **Liberation.** On `CityTransferred` to the founding city-state with `how = 'liberated'` (CITY-880): victory-flow.md sets it alive; `city` is set; the liberator gets `CS_LIBERATION_ENVOYS[civ eraIndex]` envoys placed (CS-330, `liberation`) and becomes suzerain; diplomacy.md sets all its pairs to peace, then applies CS-800; one unit of its CS-140 melee type is placed (UNIT-080, cause `spawned`); every met major at peace with it gets a quest by CS-620 in ascending `CivId`.

### 2.11 Round step and state

- **CS-950** Step 15 (`cityStates`) order: (1) meeting scan, majors then city-states in ascending `CivId` (CS-200); (2) influence and envoys per living major (CS-300, CS-310); (3) per living city-state in ascending `CivId`: quest expiry, quest refill per major in ascending `CivId`, levy expiry, free upgrades by unit ID, improvements and repairs by `TileIndex`, suzerain recomputation.
- **CS-960** **State** (`CityStatesSlice`, with table 3.6's additions): per city-state `type`, `city`, `envoys`, `suzerain`, `quests`, `firstMet`, `questEmptied: Record<CivId, Turn>`, `directWars: CivId[]` (sorted), `lastCombat: Record<CivId, Turn>`, `levy: {by, until, units} | null`, `levyReadyTurn` (initially 0; the records empty, the others null); per major `influence[civ] = {points: 0, unspent: 0}`. Stats counters (ARCH-330): `citystates.great_people_recruited` (+1 per `GreatPersonRecruited`, any method) and `citystates.quests_completed`.

## 3. Data tables

### 3.1 City-state types

| Type (`CityStateDef.type`) | District (bonus and build) | Per-tier amount (CS-410) | Preferred quest | Colour key, glyph (art-audio.md) |
|---|---|---|---|---|
| `scientific` | `dist.campus` | +2 science | `quest.eureka` | blue, flask |
| `cultural` | `dist.theater_square` | +2 culture | `quest.great_person` | purple, lyre |
| `religious` | `dist.holy_site` | +2 faith | `quest.convert` | white, temple |
| `trade` | `dist.commercial_hub` | +4 gold | `quest.trade_route` | yellow, coins |
| `militaristic` | `dist.encampment` | +2 production toward military units | `quest.clear_camp` | red, crossed swords |
| `industrial` | `dist.industrial_zone` | +2 production | `quest.district` | orange, gear |

Example: 6 envoys at Geneva and a Campus in 4 cities including the capital give +2 (tier 1) + 4 x 2 (tier 2) + 4 x 2 (tier 3) = +18 science.

### 3.2 Roster (`city-states.json`)

| ID | Type | Suzerain bonus | Effects (scope; conditions) |
|---|---|---|---|
| `cs.geneva` | scientific | +10% science in all cities while at war with no major | `yield.pct {science, GENEVA_SCIENCE_PCT}` (allCities; `civ.noMajorWar`) |
| `cs.antananarivo` | cultural | +3% culture in all cities per great person ever recruited, max +30% | `yield.pctPerCount {culture, each: ANTANANARIVO_PCT_PER_GP, max: ANTANANARIVO_MAX_PCT, count: greatPeopleRecruited}` (allCities) |
| `cs.jerusalem` | religious | City Center buildings (walls included) and Encampment buildings may be bought with faith | `purchase.allow {districts: [dist.city_center, dist.encampment], currency: faith}` (allCities; price CITY-710) |
| `cs.zanzibar` | trade | Cinnamon and Cloves, two extra luxury types | `resource.copy {res.cinnamon, 1}`, `resource.copy {res.cloves, 1}` (civ) |
| `cs.mogadishu` | trade | Traders cannot be plundered; +2 gold per international route | `tradeRoute.plunderImmune` (civ); `tradeRoute.yield {international, gold, MOGADISHU_ROUTE_GOLD}` (civ, origin city) |
| `cs.kabul` | militaristic | Double XP from combats your units start | `xp.pct {KABUL_XP_PCT}` (units; `combat.role {is: attack}`) |
| `cs.brussels` | industrial | +15% production toward wonders | `production.pct {wonder, BRUSSELS_WONDER_PCT}` (allCities) |
| `cs.auckland` | industrial | +1 production on Coast tiles, +1 more in the Industrial era | `yield.flat {production, AUCKLAND_COAST_PRODUCTION}` (own tiles; `tile.terrain {ter.coast}`), and a second such effect with `civ.eraAtLeast {era.industrial}` |

### 3.3 Per-era values

| eraIndex | 0 | 1 | 2 | 3 | 4 | 5 | Era used |
|---|---|---|---|---|---|---|---|
| `CS_INFLUENCE_BY_ERA` (points per turn) | 2 | 2 | 3 | 3 | 4 | 4 | major's civ era |
| `CS_UNIT_CAP` (military units) | 2 | 3 | 3 | 3 | 4 | 4 | world era |
| `CS_LIBERATION_ENVOYS` | 3 | 3 | 3 | 6 | 6 | 6 | liberator's civ era |

### 3.4 Quest kinds (`quest.*`, REG-070 kind created here)

| ID | Text | Eligible when (M, S) | Target | Completes on | Ends otherwise |
|---|---|---|---|---|---|
| `quest.trade_route` | Send a trade route to {S}. | M knows `tech.the_wheel`; no active route of M to S's city | null | `TradeRouteStarted` of M to S's city | expiry only |
| `quest.clear_camp` | Destroy the barbarian camp near {S}. | an `imp.barbarian_camp` within `CS_QUEST_CAMP_RADIUS` of S's City Center; the tile is revealed to M on issue (`revealTiles`) | nearest such tile (distance, then `TileIndex`), decimal string | `CampDestroyed` at the target by M | `otherCompleted`: `CampDestroyed` there by another civilization; `impossible`: the camp vanishes otherwise |
| `quest.eureka` | Trigger the eureka for {tech}. | M has a tech with a eureka (TECH-400), not known, not boosted, prerequisites known | uniform; sorted by column, row | `EurekaTriggered` of M for the target (any cause) | `impossible`: M learns the target unboosted |
| `quest.district` | Build a {district}. | M knows the unlock of a specialty district type (ERA-060) and owns fewer of it than cities | S's type district if eligible, else uniform in registry order | `DistrictCompleted` of the type (uniques count) in M's city | expiry only |
| `quest.great_person` | Recruit a {class}. | M has a completed district of the class's "Points from" district (REG 3.14); Great Prophet excluded | the class matching S's type (Scientist, Artist, none, Merchant, General, Engineer in table 3.1 order) if eligible, else uniform in registry order | `GreatPersonRecruited` of M of that class (any method) | expiry only |
| `quest.convert` | Convert {S} to your religion. | M founded a religion; S's majority is not it | M's religion | `CityConverted` of S's city to it | expiry only |

### 3.5 Effect and condition kinds defined here

| Kind | Parameters | Applied by |
|---|---|---|
| `influence.flat`, `influence.pct` | amount (tenths per turn) or pct; scope `civ` | CS-300 (Consulates, difficulty) |
| `resource.copy` | resource, count; scope `civ` | TILE-450, CITY-450, UNIT-920 |
| `yield.pctPerCount` | yield, each (percent), max (0 = none), count: `greatPeopleRecruited` (CS-960 counter) or `suzerainties` | cities.md percentage step; also Greece (civilizations.md) |
| `yield.perCityState` (named by culture-policies.md) | yield, amount, minEnvoys; counts living, met city-states not at war with the civ where it has at least `minEnvoys` | cities.md via `countCityStates` |
| `grant {what: 'envoys', count}` | one-shot | CS-330 |
| Conditions `civ.noMajorWar`; `civ.eraAtLeast {era}`; `city.producing {classes}`; `tile.terrain {terrain}` | — | no war with a living major; civ era at least `era`; `queue[0]` of a listed class; tile of that terrain |

ARCH 3.8's `envoy.flat` family is realised as `influence.flat`, `influence.pct` and the envoy `grant`.

### 3.6 Commands, events, selectors, refusals and contract additions

| Kind | Items |
|---|---|
| Commands | `SendEnvoy {cityState, count}`; `LevyMilitary {cityState}` (new) |
| Events | `CityStateMet`, `EnvoysEarned`, `EnvoysSent`, `SuzerainChanged`, `QuestIssued`, `QuestCompleted`, `QuestEnded` (cause adds `expired`), `LevyStarted {cityState, civ, units, gold, until}` (new), `LevyEnded {cityState, civ, units, cause: 'expired' \| 'war' \| 'eliminated'}` (new) |
| Step; blockers; acceptance | step 15 (CS-950); no blocker; peace proposals to city-states (CS-830) |
| Selectors | `influenceRate`, `turnsToNextEnvoy`, `envoyTiers`, `suzerainOf`, `suzerainMargin`, `bonusesFor`, `levyPrice`, `questFor`, `knowsTech` (CS-020), `warTargets`, `isLevied`, `countCityStates(civ, minEnvoys, suzerainOnly)`, `unitCap`, `peaceAnswer` |
| Refusals | `ERR_CS_NOT_MAJOR`, `_NOT_CITY_STATE`, `_NOT_MET`, `_AT_WAR`, `_NOT_ENOUGH_ENVOYS`, `_LEVY_NOT_SUZERAIN`, `_LEVY_UNAVAILABLE`, `_LEVY_NO_UNITS`, `_LEVY_GOLD`, `_LEVIED_UNIT`, `_UNIT_LEASH`, `_UNIT_FORBIDDEN`, `_WAR_SUZERAIN`, `_PROPOSAL_KIND` |
| ARCH contract additions | 3.6 `CityStateRecord`: `questEmptied`, `directWars`, `lastCombat`, `levy`, `levyReadyTurn`; 3.9 `LevyMilitary`; 3.10 `LevyStarted`, `LevyEnded`, `QuestEnded` cause `expired`; 3.12 setup sub-key `'citystates'` |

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
| `CS_QUEST_CAMP_RADIUS` | 5 | tiles | 4 to 6 | Civ VI |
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

- **No city-states:** step 15 does nothing; envoy UI hidden; `influence.pct` effects idle.
- **Two challengers tie, no incumbent:** no suzerain until one has strictly more.
- **Suzerain eliminated:** its envoys vanish; CS-510 may pick a major that was at war with S through the old suzerain; CS-800 then recomputes wars from the new one.
- **Envoys during a war through the suzerain:** sending is refused; placed envoys stay and bonuses pause (CS-400). A first meeting during such a war still places the first-meet envoy; no quest until peace.
- **Levy and a suzerainty change:** the levier keeps the units until `until`; the new suzerain cannot levy before the levy ends and the cooldown passes. City-state conquered during a levy: the levy runs on, then its units are removed.
- **Over-cap city-state after a levy returns:** keeps all units, trains none until below the cap.
- **Strategic resource before half the majors know its reveal tech:** not improved, so no source for the suzerain.
- **Camp of a `clear_camp` quest destroyed by a Free City unit:** `otherCompleted`.
- **Liberator at war with the conqueror:** the revived city-state joins that war at once (CS-800).
- **Barbarian sack of a city-state's city** (world.md): HP and population losses only; it stays alive.
- **A city-state's last unit dies:** it trains new ones; the walled city still strikes.

## 6. Interactions

| Document | What this document reads or supplies |
|---|---|
| architecture.md | `citystates` (order 180), slice and table 3.6 additions, step 15, stored `cityStates` stream, keyed `setup` sub-key, ARCH-410 acceptance, source kind `cityState`, `transferUnit`, `createUnit`, `removeUnit`, section 5 (city-state loses its city) |
| map.md | `cityStateSites` (MAP-130, MAP-630 to MAP-650), luxury near each site (MAP-750), vision grant (MAP-940), counts (MAP-110) |
| cities.md | founding (CITY-030, CITY-110, CITY-910), claims, blocking (CITY-670: CS-140's cap is a "cannot complete now" case), CITY-790, luxuries from suzerainty (CITY-450), faith purchase (CITY-710), raze and liberation (CITY-830 to CITY-880, table 3.15); applies `yield.perCityState`, `yield.pctPerCount`, condition `city.producing` |
| units-combat.md | unit choice and city strength (UNIT-630, UNIT-640), walls (UNIT-650), free upgrades (UNIT-880, UNIT-910), no upkeep or resources (UNIT-960), expulsion, Kabul `xp.pct`, no XP for city-state units, levied-unit exemptions (CS-730), suzerain sources (UNIT-920), open tiles (UNIT-190) |
| tiles-improvements.md | improvement validity and `ImprovementBuilt` (CS-130); `resource.copy` in TILE-450; Auckland tile effect |
| districts-buildings-wonders.md | district build and cost by world era (DIST-020); envoy bonuses per district (DIST-440); pillaged districts give none (DIST-680) |
| technology.md, eras-ages.md | Writing eureka on `CityStateMet`; `CivEraEntered`; row "Every era" of technology.md table 3.7; `moment.first_suzerain` (row 22) |
| culture-policies.md, civilizations.md | Consulates (`influence.pct`, `yield.perCityState`); Greece (`yield.pctPerCount`, `suzerainties`); civilization city lists exclude table 3.2 names |
| religion.md | pressure on city-states (REL-980); `quest.convert`; Jerusalem purchases |
| loyalty.md | no loyalty or pressure for city-state cities (LOY-010, LOY-100); its table 3.1 row for a city captured by a city-state never occurs (CS-160) |
| trade.md, great-people.md, world.md | international routes to city-states, Mogadishu effects, `TradeRouteStarted`; envoy grants and `GreatPersonRecruited`; camps, `CampDestroyed`, sacking |
| diplomacy.md | pairs and `met`; war and peace application (CS-800 to CS-840); minimum war length; peace treaties; grievances; war preview listing joining city-states |
| victory-flow.md, ai.md | `alive` on conquest and revival; no domination count; AI difficulty `influence.pct` equal to its other yield bonus; ai.md section 8 |

## 7. Player-facing information

Screens are ui-ux.md's; every number is a `Breakdown` or selector value.

- **Top bar:** influence `points / CS_ENVOY_COST`, `+rate` (era base, effects, percentage), "Next envoy in N turns" (`ceil((CS_ENVOY_COST x 10 - points) / rate)`), and an unspent-envoy badge opening the City-states screen.
- **City-states screen** (met city-states): name, type glyph and colour, suzerain, envoys of every major ("Unmet civilization" for majors the viewer has not met), each major's banked envoys, the margin ("Suzerain by 2", "1 more envoy to tie"), tiers with the next tier's gain ("3 envoys: +2 science in 4 cities = +8"), the unique bonus with its current value ("+18% now"), the viewer's quest and turns left (`issued + CS_QUEST_MAX_TURNS - turn`), war status, "+1" and "+N" buttons, and "Levy military" with price breakdown, duration, cooldown or refusal reason.
- **Tooltips:** "Geneva (6 envoys): +2" in city science; "Brussels (suzerain): +15%".
- **Map:** banner with type glyph and suzerain colour; territory in the type colour; the quest camp marked for holders.
- **Notifications** (grouped per turn): met (with first-meet envoy), envoys earned, quest issued, completed or ended, suzerainty gained or lost, a rival becomes suzerain of a met city-state, "a rival is 1 envoy behind you at {S}", levy started or ended, city-states joined a war (one entry), conquered or liberated.

## 8. AI hooks

Logic in ai.md, through table 3.6's selectors:

- **Envoys:** target and banking (trade report 3.5: first-envoy and tier values, flips, victory-focus weights, one envoy banked on King and Emperor).
- **Quests:** which to pursue within a cost limit.
- **Levy:** when a suzerain levies (at war or planning an operation, with gold to spare).
- **War and peace:** majors never declare war on a city-state and fight one only through its suzerain (trade report 3.5 rule 5); peace proposals once CS-830 would accept.
- **Capture:** liberate a city-state where it holds an envoy (cities.md section 8).
- **City-state AI** (rulings section C): defend within `CS_LEASH`, fight the suzerain's enemies there, build walls, its district and units to the cap, city strikes.

## 9. Test scenarios

1. **Selection (CS-060).** Given draws 2, 4, 0, 1, 0 (shuffle), 0, 1, 0, 0, 0, 0 (picks) and 0 (rest), when selecting, then `types` = [industrial, trade, cultural, scientific, militaristic, religious], picks = [`cs.brussels`, `cs.mogadishu`, `cs.antananarivo`, `cs.geneva`, `cs.kabul`, `cs.jerusalem`], `rest` = [`cs.auckland`, `cs.zanzibar`]; `k` = 3 gives the first three picks, `k` = 7 adds `cs.auckland`.
2. **Founding (CS-080).** Given site tile 500 with unowned grassland around and Silk at distance 2, when the game is created, then the city-state owns 8 tiles (centre, 6 neighbours, the Silk tile), has Ancient Walls with `wallHp` 75, a Warrior, an Archer, population 1, no Palace, and no event is emitted.
3. **Influence (CS-300, CS-310).** Given a Medieval major with 380 tenths and Consulates (+50%), when step 15 runs, then it gains `30 + floor(30 x 50 / 100) = 45`, earns 1 envoy, keeps 25 tenths, and one `EnvoysEarned {count: 1, source: 'influence'}` is emitted. An Ancient major without effects earns its first envoy in the step of turn 20.
4. **Tiers (CS-400 to CS-420).** Given A with 3 envoys at Geneva and Campuses in its capital and in city X (X's pillaged), then the capital gets +2 (tier 1) and +2 (tier 2) as two "Geneva (3 envoys)" parts and X gets nothing; at 6 envoys the capital gets +6.
5. **Militaristic condition.** Given A with 1 envoy at Kabul and a Swordsman in the capital's `queue[0]`, then its production has a +2 Kabul part; after switching to a Library, the part is gone at the next yields step.
6. **Incumbent (CS-500).** Given Geneva with A 3, B 2, suzerain A, when B sends 1, then A stays suzerain and no event is emitted; when B sends another, `SuzerainChanged {from: A, to: B}` is emitted and A's +10% science and vision pass to B. With A 3, B 3 and no suzerain before, there is none.
7. **First meet and quest (CS-210, CS-620).** Given A (no techs) reveals a tile of Kabul's territory on turn 6, nobody has met Kabul, and a camp is 4 tiles from Kabul, then `CityStateMet {first: true}`, A has 1 envoy there, and the eligible kinds are `quest.clear_camp` (weight 2) and `quest.eureka` (weight 1: Sailing, Astrology); with `r` = 1 the quest is `clear_camp` targeting the camp tile, which becomes revealed to A.
8. **Quest completion (CS-630, CS-640).** Given A and B both hold `quest.clear_camp` at Kabul for tile 812, when A's unit destroys that camp on turn 30, then A completes, gets 1 envoy placed (`EnvoysEarned {quest}`, `EnvoysSent`), B's quest ends `otherCompleted`, and both slots refill in the step of turn 45 if a kind is eligible.
9. **Levy (CS-700 to CS-740).** Given A suzerain of Kabul (Swordsman 70, Archer 50) with 150 gold, when A levies on turn 40, then A pays 120, both units are A's (`UnitCreated {levy}`), the one on the City Center is expelled to a free neighbour, `until` = 52, and A's upkeep is unchanged. B becoming suzerain on turn 45 changes nothing; on turn 52 the units return to Kabul's territory (`LevyEnded {expired}`); levies are refused until turn 62.
10. **Joining wars (CS-800, CS-820).** Given A suzerain of Geneva, B suzerain of Brussels, all at peace, when A declares war on B, then Geneva is at war with B and Brussels with A (both in `WarDeclared.joined`) and Geneva and Brussels stay at peace. Given A at war with C and suzerain of Geneva, when B (at peace with all) becomes Geneva's suzerain, Geneva makes peace with C.
11. **War on and peace with a city-state (CS-810, CS-830).** Given B with 4 envoys at Geneva (suzerain A): A declaring war on Geneva is refused (`ERR_CS_WAR_SUZERAIN`); B declares war on turn 50, so B's envoys there are 0 and its quest ends `war`. B's peace proposal is rejected on turn 52 (`CS_PEACE_TOO_SOON`, minimum 5 turns); A declares war on B on turn 56; B's proposal on turn 58 is rejected (`CS_PEACE_SUZERAIN_WAR`); A and B make peace on turn 70; with the last combat with Geneva on turn 69, B's proposal is rejected on turn 71 (`CS_PEACE_RECENT_COMBAT`) and accepted on turn 72.
12. **Conquest and liberation (CS-900, CS-920).** Given B captures Geneva's city (A suzerain with 5 envoys), then no raze option is offered, the city is kept automatically, Geneva is not alive, every envoy count is 0 and `SuzerainChanged {to: null}` is emitted. Given A, in the Renaissance era, retakes the city from B and liberates it, with both majors knowing Gunpowder but not Rifling, then Geneva is alive, A has 6 envoys and is suzerain, Geneva is at war with B, and a Musketman is placed at the city.
13. **Restrictions and upgrades (CS-020, CS-150, CS-160).** Given a city-state Warrior at distance 3 from its territory, a move one tile farther is refused (`ERR_CS_UNIT_LEASH`); moving onto a camp tile or embarking is refused (`ERR_CS_UNIT_FORBIDDEN`). With 3 living majors of which 2 know Iron Working, step 15 turns each city-state Warrior into a Swordsman (`UnitUpgraded {gold: 0}`); with 1 of 3, nothing changes.
14. **Resources and Antananarivo (CS-530, table 3.2).** Given Zanzibar with an improved Silk tile and a mined Iron tile, and suzerain A without Bronze Working, then A's luxury types gain Silk, Cinnamon and Cloves and A gets no Iron; after A learns Bronze Working it gets 1 Iron source. Given A suzerain of Antananarivo with the counter at 7, A's cities show a +21% culture part; at 12, +30%.

## 10. Out of scope

- Civ V influence decay, gold and unit gifts, tribute and bullying, pledges to protect, Friend/Ally bands.
- Civ VI envoy sources tied to cut systems: civics and policy cards granting envoys, governor Amani, World Congress and favour, emergencies, suzerain-count wonders, unique city-state improvements; Civ VI's original Jerusalem and Valletta bonuses (Jerusalem carries Valletta's).
- City-states that settle, capture or raze cities, research, found religions, send traders or envoys, own ships, gain XP or promote; Maritime and Mercantile types; more than one city per city-state.
- Deals, attitude and treaties with city-states other than peace; razing city-states (ruling B2); an unspent-envoy blocker.

## 11. Derivation

- **Count and draw:** ruling B7, map.md limits, trade report 3.3's "no type repeated until all six are used"; pool of 8 per REG-300.
- **Envoy economy:** trade report 3.3 (Civ VI government influence rates x 0.4, flattened without governments; 40 points per envoy). `plan/research/_work/spec/city-states/envoy_pace.py` gives influence envoys on turns 20, 40, 60, 75, 89, 102, 114 and 15 by T200, plus 5 era envoys, for the science civ's eras (T43/66/87/110/133). With first-meet and quest envoys a major earns about 25 to 35, Civ VI's density of about 5 per city-state for 6. The economy check simulated a focused civ with its type's tier 1 from T20, tier 2 from T60 and tier 3 from T120; influence alone delivers envoys 1 and 3 on T20 and T60, and an era envoy plus one quest bring tier 2 about 10 turns earlier, inside the simulation's ±5 to ±8-turn noise.
- **Tiers:** Civ VI vanilla, district-based because our districts are Civ VI's. Industrial is unconditional because players rate the conditional Industrial and Militaristic bonuses poor; Militaristic keeps Civ VI's condition so Kabul serves armies instead of copying Industrial.
- **Suzerainty:** Civ VI's 3 envoys and "strictly most", except that the incumbent keeps ties (Civ VI's tie rule produced the flip-flops players complain about). Resources, vision and war-joining are Civ VI's.
- **Suzerain bonuses:** trade report 3.3's eight; Geneva 15% to 10% ("ripe for a nerf"); Antananarivo +3% per great person because fewer are recruited in 200 turns; Auckland on Coast only, as in the registry.
- **Quests:** the trade report's five kinds plus Civ VI's conversion quest, which gives religion a use without a religious victory. The 15-turn refill and 30-turn expiry answer "afterthought" while keeping about one quest per city-state per era per major.
- **Levy:** Civ VI (gold equal to the units' production cost; 30 turns x 0.4 = 12). Deviation: losing suzerainty does not recall the units. Cooldown and minimum price stop chain and near-free levies.
- **Defence:** walls and two units at start (trade report 3.3, Gathering Storm walls), cap 2/3/4, free upgrades in place of production, the 3-tile leash of rulings section C.
- **Liberation:** `_check-completeness.md` G2 (3 envoys, 6 from the Renaissance, suzerainty); the free unit prevents an instant recapture.
- **Peace:** Civ VI allows peace with city-states after a delay; the quiet-turn rule stops peace while besieging. Grievances stay in diplomacy.md (diplomacy report 3.4).

## 12. Tuning notes

- **Watch:** envoys per major per game (25 to 35) and the quest share (20 to 40%); share of city-states with a suzerain at T60, T120, T180 (40 to 70%, 60 to 90%, 70 to 100%); games where one civ holds over 60% of city-states (alarm above 25%); quest completion by kind; levies per game; city-states conquered per game (at most 1 on Prince); suzerain flips per city-state per 100 turns (alarm above 4).
- **Pacing:** Geneva's +10% science and Antananarivo's up to +30% culture were not in the economy simulation; check that their suzerains' median science and culture wins stay at or after T160, else lower `ANTANANARIVO_MAX_PCT` to 20, then `GENEVA_SCIENCE_PCT` to 5.
- **Move first:** `CS_ENVOY_COST` (to 50 if one civ routinely holds every city-state, trade report section 4), then `CS_QUEST_REFILL_TURNS`, then `CS_ERA_ENVOYS`. If city-states fall too often, raise `CS_UNIT_CAP` by 1 before touching walls; if levies dominate wars, raise `CS_LEVY_GOLD_PCT` to 150.
