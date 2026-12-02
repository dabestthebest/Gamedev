# AI opponents (AI)

The computer players: the planner for AI major civilizations, the planners for city-states, the Free Cities civilization and the barbarians, and the shared automation that moves the human's automated Builders, Traders and explorers. The AI uses the same rules and the same commands as the human (architecture.md ARCH-340, ARCH-540); the only differences are the difficulty bonuses (canonical ruling B5, victory-flow.md). Content IDs are from `content-registry.md`; code names (`planCivTurn`, `planAutomation`, `AIMemory`, `AIOperation`, `SetAIMemory`, `ai/view.ts`, `AIDebugInfo`) are from architecture.md. Rule mechanics are cited, never restated, and other documents' constants are used by name, never copied (section 4, "Read elsewhere"). "R-x n" means section n of `plan/research/x.md`, with R-dip = diplomacy, R-lun = late-units-naval, R-pol = policies-civs, R-rel = religion, R-trade = trade-citystates-wonders.

## 1. Purpose and player experience

The AI keeps a 200-turn game contested to the end: rivals that expand sensibly, plan cities, fight coherent wars, make and break friendships for readable reasons, chase their own victory and react when someone nears one, within 2 seconds of AI time per round. It is "a fun one, not a clever one" (Meier): competent, legible, never reading hidden information.

| Player complaint | Answer |
|---|---|
| Attacks "a unit or two at a time", "catapults sent ahead unsupported", 0-HP cities left untaken (R-ai 2, R-combat 2) | Operations with a fixed template (2+ siege), a gather stage and a simulated launch (AI-490 to AI-530); melee always takes a 0-HP city (AI-580) |
| AIs declare war "and did not move a single unit"; allies idle (R-ai 2, R-dip 2) | War only after gathering, with a predicted capture within 8 turns (AI-470, AI-510); allies and joint-war partners commit half their army (AI-540) |
| AI turns of 30 s to 4 min (R-player-feedback 1) | Work caps sized for 2 s per round (AI-070 to AI-090) |
| Opaque leaders "all crazy in the exact same way"; bonuses instead of brains; fog cheating (R-ai 2) | Six personalities shown as words (AI-100, civilizations.md CIV-970); stated reasons and a 3-turn troops warning (AI-460); same logic on every level (AI-920); fog-limited view (AI-040) |
| Forward settling, junk islands; "+0 or +1 districts" (R-ai 2, R-districts 2) | Site guards (AI-210); `planCity` plans whole layouts (AI-350) |
| Navies unused, embarked units "ignore visible threats" (R-lun 2) | Naval tiers 1 and 2 (AI-620 to AI-650) |
| Religious spam; dog-piles; offer spam; absurd peace demands (R-rel 2, R-dip 2) | Capped, targeted Missionaries (AI-730); limited victory denial (AI-850); throttles and war-score peace tiers (AI-800, AI-830) |
| Micromanagement and slog (R-player-feedback 2.1) | Player automation uses AI job logic (AI-380 to AI-410, AI-740); stalled wars end (AI-530, AI-830) |

## 2. Rules

### 2.1 Architecture and turn order

- **AI-010** `planCivTurn(state, civ, ctx, rng)` dispatches on the civilization's `kind` to the major planner (table 3.1), the city-state planner (AI-860), the Free Cities planner (AI-880) or the barbarian planner (AI-890). Each applies every command to the planning copy through `applyCommand` as it goes (ARCH-520) and ends with `SetAIMemory` (the complete record, ARCH-550) and `EndTurn {force: false}`.
- **AI-020** The major planner runs table 3.1's phases in order. A command refused by validation is logged (AI-950), never resent with the same payload that turn, and the phase moves to its next candidate.
- **AI-030** **Decision form.** Every decision takes the highest-scoring candidate of a finite list. Ties: registry table order of content IDs, then entity ID, then `TileIndex`, ascending. Scores may be floating point using only `+ - * /` and comparisons (ARCH-580). A "jittered" score is multiplied by `(100 + j) / 100`, `j = int(rng, -UTILITY_JITTER_PCT, UTILITY_JITTER_PCT)` from `rngFor(meta.setup.seed, 'ai', turn, civ)` (ARCH-540), drawn in scoring order.
- **AI-040** **Information.** AI code reads only through `ai/view.ts` (ARCH-540, ARCH-650): explored tiles, `seen` memory, visible units and cities, own data, and public facts (met civilizations' scores, total power (AI-170), victory progress and warnings (`victoryProgress`, VIC-670), era, known-tech count, treaties, the AI's own attitudes, war records, city loyalty (LOY-840), envoys and suzerains). Never others' treasuries, faith, queues, memory or unseen units, with two exceptions: (a) rules selectors that answer what a proposal would yield or cost may be called: diplomacy.md's `dealValue`, `dealSuggest`, `tradableItems` (including the counterpart's treasury, as the deal screen shows it to a human), `peaceSuggest`, `peaceTier`, `warScore`, `incomeScale`, `netIncome` and DIP-960's acceptance answer; they reveal only what the deal, peace and leader screens show a human; (b) AI-850 reads other AIs' `numbers.denialTarget` to enforce ruling B11's limit on victory denial, the only read of another civilization's memory. A **known camp** is a tile in the civilization's visible set that holds a camp, or a fogged tile whose `Civ.seen` snapshot shows a camp (map.md table 3.12), read through `ai/view.ts`; a major's planner never reads `world.camps` or `world.homes`, which only the barbarian planner reads (AI-890 to AI-910), because world.md creates camps on tiles outside every visible set (map.md MAP-870), explored ones included.
- **AI-050** **Memory.** Everything kept between turns is `state.ai[civ]`; `timers` and `numbers` use only the keys of table 3.17, as safe integers (scores x10, floored); an absent key means none. `motivation` and `plannedWar` are refreshed every turn because diplomacy.md's acceptance rules read them (ARCH-410). Entries for lost cities and dead units are dropped in the same `SetAIMemory`.
- **AI-060** **Blockers.** Before `EndTurn` the planner resolves every Table 3.11b blocker that applies (`EndTurn {force: false}` is refused while any remains, ARCH-510): production (AI-280), research (AI-250), capture choice (AI-690), dedication (AI-760), pantheon and founding (AI-710, AI-720), and village rewards (`ChooseVillageReward`: the offer with the highest table 3.4 gold-equivalent, evaluated with world.md's `villageOfferPreview`; ties AI-030). When the planner plays a human seat (`__game.autoplay` and the TEST-425 driver, ARCH-550; ruling E16), it also resolves the blockers only a human seat holds: (a) `freeCityOffer`: `AnswerFreeCity {city, accept: true}` for each pending offer in ascending `CityId`, the answer LOY-600 gives an AI-controlled civilization (an automatic join); (b) `proposal`: `RespondProposal {proposal, accept}` for each pending proposal to it in ascending `ProposalId`, `accept` being DIP-960's answer for this civilization as recipient (`wouldAccept`, section 8; for a deal, `dealValue`'s `accept`), and `accept: false` when the acceptance is refused (DIP-710 revalidates the terms); (c) `unitsNeedOrders`: `SetUnitOrder {unit, order: 'skip'}` for every unit VIC-290 still lists after phase 12 (`skip` expires in the next `units` step, UNIT-990, so no standing order outlives the turn). Timing: phase 2 resolves the blockers present at the start of the turn other than research and production (phases 5 and 10), in Table 3.11b order; a village offer made by a move in phase 11 or 12 is answered right after that move (WORLD-510 bars entering another village while it is pending); phase 13 reads `getBlockers` (ARCH-490) on the planning copy and resolves what remains by the same rules, in Table 3.11b order (a capture of phase 11, the empty queue of a city founded in phase 12 or kept in phase 13, a research queue emptied by the free tech, a pantheon made affordable by a reward, units needing orders), repeating the pass until no blocker remains or a pass resolves none. If `EndTurn {force: false}` is still refused, it logs `aiBlockerUnresolved` (fails every test, AI-980) and sends `EndTurn {force: true}`.

### 2.2 Performance limits

- **AI-070** architecture.md Table 3.16 binds: one major p95 150 ms, max 400 ms; one city-state p95 15 ms; barbarians plus Free Cities p95 40 ms; the browser AI phase p95 2,000 ms (ruling B12). Budgets are met by work caps, never clocks (ARCH-540): each loop stops at table 3.1's cap and keeps the best candidate so far.
- **AI-080** **Caches.** Power, influence, threat and danger (AI-170 to AI-190) are built in phase 1 and rebuilt before phase 12; between rebuilds the AI updates only entries of units it moved or killed. `findPath` results are cached per unit (or reference type, AI-490) and target for the turn. At most `AI_PATH_CALLS_CAP` calls and `AI_PATH_NODE_CAP` A* expansions per call per civilization turn; a call at the node cap returns "unreachable".
- **AI-090** **Degradation.** At a cap, candidates are dropped in this order: far civilian moves, peacetime repositioning, builder jobs beyond the third, extra settle candidates, moves of units not in danger; never kills, captures, strikes, garrisons or blockers.

### 2.3 Personality and victory focus

- **AI-100** **Personalities** are civilizations.md table 3.2's `LeaderDef.aiPersonality` (integer percentages, CIV-900); table 3.2 below says where each leader field is read. On its first turn each AI computes, for `expansion`, `aggression`, `science` and `builder` in that order, `clamp(floor(v x (100 + int(rng, -PERS_JITTER_PCT, PERS_JITTER_PCT)) / 100), PERSONALITY_MIN, PERSONALITY_MAX)` from its leader's value `v` and stores it as `pers.<field>` (percent) for the game. Wherever a rule or table of this document writes one of these four names as a multiplier, it means `pers.<name> / 100`; `religionWeight` means `LeaderDef.religionWeight / 10` (CIV-915). `aiPersonality.loyalty`, `warmongerHate` and `greed` are read only by diplomacy.md, unjittered (CIV-900, CIV-910). The personality words players see are civilizations.md CIV-970's, computed from the unjittered `LeaderDef` values, never from `pers.*`.
- **AI-110** **Victory focus.** On turn 1 `focus` is the type with the highest `focusPref[T] + int(rng, 0, FOCUS_JITTER)` (`LeaderDef.focusPref`, CIV-920; draws in the order domination, science, culture; ties: science, culture, domination). Every `FOCUS_REVIEW_TURNS` turns (turns 21, 41, ...; timer `focusReview`) table 3.5 rescores the three types; the AI switches to the best-scoring type only if its score is at least the current focus's score + `FOCUS_SWITCH_MARGIN`, and after `FOCUS_LOCK_TURN` only away from a focus whose feasibility term is -40 or lower. `focusTurn` records the change.
- **AI-115** **Forced focus.** With `setup.flags.aiFocusPreferred` true (testing-balance.md section 8), every AI major's focus on turn 1 is its leader's preferred type (the highest `focusPref`, CIV-920), with no `FOCUS_JITTER` draws, and AI-110's reviews never run.
- **AI-120** The focus selects yield weights (table 3.3), the district weight column (districts-buildings-wonders.md table 3.9), the tree match (`aiFocus`), wonder tiers (table 3.9), research values (table 3.6), envoy weights (AI-870) and the reserve (AI-310).
- **AI-130** **Victory projects.** Science focus: from `tech.industrialization`, it adds `SCIENCE_PREP_VALUE` to the table 3.7 value of `dist.industrial_zone` and of `bld.factory` in each of its three highest-production cities (ties: lowest `CityId`), for whichever of the two that city lacks. Once `tech.rocketry` is known, every city able to build a component (VIC-510) builds one, highest production first, each taking the first component in table order that no other own city has done or queued; with fewer than three such cities, a city that completes a component starts the next missing one, so the components follow one another (VIC-510 allows one per city). Culture focus: `proj.utopia` from the first eligible turn in its highest-production city with a Theater Square or Acropolis. Other focuses build eligible victory projects at the lower utility of table 3.7 while no war is planned.

### 2.4 Shared scoring

- **AI-140** **Value points** measure weighted yield per turn: `sum(weight_y x delta_y)` with table 3.3's weights, science x `science`, faith x `(religionWeight + 1) / 2`, building and wonder value x `builder`. A lump (production, gold, a grant) converts by table 3.4's gold-equivalent divided by `LUMP_TURNS`.
- **AI-150** **Utility** of anything built over time is `value / max(1, turns)`, jittered, `turns` being cities.md's `turnsToComplete`. The final pick on levels with `aiTopChoices` above 1 is AI-930's.
- **AI-160** **Era score** adds `ERA_SCORE_VALUE` value points per point an action would earn under `availableMoments` (ERA-730); never negative (eras-ages.md section 8). As a lump it is worth table 3.4's era-score row, which converts back to the same value points.

### 2.5 Strength metric, influence and danger

- **AI-170** **Power** of a military unit (hundredths) is units-combat.md section 8's strength metric `floor(AI_POWER_X100[CS] x hp / 100)`, CS being the unit type's base combat strength for every class (ARCH-590, ruling B11), the number diplomacy.md validates demands and pacts with (DIP-850, DIP-860, DIP-960). **Total power** of a civilization sums its living military units and is public. A city's power, used only for threat (AI-180), is `floor(AI_POWER_X100[cityCS] x (hp + wallHp) / CITY_MAX_HP)`.
- **AI-180** **Influence and threat.** `influence[side][tile] = sum(power(u) / (1 + d))` over visible military units within `INFLUENCE_RADIUS`; sides are own-and-allied and hostile (at war with the AI, barbarians, Free Cities). An own city is **threatened** when hostile power within `THREAT_RADIUS` is at least `THREAT_RATIO`% of its garrison's plus its city power.
- **AI-190** **Danger.** Each visible hostile military unit H threatens, by hex distance with movement in whole MP and terrain ignored: land melee-capable units, land tiles within `maxMoves + 1`; land ranged, tiles within `maxMoves + range`; siege, tiles within `range` (`maxMoves + range` with `attackAfterMove`); naval melee, water and coastal land tiles within `maxMoves + 1`; naval ranged, tiles within `maxMoves + range`. A tile keeps its `AI_DANGER_MAX_THREATS` strongest attack strengths (CS, RS or bombard minus H's wound penalty); hostile cities with standing walls, and their Encampments while those walls stand (UNIT-670, UNIT-680), add their strike strength to tiles within `CITY_STRIKE_RANGE`. `dangerTo(u, t)` sums the roll-100 damage (UNIT-550) of `S_att - S_def`, with `S_def` u's defence on t (base or embarked, terrain, `SIEGE_VS_STRIKE_BONUS` for a siege unit against strikes, no fortification), bombard threats at `S_att - BOMBARD_VS_UNIT_PENALTY` and land ranged threats to a ship at `S_att - RANGED_VS_STRUCTURE_PENALTY` (UNIT-520). For civilians `dangerTo` is 100 if a melee-capable or naval melee threat covers t, else 0.

### 2.6 Settling

- **AI-200** **Site score** of t: `sum over x at distance 1 to 3 of ringW(d) x tileValue(x) + siteBonus + spacing + districtTerm + loyaltyTerm + eraTerm - borderPenalty - campPenalty`, x `max(SETTLE_TRAVEL_FLOOR_PCT, 100 - SETTLE_TRAVEL_PCT x pathTiles) / 100` (table 3.10). `tileValue` uses `tileYield` unimproved; foreign tiles count 0, own-city tiles 30%, unexplored tiles the mean of explored ones within 3.
- **AI-210** **Guards.** Excluded: tiles `foundingPreview` (CITY-060) rejects; a visible hostile military unit within `SETTLE_HOSTILE_RADIUS`; nearer a foreign major's capital than every own City Center (forward-settle guard, once the AI has a city); within `SETTLE_NEAR_RANGE` of a City Center of a civilization to which the AI holds an active `promise.no_settling` (diplomacy.md table 3.10); fewer than `SETTLE_MIN_LAND_R2` passable land tiles within 2 (junk guard); score below `SETTLE_JUNK_PCT`% of `capitalSiteScore`; `foundingLoyalty` band `unsafe` (LOY-810) unless `plannedWar` targets a city within `LOYALTY_PRESSURE_RANGE` of t at most 10 turns ahead; a missing ability (`abl.embark_land` for another landmass, `abl.ocean` for an Ocean route).
- **AI-220** **Search:** explored passable land within `SETTLE_SEARCH_RADIUS` of an own City Center (of the Settler before the first city), beyond `SETTLE_RESERVE_RADIUS` of other Settlers' `settleTargets`; a pre-score (`siteBonus` + ring 1) keeps `AI_SETTLE_CANDIDATES_MAX`; the best enters `settleTargets` and `settleTarget.<unitId>`.
- **AI-230** **Capital.** The first Settler founds on turn 1 on its start tile unless a tile it can reach this turn scores at least `CAPITAL_MOVE_MARGIN` more; then it moves and founds there (turn 2 if out of movement). The score is stored as `capitalSiteScore`.
- **AI-240** **Gating and movement.** A Settler is a candidate only when Settlers alive plus queued are below `SETTLERS_IN_FLIGHT` (`SETTLERS_IN_FLIGHT_LARGE` on Large), a site passes AI-210, land military units are at least the city count, posture is not `defend` and turn ≤ `SETTLE_LAST_TURN`. It walks `dangerTo = 0` tiles; otherwise the nearest free land military unit escorts it (each turn the escort moves first to the furthest path tile the Settler can reach; the Settler joins it). Embarked, it moves in a convoy (UNIT-130) once a hostile ship has been seen within 6 of its path. Without a target for `SETTLER_IDLE_LIMIT` turns it founds at the best tile within `SETTLE_FALLBACK_RADIUS` passing AI-210 except the junk score test, else it is disbanded.

### 2.7 Research

- **AI-250** **Weighted target.** Candidates: unknown techs whose `researchPath` (TECH-120) has at most `RESEARCH_PATH_MAX` entries. `value(T)` sums table 3.6 over T's unlocks (technology.md table 3.2). `utility(T) = (value(T) + RESEARCH_PATH_VALUE_PCT / 100 x value of the other path entries) x 100 / pathCost`, `pathCost` = effective costs (TECH-200) minus stored progress. The AI sends `SetResearch` with the best target's path, available boosted entries moved to the front (TECH-110 holds), and stores `researchTarget`.
- **AI-260** **Dedication rule.** The target is kept until known; the AI switches only to a candidate scoring at least `RESEARCH_SWITCH_PCT`% of the target's recomputed utility, or, on entering `defend`, to a tech with a path of at most 2 that unlocks a new best land unit.
- **AI-270** **Free tech.** The Rationalism finisher is the only free tech (TECH-600; no wonder grants one, ruling E20), and it completes the current research inside the adopting command (POL-320). So in phase 6, before the `AdoptPolicy` that completes the Rationalism tree (AI-750), the AI sends `SetResearch` whose `queue[0]` is the available tech (never `tech.future_tech`) with value above 0 (table 3.6) and the highest effective cost (TECH-200; ties AI-030), followed by the rest of its current queue in order (technology.md section 8). `researchTarget` is unchanged; with no such tech it sends no `SetResearch`.

### 2.8 City production and purchases

- **AI-280** **Queue policy.** One item per city, `repeat: false`. `SetQueue` when the queue is empty, when a threatened city enters `defend`, and every `REQUEUE_TURNS` turns (timer `requeue.<city>`), switching only for `REQUEUE_SWITCH_PCT`% of the current item's utility and never away from a district or wonder site with `REQUEUE_PROTECT_PCT`% progress. The capital's periodic review does not run while AI-300 applies.
- **AI-290** **Candidates** are the city's buildable items (CITY-590) valued by table 3.7; districts only on their planned tile (AI-360), within capacity (DIST-170), and only when planned adjacency reaches table 3.9's minimum of districts-buildings-wonders.md or the type is discounted (DIST-110); wonders only on their reserved tile.
- **AI-300** **Opening.** Until the civilization has 2 cities, whenever the capital's queue is empty it queues the first item of `unit.scout`, `unit.warrior` (the Aztecs' REG-110 replacement, `unit.eagle_warrior`), `unit.settler`, `unit.builder` that is not done. An item is done when the civilization owns (starting units included) or has queued: for the Scout, 1 Scout; for the Warrior, 2 units of the melee or anti-cavalry class; for the Settler, 1 Settler; for the Builder, 1 Builder. While the next not-done item is the Settler and the capital's population is below 2, it queues `bld.monument` if the capital lacks one, else `unit.warrior`. Further Settlers come from AI-240 and table 3.7.
- **AI-310** **Military targets.** `garrisonNeed` = cities + 1 once a hostile civilization is met (AI-600) + 1 per threatened city. Land targets: `peace` = `garrisonNeed + floor(cities x MIL_RESERVE_PER_CITY x aggression x m)`, `m` = `MIL_DOMINATION_MULT` with domination focus, else 1; `buildup` and `attack` = `garrisonNeed` + the table 3.8 template (with AI-510's extras); `defend` = `garrisonNeed + 2`; each never above `min(MIL_CAP_MAX, MIL_CAP_BASE + MIL_CAP_PER_CITY x cities)` (land units only; naval targets are AI-630's). The unit is the best `canTrain` type (highest base CS, RS for ranged, bombard for siege) of the template slot with the lowest `have / target`; outside operations, melee or anti-cavalry (anti-cavalry when 2+ hostile cavalry are visible). Resource-gated units are queued only with a free slot after queued units (UNIT-940); outside `defend`, no unit whose upkeep makes projected net gold negative.
- **AI-320** **Wonders and projects.** One wonder site in production per civilization, in its highest-production city, with `turns <= WONDER_MAX_TURNS`; the AI switches away when a `WonderRaceWarning` (DIST-810) shows a rival finishing first. District projects only when no candidate reaches `PROJECT_FALLBACK_UTILITY`, choosing the highest-weighted yield. Repairs (DIST-670) are worth twice the lost value.
- **AI-330** **Gold**, at most `AI_PURCHASES_PER_TURN` purchases per turn, `reserve = GOLD_RESERVE_BASE + GOLD_RESERVE_PER_ERA x eraIndex`, in order: (1) a garrison for a threatened city lacking a melee or anti-cavalry one, then a `bld.monument` for a city with a `LoyaltyWarning` that lacks one (AI-700), both ignoring the reserve; (2) upgrades (AI-670); (3) `PurchaseTile` for the planned tile of the best district candidate, or a missing luxury or strategic tile, when gold covers price plus `TILE_BUY_UPKEEP_TURNS` turns of expenses (CITY-760, G6); (4) levy (AI-870); (5) patronage (AI-780); (6) a `queue[0]` unit or building with `turns >= PURCHASE_MIN_TURNS` priced at most gold minus reserve, best utility first.
- **AI-340** **Focus.** `balanced`, except `production` when growth is `capped` or `stopped` (CITY-260) or the city builds a victory project, and `food` when its food total is negative (`food` takes precedence over `production`). `SetCityFocus` only on change.
- **AI-345** **Specialist locks** (cities.md section 8). A science-focus AI locks every specialist slot of a city's Campus (or Seowon) with `SetSpecialists {city, district, count: slots}` (CITY-320) while that city's growth state is `stopped` (CITY-260) and it builds no victory project; a culture-focus AI does the same with the city's Theater Square (or Acropolis). When the condition ends, or the slot count changes, it sends `count: -1` (then relocks at the new count if the condition still holds). The AI issues no other citizen lock (`LockTile`, other districts).

### 2.9 District planner (`planCity`)

- **AI-350** **When.** On founding or acquiring the city, when a district type becomes available, and on `TileClaimed` at most once per `AI_PLAN_REFRESH_TURNS` (timer `plan.<city>`). The same function answers the human's "Suggest layout" (DIST-960) and plans city-states' and Free Cities' cities; those calls use table 3.9's "no focus" column (districts-buildings-wonders.md) and no personality.
- **AI-360** **Algorithm.** Fixed inputs: the city's districts, sites and wonder sites, and the other cities' plans (as assumed districts). Candidates for a district type: tiles within `DIST_PLACE_RADIUS` that pass DIST-200 items 2 to 6, DIST-210 and DIST-220 for the type (DIST-230 for the Aqueduct), owned by the city or unowned and claimable (DIST table 3.9 applies `PLAN_CLAIMABLE_PCT`); for a wonder, tiles passing DIST-200 items 2 to 6 and DIST-760's placement for it. Scores are districts-buildings-wonders.md table 3.9's (`siteScore`, `tileLoss`, synergy, all in tenths) with the plan so far as `assumed`; this document's planner constants are in tenths too.
  1. If `dist.aqueduct` is available and absent, reserve its candidate tile with the lowest `tileLoss`.
  2. For each wonder AI-320 assigns to the city, reserve the candidate tile with the highest `AI_PLAN_WONDER_TS_BONUS x (adjacent planned or built Theater Squares) - tileLoss`.
  3. For each available specialty type not in the city, in descending order of its best `siteScore` with `weightPct = weight_T`, assign its best free tile. `weight_T` is the type's percent in the focus column (the "no focus" column under AI-350's other callers), x `religionWeight` for the Holy Site, x `science` for the Campus. The Encampment and Entertainment Complex have no adjacency yield, so their `siteScore` is synergy minus `tileLoss`; an Encampment tile nearer than the City Center to the nearest known foreign major City Center adds `AI_PLAN_ENCAMP_FRONT`.
  4. One pass over pairs of assigned specialty tiles (lower `TileIndex` first) swaps two types when their summed weighted scores rise.
  5. Store in `cityPlans[city]`. A re-plan replaces the old plan only if its total weighted score is at least `AI_PLAN_REPLAN_GAIN_PCT`% higher.
- **AI-370** A planned district's value is `DISTRICT_VALUE_SCALE x buildValue / 10` (buildValue is in tenths, table 3.9 of districts-buildings-wonders.md); AI-330 (3) buys its tile. The planner never issues `SetPin` (DIST-950).

### 2.10 Builder, scout and trader automation (shared with the player)

- **AI-380** **Builder jobs** on own tiles within `AUTOMATION_SEARCH_RADIUS` (tiles-improvements.md) of an own City Center are scored by table 3.11. Excluded: tiles with `dangerTo > 0`, tiles another Builder targets, planned district and wonder tiles. Each Builder takes the job with the highest `score - BUILDER_DISTANCE_COST x pathTurns`; with a hostile military unit within 2 it goes to the nearest own City Center instead.
- **AI-390** **AI Builders only.** A charge goes to `RemoveFeature` or `HarvestResource` when `chopAmount` completes, or saves a turn on, a wonder under a race warning, a district or a Settler, or clears a planned district tile; never Woods next to a planned Holy Site, never a worked resource tile. `wantedBuilders = min(cities + 1, ceil(positive jobs / BUILDER_JOBS_PER_BUILDER))`.
- **AI-395** **Legion charges** (civilizations.md section 8; TILE table 3.9). In phase 11 step (7), before positioning, at most one Legion per civilization per turn spends a charge: one with a charge that is not assigned to an operation in stage `march`, `sail`, `land` or `siege`. First that applies: (1) once the civilization knows `tech.machinery` (TILE-950), `BuildImprovement {imp.fort}` on an own tile with relief flat or hills, no visible resource and no improvement, within 2 tiles of a tile owned by a met major that the AI is at war with or at attitude `<= UNFRIENDLY_MAX` toward, with no own Fort within 3, which the Legion stands on or can enter this turn with movement left (Hills first, then Woods, then lowest `TileIndex`); (2) `BuildRoad` on its tile when that tile is the next tile of a table 3.11 road job; (3) `RemoveFeature` on a planned district tile (AI-360) it stands on. Otherwise it keeps the charge.
- **AI-400** **Human automation.** `planAutomation` applies AI-380 with `balanced` weights to automated Builders (TILE-680 limits; `sleep` with "Builder has nothing to do" when jobless), AI-410 to `explore` orders and AI-740 to automated Traders.
- **AI-410** **Scouting.** An exploring unit moves to the reachable tile maximising `SCOUT_REVEAL_W x newly revealed tiles + (Hills ? 1 : 0) - SCOUT_DANGER_W x (dangerTo > 0 ? 1 : 0)`, entering a village within `SCOUT_VILLAGE_RADIUS` first, else paths to the nearest frontier (explored, next to unexplored). Without a frontier an AI scout goes home and is disbanded above the military target; a human's gets `sleep` and a notice. The AI keeps 1 scout (2 on Large) until `SCOUT_RETIRE_TURN`, and from `tech.navigation` one exploring naval melee unit while reachable coasts remain.

### 2.11 Amenities and housing

- **AI-420** **Amenities.** In a city below 0 surplus (CITY-460): jobs creating a missing luxury get `+AMENITY_JOB_BONUS`; the Entertainment Complex need of table 3.9 (districts-buildings-wonders.md) applies; buildings get `AMENITY_VALUE` per needed amenity; AI-820 seeks a luxury. A city at Unhappy or worse trains no Settler. War weariness costing at least `PEACE_WW_AMENITIES` amenities (diplomacy.md) triggers AI-830 (e).
- **AI-430** **Housing** is worth `HOUSING_VALUE_TIGHT` per point where population is at least housing minus 1, else `HOUSING_VALUE_LOOSE`. In a `capped` city the planned Aqueduct goes first if it adds 2+ housing, and Farm jobs get `+HOUSING_JOB_BONUS`.

### 2.12 Posture, motivation and war gates

- **AI-440** **Motivation** is computed each turn for every met living major with table 3.12, clamped to -100..100; for the Free Cities it is `MOT_FREE_CITY` (`+MOT_FREE_CITY_OWN` if the city was the AI's) for the best Free City within 8 tiles of an own city.
- **AI-450** **Posture** follows table 3.13 once per turn. Except into `defend`, a transition needs `POSTURE_MIN_TURNS` in the current posture. Entering `defend` stores `postureBeforeDefend`.
- **AI-460** **Planning a war.** The target is the met major or Free City with the highest motivation above the threshold for the AI's attitude band toward it, `WAR_MOTIVATION_HOSTILE`, `WAR_MOTIVATION_UNFRIENDLY` or `WAR_MOTIVATION_NEUTRAL` (diplomacy.md, the same gate as DIP-940; never Friendly or better; a Free City uses `WAR_MOTIVATION_HOSTILE`), that passes AI-470 items 2, 4 and 6 (a Free City only items 4 and 6) and to which the AI holds no active `promise.no_war`. A major toward which the AI is not Hostile is eligible only when a denunciation either way is already active between them, or while the AI holds no active denunciation of another civilization it is at peace with (otherwise DIP-970 refuses the denunciation that AI-470 item 5 needs). The AI sets `warTarget` and creates the operation (AI-490). For a major it also sets `plannedWar = {target, declareTurn, reason}` with `declareTurn = turn + max(TROOPS_MASSING_LEAD, WAR_PLAN_TURNS - floor(motivation / 10))` (R-ai 1.5) and `reason` the Reason of the largest positive table 3.12 term (ties: the term listed first; none positive: `AI_REASON_HOSTILITY`); diplomacy.md shows the troops-massing warning from it (DIP-920). If no denunciation either way is active and the AI is not Hostile toward the target, it denounces the target on its next turn, once `SetAIMemory` has stored the plan (DIP-970 permits the stored `plannedWar` target, ARCH-550), starting the formal-war wait of AI-470 item 5. A Free City target needs no `plannedWar`, denunciation or `DeclareWar` (it is always at war, DIP-010); its operation launches on AI-510 alone.
- **AI-470** **War gates.** `DeclareWar` on a major requires all of: (1) turn at least the difficulty's `warGraceTurn` against the human (victory-flow.md table 3.4, VIC-180, ruling B5), `AI_WAR_MIN_TURN` against an AI; (2) diplomacy.md permits it (DIP-280: no treaty, including one under notice, and no peace treaty); (3) attitude at most Neutral and motivation above the band threshold, both this turn's value and the stored `motivation[target]` that DIP-940 reads (ARCH-550); (4) no other offensive operation (ruling B11); (5) `plannedWar.declareTurn <= turn`, the massing lead passed (`turn >= massingWarned + TROOPS_MASSING_LEAD`, DIP-950) and, unless the AI is Hostile toward the target, DIP-290's formal casus (a denunciation either way at least `FORMAL_WAR_DENOUNCE_TURNS` old); (6) a land path or an allowed landing (AI-640); (7) the launch test (AI-510). The war's reason is `plannedWar.reason` (DIP-300 step 10). A war declared on its `denialTarget` (AI-850) sets `denialWar.<target>`. The AI never declares war on a city-state.
- **AI-480** **Attacked.** A civilization that declares war on the AI joins `defensiveWars`; it leaves on `PeaceMade` with the AI or on its elimination. If it is the AI's buildup target, the operation attacks as soon as the gather completes, without the launch test.

### 2.13 Operations and siege launch

- **AI-490** **Operations** (`AIOperation`): `siege`, `landing` (AI-640), `supportAlly` (AI-540). Every `AIOperation` is the civilization's one offensive operation (ruling B11): AI-460 creates none while one exists, and AI-540 starts `supportAlly` only when none exists. Target city and rally are chosen in this order: (1) for each known city C of the target, the **reference type** is the slowest class of table 3.8 the AI can train (siege if a siege type is buildable, else line) at its best `canTrain` type; `rally(C)` is the own City Center with the fewest `findPath` turns to C for the reference type (for a landing, AI-640's port), and `marchTurns(C)` is that number of turns (for a landing, with AI-640's sail and land turns added); (2) each C is scored by table 3.14 with that `marchTurns`; (3) `targetCity` is the best-scoring C with `marchTurns(C) <= MARCH_MAX_TURNS` (ties AI-030), and `rally = rally(targetCity)`. After AI-500 assigns units, AI-510 recomputes `marchTurns` with the slowest assigned unit's path turns from the rally. `startPower`: the units' power on entering `march`. Garrisons are never assigned.
- **AI-500** **Gather.** Free land military units fill table 3.8's template for the AI's era (siege 3 / 3 in the Modern era or against a city with an Encampment, as table 3.8 says) plus AI-510's `slot.siege` and `slot.line` extras; production fills gaps (AI-310). Units move within `RALLY_RADIUS` of the rally. The gather completes when all minimums are there, or after `GATHER_MAX_TURNS` with `GATHER_MIN_PCT`% of the target present. A slot whose class has no `canTrain` type counts as filled.
- **AI-510** **Launch.** At gather completion and each later `buildup` turn, `simulateSiege` (table 3.15) runs with the assigned units at current HP against the target city and hostile units visible within 2 of it. The operation launches (`march`; `DeclareWar` under AI-470) when capture is predicted within `SIEGE_PREDICT_TURNS` simulated turns after arrival with at most `SIEGE_MAX_LOSSES` losses (ruling B11) and the slowest unit arrives within `MARCH_MAX_TURNS`. On a failed test, unless a slot was raised within the last `SLOT_RAISE_INTERVAL` turns (timer `slotRaise`), one extra is added: `slot.siege` +1 if simulated walls still stand at the end and a siege type is buildable and the siege target (template + extra) is below `SIEGE_SLOT_MAX`, else `slot.line` +1 if the line target is below `LINE_SLOT_MAX` (with table 3.8's line target 4 in every era and `LINE_SLOT_MAX` 4, ruling B11's line maximum, only `slot.siege` rises). `slot.siege` and `slot.line` return to 0 when the operation ends and when the AI enters a new era. After `GATHER_MAX_TURNS + GATHER_EXTRA_TURNS` turns unlaunched, posture returns to `peace`.
- **AI-520** **March and siege.** Units advance to the staging ring (distance 2 or 3, near side), nearest-to-target first, none ending over `COHESION_GAP` path tiles ahead of the slowest. `siege` starts when `SIEGE_STAGE_PCT`% are within 3 of the target or any is attacked; AI-550 to AI-610 then run with the target as objective: siege and ranged at maximum range, melee adjacent; a melee-capable unit attacks the city only with walls down, or, being of the melee or anti-cavalry class, against standing Ancient Walls (units-combat.md table 3.7) after a siege unit of the operation bombarded the city this turn or when the operation has no siege unit; cavalry, recon and naval melee never attack standing walls; ships blockade a coastal target (AI-620).
- **AI-530** **Progress, abort, retarget.** `lastProgressTurn` updates when the target city loses HP or wall HP or a target unit dies. The operation aborts (posture `peace`) below `OP_ABORT_POWER_PCT`% of `startPower`, after `OP_STALL_TURNS` turns without progress, or when a third party takes the target city and no retarget passes. After a capture one melee or anti-cavalry unit garrisons it and the target's next city within `RETARGET_RANGE` (table 3.14) is simulated with the survivors: success continues (`march`), failure ends the operation.
- **AI-540** **Support ally.** When an ally or defensive-pact partner is at war with X, or the AI is at war with X as a joint-war partner (DIP-300 `jointPartners` names it; from its next turn after accepting, DIP-610), and the AI is at war with X and has no offensive operation, it starts `supportAlly` against X's city nearest the ally's (partner's) territory with at least `SUPPORT_COMMIT_PCT`% of its field army (non-garrison land military). AI-500 to AI-530 apply, but while the launch test fails the units hold the rally and fight by AI-570 and AI-580. It ends with the ally's war (for a joint war, with the AI's own war on X).

### 2.14 Tactics

- **AI-550** **Order:** (1) promotions of units that will not attack (AI-660); (2) strikes (AI-560); (3) kill planner (AI-570); (4) scored attacks (AI-580); (5) operation units (AI-520); (6) garrisons (AI-600); (7) others by distance to the nearest hostile unit, then ID: retreat, pillage, Legion charges (AI-395), positioning. After every attack a melee-capable unit that has not acted captures any reachable 0-HP enemy City Center.
- **AI-560** **Strikes.** Each own city with standing walls and each Encampment able to strike (UNIT-670, UNIT-680) hits the target in range with the best score: `STRIKE_KILL_SCORE` for a certain kill (`predict`), else expected damage +30 for siege, +20 if adjacent to the city, +10 below 50 HP; ties lowest unit ID.
- **AI-570** **Kill planner.** Visible enemy units within reach, ascending HP (ties: siege first, then ID), at most `AI_KILL_TARGETS_MAX`: commit the own units that can attack each this turn, ranged first by descending expected damage, then melee, until roll-100 expected damage reaches its HP. Execute only if it does and no committed melee unit's expected retaliation is at least its HP minus `KILL_SAFETY`.
- **AI-580** **Attack scores** for uncommitted units (`predict` roll 100, UNIT-560): against a unit `200 - targetHp + dealt - taken + 100 (kill) + 30 (target already hit) + 5 x movesLeftAfter`; against a city `100 + 100 (siege) + 10 (ranged) - (cityHpPct - 60) / 2 + 15 x friends within 2 - 5 x enemies within 2`; entering a 0-HP enemy City Center `CAPTURE_SCORE`. Skip at score `<= ATTACK_MIN_SCORE` or `taken >= hp`; skip a melee attack on a city when twice its retaliation is at least its HP, unless `MELEE_CITY_FRIENDS` friends are within 3. A melee attack on a city with standing walls is made only as AI-520 allows; for a unit in no operation, "the operation" there means the civilization's siege units within 3 of the city.
- **AI-590** **Positioning:** the reachable tile maximising `-POS_DIST_W x dist(objective) + POS_DEFENCE_W x terrainDefence / 3 - k x dangerTo + POS_RANGED_BONUS (ranged with a target in range and no adjacent enemy melee-capable unit) + POS_MELEE_FRIEND x adjacent own military (melee-capable)`; k is `POS_K_RANGED` (ranged, siege), `POS_K_HEALTHY` (others at 50+ HP), `POS_K_WOUNDED` (below 50). Objective: the operation's rally or target, the garrison city, the nearest threatened city in `defend`, the camp target for units AI-615 commits, else the nearest own city lacking garrisons. Embarked tiles with danger are excluded unless in a convoy.
- **AI-600** **Retreat and garrisons.** Below `RETREAT_HP` with danger and no commitment, a unit moves to the least dangerous reachable tile (ties: nearer an own city) and stays until `HEAL_TARGET_HP` while safe. Each city keeps a melee or anti-cavalry unit in its City Center (ruling B9), swapped for a better free one. Once a hostile civilization is met (the human, a major at war with the AI, or one Unfriendly or worse toward it) the capital keeps a second military unit adjacent (rulings section C), preferably ranged on Hills or Woods; threatened cities too. Garrisons never join operations.
- **AI-610** **Pillage.** At war a land unit pillages its tile's improvement or district when at most `PILLAGE_HEAL_HP` HP (UNIT-800 healing), or when it has nothing else to do and loot plus `PILLAGE_DENIAL_W x` the enemy's lost yield value is positive; never in the operation's target city's territory.
- **AI-615** **Camp clearing** (world.md section 8). Each turn, outside `defend`, the AI takes as `campTarget` the known camp (AI-040) within `CAMP_CLEAR_RANGE` of an own City Center with the highest `campValue - expectedLoss` above 0 (ties: nearer, then lower `TileIndex`), keeping the previous `campTarget` while it still qualifies. `campValue` = `CAMP_GOLD_BASE + CAMP_GOLD_PER_ERA x eraIndex` (world.md WORLD-410) + table 3.4's era-score value of the moment it would earn under `availableMoments` (eras-ages.md row 2) + `CAMP_SOURCE_VALUE` + table 3.4's value of the reward of a `quest.clear_camp` the AI holds on that camp (envoys at 40 each). `expectedLoss` sums, over the planned attacks on its guard, the attacker's production cost x 4 x the predicted damage it takes / 100 (floor; a unit predicted to die counts its full cost x 4); the planned attacks are the committed units' attacks at their current HP against the guard at its current HP, ranged first, each by `predict` at roll 100 on the state the previous ones leave; a guardless camp, and a known camp on a fogged tile (its guard unseen), have `expectedLoss` 0 until a guard is visible; the next turn's evaluation then prices that guard. The AI commits up to `CAMP_CLEAR_UNITS` free land military units (not garrisons, not in an operation), a ranged unit first if one is free, the nearest by path turns: ranged units attack the guard (AI-570, AI-580 still apply), a melee unit attacks it and, once it is gone, a committed melee-capable unit enters the tile (WORLD-400). `campTarget` is cleared when the camp is destroyed or no longer qualifies.

### 2.15 Naval play

- **AI-620** **Tier 1.** (1) A hostile ship within `NAVAL_THREAT_RADIUS` of an own coastal city makes the own city nearest that coastal city (hex distance, the coastal city itself included; ties AI-030) that can train a naval ranged type (`canTrain`) set its queue to its best naval ranged type (`SetQueue` in phase 10; AI-280's protection of district and wonder sites applies), while the civilization's naval ranged units owned plus queued number fewer than `ceil(coastal cities / NAVAL_RANGED_PER_COASTAL)`. (2) AI-560 to AI-600 on water: ranged ships shoot the best expected damage; melee ships attack only to kill, to hit embarked units or to capture a 0-HP coastal city; ships below `SHIP_RETREAT_HP` return to port. (3) In a coastal siege, operation ships cover every water neighbour of the target (UNIT-700). (4) Ships clear barbarian ships within `NAVAL_ESCORT_RADIUS` of own Harbors and sea routes. (5) No land unit embarks onto or stays on a tile with `dangerTo > 0` unless it ends in a convoy (UNIT-130).
- **AI-630** **Naval share.** The naval target is `floor(landTarget x share / 100)` (AI-310's land target), in addition to the land target and outside `MIL_CAP_*`, which count land units only; `share` is `NAVAL_SHARE_PANGAEA`, `NAVAL_SHARE_CONTINENTS` or, while a landing or overseas target exists, `NAVAL_SHARE_OVERSEAS`. It is at least 1 once a hostile ship has been seen, and 0 without a coastal city or a buildable naval type. Naval ranged for defence and blockade, naval melee for escorts and captures, by larger deficit.
- **AI-640** **Tier 2: landing.** Allowed when the target city has no land path from any own city (landmass ids, map.md section 8), lies within `LANDING_MAX_WATER` water tiles of an own coastal city, and the AI knows `abl.embark_land` (and `abl.ocean` if needed). Stages: `gather` at the nearest own port (table 3.8 landing minimums plus `LANDING_MIN_ESCORTS` warships, one naval ranged if available); `embark` (all leave port the same turn); `sail` (warships move first, screening toward known hostile ships; embarked units obey AI-620 (5); the group waits `LANDING_STAGING_DIST` water tiles from the target); `land` (on the first turn every land unit can reach passable land within `LANDING_RADIUS` of the target, all disembark); then `siege`. AI-510 adds sail and land turns to the march.
- **AI-650** **Landing abort** (embarked units return to port): more than `LANDING_ESCORT_LOSS_PCT`% of escorts lost, more than 1 embarked unit lost before landing, or AI-530's stall rule counted from `embark`.

### 2.16 Promotions, upgrades and resource slots

- **AI-660** **Promotions.** A unit with a pending promotion takes it at phase start if, judged before any attack executes, it has no kill commitment or attack scoring above `ATTACK_MIN_SCORE`, or if its HP is at most `PROMOTE_HEAL_HP`: the first promotion of table 3.16 for its class that it lacks and whose `requires` is met (units-combat.md table 3.5). Emperor starting promotions (VIC-120) are taken this way on turn 1.
- **AI-670** **Upgrades** (UNIT-880 to UNIT-900) while gold minus cost stays at least the reserve (AI-330): operation units, then garrisons, then the rest; highest XP first, then lowest ID.
- **AI-680** **Slots and disbanding.** Strategic sources with holders are never traded away. With unsupplied units (UNIT-950), one per turn, the lowest-power unsupplied non-garrison unit is disbanded. With projected net gold negative and `deficitTurns >= 1`, the non-garrison unit with the highest upkeep above 0 is disbanded (ties: scouts first, then lowest power, then highest ID); units without upkeep are never disbanded for gold (CITY-780).

### 2.17 Loyalty and capture

- **AI-690** **Keep, raze, liberate** (`_check-completeness.md` G2; cities.md section 8): (1) `liberate` if offered and the founder is a city-state S with `heldEnvoysBeforeConquest(S, civ) >= 1` (city-states.md CS-900, table 3.6 selectors; the live envoy counts are 0 after a conquest), or a major it is Friendly or better toward; (2) `raze` if offered and the post-capture population is at most 2 within 3 tiles of an own city, or `captureLoyaltyPreview(city, civ).changeGarrisoned <= 10 x RAZE_LOYALTY_CHANGE` (`changeGarrisoned` is in tenths, LOY-800, so the threshold is −50); (3) `keep`.
- **AI-700** **Loyalty upkeep.** A land military unit stays in every occupied city and every city with negative loyalty change. A city with a `LoyaltyWarning` gets, in order: a bought `bld.monument` (AI-330 item (1), ignoring the reserve), amenity fixes (AI-420), a garrison, a Great General's loyalty retirement (AI-790). Tables 3.10 and 3.14 read `foundingLoyalty` and `captureLoyaltyPreview`.

### 2.18 Religion

- **AI-710** **Pantheon and Holy Site.** The AI founds the untaken pantheon with the best table 3.18 value over `BELIEF_HORIZON` turns. With `religionWeight >= 1` or a Holy Site adjacency of 3+, the first Holy Site precedes the first Campus; the Shrine follows; the Temple gets `+TEMPLE_ENHANCE_BONUS` when Enhance is affordable within 10 turns.
- **AI-720** **Founding and enhancing.** Holy City: the candidate (REL-300) covering most own cities, itself included, whose City Centers lie within religion.md's `PRESSURE_RANGE` of its own (ties: a candidate with an active Holy Site first, then AI-030); name null; beliefs by table 3.18 over `BELIEF_HORIZON` turns, x `BELIEF_FOCUS_MULT`% when the main yield is the focus yield. `EnhanceReligion` picks worship and enhancer beliefs the same way.
- **AI-730** **Faith**, in order, each item priced at most `(100 - FAITH_RESERVE_PCT)`% of faith (except 1 and 2): (1) pantheon; (2) prophet patronage with at most `PROPHET_PATRON_MAX_MISSING` points missing and a slot left; (3) `LaunchInquisition` when the Holy City or capital has over `INQUISITION_FOREIGN_PCT`% foreign followers or a foreign Missionary is adjacent; (4) Enhance; (5) one internal Missionary per `MISSIONARY_PER_CITIES` own cities not following the state religion; (6) worship buildings; (7) external Missionaries within the cap, only to cities `spreadPreview` shows flipping within pressure range of 2+ cities of its religion; (8) Shrine, Temple, Jesuit buildings; (9) faith patronage (AI-780) above `FAITH_BANK_MAX`. No Missionary targets a major the AI is Friendly or allied with or holds an active `promise.stop_converting` toward; city-states are fair targets. A foreign conversion of an own city prompts a `promise.stop_converting` request (AI-825).

### 2.19 Trade, policies and dedications

- **AI-740** **Trade.** Idle Traders take the `routeOptions` (trade.md section 8) option with the best `sum(yield x ROUTE_W[yield])`, food at `ROUTE_W_FOOD_SMALL` when the origin has fewer than `ROUTE_SMALL_CITY_POP` population, the focus yield (science, culture, production for domination) x `ROUTE_FOCUS_MULT`%, plus `ROUTE_NO_ROAD_BONUS` between own cities without a road path, `ROUTE_FRIEND_BONUS` to a Friendly major, `QUEST_BONUS` for a city-state quest, minus `ROUTE_CAMP_PENALTY` within 2 of a known camp (AI-040); civilizations it plans to attack within `ROUTE_WAR_HORIZON` turns are excluded. After the lock (`turn >= lockedUntil`, TRADE-420), if the best option scores at least `ROUTE_SWITCH_PCT`% of the current route's score, the AI switches: to another destination from the same origin with `ChangeTradeRoute` (TRADE-420); to another origin with `CancelTradeRoute`, `RehomeTrader` and `StartTradeRoute` in one turn (TRADE-430, TRADE-150). A Trader whose route ended for another reason takes a new one at once. At war, a free unit that can enter an enemy Trader's tile does.
- **AI-750** **Policies** (culture-policies.md section 8): adopt at once while `canAdopt`, free policies first; tree score = personality rank (4, 3, 2, 1 in the order of its leader's `policyOrder`, civilizations.md CIV-930; else 0) + 3 if `aiFocus` has the focus + 2 if the next policy completes the tree; stay in an opened tree until complete unless a new tree scores 3 more; slot order within a tree. Never bank.
- **AI-760** **Dedications.** Golden or Heroic: `ded.to_arms` (domination focus or at war with a major), `ded.free_inquiry` (science), `ded.monumentality` (culture), else `ded.reform_the_coinage`; Heroic adds the best remaining `dedicationForecast`. Normal or Dark: best forecast, ties in eras-ages.md table 3.3 order.

### 2.20 Great people

- **AI-770** **Recruit or pass.** `personValue(civ, person)` = table 3.4 gold-equivalent of its grants where the AI would use them now + its legacy at table 3.4's per-turn row (`value points x LUMP_TURNS x 2`), x `GP_FOCUS_MULT`% for the focus class. The **focus class** (here, AI-780 and table 3.7) is `gp.great_scientist` for science focus, `gp.great_artist` for culture and `gp.great_general` for domination. The AI recruits the higher-valued affordable person of a class and passes only people worth 0 or less (an Artist with no slot or planned Theater Square, an Admiral without a coastal city).
- **AI-780** **Patronage** of a focus-class person, or any person worth `GP_PATRON_VALUE_PCT`% of the price, when the gold price is at most `GP_PATRON_GOLD_SHARE`% of gold above the reserve, or with faith by AI-730 (9).
- **AI-790** **Units.** Scientists, Engineers, Merchants and Artists take danger-free paths to the best `activationTargets(unit)` entry (Engineers: the wonder site with most remaining cost) and activate on arrival. A General or Admiral stays adjacent to the operation's units (else the largest group of its domain), not adjacent to an enemy when avoidable, and retires when its promote grant would reach `GP_RETIRE_PROMOTE_UNITS` units, when half its domain's units have left its era span, or when its loyalty grant prevents a revolt due within `GP_RETIRE_REVOLT_TURNS` turns.

### 2.21 Diplomacy

- **AI-800** **Proposals** use `Propose`; acceptance by an AI is diplomacy.md's (ARCH-410). To the human: at most one deal, gift, treaty or joint war per `DEAL_PROPOSAL_INTERVAL` and no kind the human declined within `DECLINED_COOLDOWN` (the AI reads DIP-025's `proposal` and `decline:<kind>` cooldown keys and never proposes while one binds); peace (AI-830), promise requests (AI-825) and demands (AI-820 (7)) use their own cooldowns. Only deals worth 0 or more to the human by DIP-780 (`dealValue`). To an AI: only proposals its acceptance (DIP-960, `dealValue`'s `accept` for deals) answers yes. At most `AI_PROPOSALS_PER_TURN` per turn; the AI's own throttles are the timers of table 3.17.
- **AI-810** **Denounce** a met major when DIP-970 permits it and one of: attitude `<= DENOUNCE_HOSTILE`; attitude `<= UNFRIENDLY_MAX` with `max(attitudeHistory) - attitude >= DENOUNCE_DROP`; AI-460. Never at Friendly or better, against a treaty partner (DIP-480), within `DENOUNCE_REFLEX_TURNS` of being denounced by that civilization, or while it holds another active denunciation of a civilization it is not at war with (DIP-970).
- **AI-820** **Deals.** (1) Swap a spare luxury (2+ sources) for a missing one, 1:1. (2) For a city with negative amenities, offer the smallest gold per turn the seller accepts for a missing luxury. (3) Sell spare luxuries to Neutral-or-better majors for gold per turn. (4) Buy a strategic source when a template line lacks slots; never sell one it holds units of. (5) Mutual open borders with Friendly majors. (6) One gift of `GIFT_INCOME_MULT x` diplomacy.md's income scale per `GIFT_COOLDOWN` turns to a major at attitude at least `DOF_KEEP` and below `DOF_PROPOSE`, above the reserve. (7) A demand (DIP-850), at most one per `DEMAND_COOLDOWN` per target (DIP-025's `demand` key), on a met major at peace with it, not friends and with no denunciation either way (DIP-500), toward which its attitude is at most `UNFRIENDLY_MAX`, when its power is at least `DEMAND_MIN_RATIO_PCT`% of the target's (AI-170): one luxury the target can trade (DIP-640) that the AI lacks and the target holds 2+ copies of (lowest ID); if none, lump gold `floor(g x DEMAND_GOLD_MAX_PCT / 100)`, `g` the target's treasury as `tradableItems` shows it, when that is at least 1. A refusal sets `refusedDemand.<civ>` (table 3.12). No proposal gives gold or a resource to the AI's `denialTarget` (AI-850).
- **AI-825** **Promises.** When a diplomacy.md table 3.10 trigger holds for an asker-recipient pair with the AI as asker and the recipient a met major at peace with no denunciation either way, the AI requests that promise (DIP-810), at most once per `PROMISE_REQUEST_COOLDOWN` per kind and recipient (DIP-025's `promise:<id>` key). It keeps the promises it made: no settling (AI-210), no war (AI-460), no Missionaries (AI-730).
- **AI-830** **Peace by war score.** From `MIN_WAR_TURNS` after a war with a major began (ruling B11), the AI proposes peace to that enemy, once per `PEACE_OFFER_COOLDOWN` turns (timer `peace.<civ>`), when (a) its war score (diplomacy.md) is at most `PEACE_LOSING_SCORE`; (b) no city changed hands and no unit died for `STALEMATE_TURNS`; (c) its operation against that enemy ended; (d) `denialWar.<enemy>` is set and the enemy is no longer close to victory (AI-850); or (e) war weariness costs it at least `PEACE_WW_AMENITIES` amenities (CITY-500). Terms, built with `peaceSuggest`: at score 20+ it demands diplomacy.md's tier for its score; -19 to 19, white peace; -20 or less, it offers the tier for the enemy's score, never its original capital. With a city-state in its `directWars` (CS-800), it proposes empty peace terms on the first turn CS-830 would accept them.
- **AI-840** **Treaties** (phase 4). Proposals: friendship after `DOF_HOLD_TURNS` consecutive turns at attitude `>= DOF_PROPOSE` (`dofHold.<civ>`), never to its `warTarget` or an Untrustworthy civilization; defensive pact (`abl.defensive_pact`) to a friend at attitude `>= PACT_PROPOSE` when the AI is in `defend`, at war, or has less total power than some met major; alliance (`abl.alliance`) at attitude `>= ALLIANCE_PROPOSE` with a friendship at least `ALLIANCE_FRIENDSHIP_MIN_TURNS` old. Notice (DIP-980): `CancelTreaty {target, kind}` with kind `friendship` when attitude `< DOF_KEEP`, `defensivePact` (a separately signed pact) when `< PACT_KEEP`, `alliance` when `< ALLIANCE_KEEP`, each only on a record without notice; when several apply, friendship first (it also ends the alliance, DIP-580). **Joint war** (`abl.joint_war`): while in `buildup` against major T, to a met major Z that owns a tile adjacent to a tile T owns, only on a turn when its operation's gather is complete (AI-500), its own `DeclareWar` on T would pass AI-470 items 1 to 6, and DIP-600 holds (3+ living majors; a denunciation of T by it or Z at least `FORMAL_WAR_DENOUNCE_TURNS` old). On acceptance (at once by an AI, DIP-960; during the human's turn, DIP-710) both declare war on T (DIP-610); on its next turn the AI's posture becomes `attack` and the operation enters `march` without the launch test (table 3.13). A declined joint war leaves the operation to AI-510. Cooldowns per partner: `DOF_COOLDOWN` (friendship), `JOINT_WAR_COOLDOWN` (joint war).
- **AI-850** **Victory denial.** A major X other than the AI is **close to victory** when diplomacy.md's `attitude.close_to_victory` condition holds for it (table 3.2 of diplomacy.md, enabled victory types only; read with diplomacy.md's `closeToVictoryStage`, DIP-965): **imminent** (a VIC-620 warning of X is active) or **near**. An AI at attitude `<= UNFRIENDLY_MAX` toward a close-to-victory X (Unfriendly or Hostile, ruling B11) takes X as its `denialTarget` when it holds none and fewer than `victoryDenialMax` (victory-flow.md table 3.4) other AIs hold `denialTarget = X` (AI-040 (b); AIs plan in turn order, so the earlier claims first); among several such X it takes the imminent one first, then the lowest `CivId`. It keeps `denialTarget` while X is close to victory and either its attitude stays `<= UNFRIENDLY_MAX` or it is at war with X; otherwise it clears it. Toward its `denialTarget` the AI adds `MOT_DENIAL_WARNING` (imminent) or `MOT_DENIAL_CLOSE` (near) to motivation (table 3.12), scores X's victory city +20 in table 3.14 (from `victoryProgress`: the city building `proj.utopia`, the city with most space-component progress, or the original capital X captured last), proposes no deal giving X gold or resources (AI-820), and denounces X when DIP-970 permits (AI-810).

### 2.22 City-states and Free Cities

- **AI-860** **City-state planner.** Units use AI-560 to AI-600 with every move ending within `CS_LEASH` of its territory (CS-150), attacking hostile units there (suzerain's enemies included, CS-800), else returning home. City-state units skip AI-550's capture step and AI-580's 0-HP City Center candidates and never pillage (CS-150). Production (CS-110), first that applies: (1) at war or with a hostile unit within 3 of its border, below `CS_UNIT_CAP`: its best unit; (2) the next walls; (3) its district on the AI-360 step 3 tile ("no focus" column, AI-350); (4) that district's buildings; (5) units to the cap. Then `SetAIMemory`, `EndTurn` (CS-160).
- **AI-870** **Envoys and levies.** Each unspent envoy goes, one at a time with re-scoring, to the met city-state with the best `ENVOY_SCORES` sum: 10 for the first envoy there, 6 on reaching 3, 5 on reaching 6, +8 if it makes the AI suzerain or ends a rival's suzerainty, +4 if the AI is suzerain with a rival within 1 envoy, x `ENVOY_FOCUS_MULT`% for a matching type (scientific: science; cultural: culture; militaristic or industrial: domination), -3 if nearer a rival's capital than its own. While the AI is suzerain of a contested city-state (a rival within 1 envoy of it), it keeps `difficultyRow(state, ctx).aiEnvoyKeep` envoys unspent (victory-flow.md table 3.4). Quests worth under `QUEST_MAX_TURNS` turns of a unit's time give `+QUEST_BONUS` to their candidate. The AI levies (CS-700) a city-state it is suzerain of when it is at war with, or in `buildup` against, a target that owns a city within `LEVY_RANGE` of the city-state's City Center, and its gold minus `levyPrice` is at least the reserve (AI-330).
- **AI-880** **Free Cities planner** (loyalty.md section 8): units never move or melee; each Free City whose walls stand (UNIT-650, UNIT-670) strikes the visible enemy unit within `CITY_STRIKE_RANGE` with the lowest HP (ties lowest ID); a Free City without standing walls does not strike; then `SetAIMemory`, `EndTurn`.

### 2.23 Barbarians

- **AI-890** **Roles.** Spawns, camps, guards, unit types, sacking and entry limits are world.md's (ruling B6; WORLD-130, WORLD-200 to WORLD-330, WORLD-350). A camp's **guard** is the unit named by `world.camps[t].guard`: it never moves or attacks (WORLD-350), and the planner issues no command for it. Every other barbarian unit is a **raider** whose **home** is `world.homes[unit]` (WORLD-290): its camp tile, or for a rebel (CITY-480, WORLD-280) its city. A unit without an entry is homeless (AI-910).
- **AI-900** **Raiders** act ranged first, then the others, each group in ascending `UnitId`, on the barbarian visible set (MAP-940). Each takes the first item that applies, then ends its turn: (1) below `BARB_PILLAGE_HP`: `Pillage` its tile if possible, else move to a reachable pillageable tile within `RAIDER_RANGE` of home and pillage it (UNIT-970; `PILLAGE_COST` may use all its movement), else head home (AI-910); (2) capture a reachable lone civilian (UNIT-760); (3) attack the best AI-580 target within `RAIDER_RANGE` of home when the predicted damage dealt is at least the damage taken; a City Center only with a melee unit whose predicted attack brings it to 0 HP (a sack, WORLD-330), never with a ranged raider; (4) pillage a reachable improvement or district within range; (5) move toward the nearest visible non-barbarian unit, improvement or city within range; (6) head home. Naval raiders (WORLD-230) rank embarked units and Traders first in (2) and (3), and take coastal raids (UNIT-970) in (1) and (4).
- **AI-910** **Home and leash.** Heading home moves the raider by `findPath` toward its home: a raider whose home camp has no guard enters the camp tile and becomes its guard (WORLD-300); with a guard it stops on a tile adjacent to the camp; a rebel stops within 1 of its city. A raider never ends a move more than `RAIDER_RANGE` from its home (camp tile or rebel city), and every move obeys world.md's entry limits (WORLD-300, WORLD-320). A homeless unit measures `RAIDER_RANGE` from its current tile, and in place of heading home moves toward the nearest camp in `world.camps` with no guard and enters it, else stays where it is.

### 2.24 Difficulty

- **AI-920** Bonuses are victory-flow.md's (ruling B5; table 3.4, VIC-110 to VIC-160; table 3.19 below). Logic is identical on every level except AI-850 (`victoryDenialMax`), AI-870 (`aiEnvoyKeep`), AI-930 (`aiTopChoices`) and AI-940 (`ratioHumanDivisorPct`); table 3.12 reads `aiWarMotivation`.
- **AI-930** **Top choices.** With the difficulty's `aiTopChoices` = n above 1 (victory-flow.md table 3.4), production picks uniformly among the n best jittered utilities (`int(rng, 0, min(n, candidates) - 1)`, ranks from best).
- **AI-940** Against the human, table 3.12's power ratio is divided by `difficultyRow(state, ctx).ratioHumanDivisorPct / 100` (victory-flow.md table 3.4), so AI yield bonuses do not also make the AI more warlike.

### 2.25 Debug overlays

- **AI-950** With `debug` on (ARCH-140 `init`), `ai/debug.ts` returns an `AIDebugInfo` with every batch: the table 3.20 layers for the civilization planned and the refused-command log. Production builds never compute it.
- **AI-960** The debug panel (`client/debug`) shows each layer as a map overlay or side panel for any AI civilization; it never changes the state.

### 2.26 Headless acceptance

- **AI-970** AI work packages are accepted on table 3.21's rows, run by `tools/sim.ts` (ARCH-970) with `SyncAIHost` and measured as testing-balance.md table 3.13 states (TEST-710): that table's batches (game counts, seeds, map settings), cadence and status apply. Rows with status gate (G1 to G4, G13 to G15, G17, G19, G20) must pass; rows with status WARN (G5 to G12, G16, G18) are reported by the ai.md collector `tools/sim/metrics/ai.ts` (TEST-490) against table 3.21's thresholds and, like every WARN, do not block acceptance (TEST-500).
- **AI-980** An exception in AI code, a divergence (ARCH-530), `aiBlockerUnresolved` or an invariant failure fails every gate.
- **AI-990** Gate G19 (testing-balance.md TEST-720) governs `setup.flags.continentsTwoPlusTwo` (ruling B8): the flag stays false, and may default to true only after two consecutive weekly TEST-720 passes (map.md MAP-120).

## 3. Data tables

Table 3.2 is a reading guide to civilizations.md table 3.2 (`LeaderDef` in `civs.json`), which is the only copy of leader values, and table 3.19 one to victory-flow.md table 3.4, the only copy of difficulty values (VIC-150); tables 3.3 to 3.18 and the list-valued rows of section 4 are `data/rules/ai.json` (`Ruleset.ai`, a contract addition, section 8); scalar constants are `data/rules/constants/ai.json` (ARCH-760). All are tunable data (ruling D4).

### 3.1 Major planner phases (AI-020)

| # | Phase | Module (ARCH-130) | Commands | Cap |
|---|---|---|---|---|
| 1 | View, power, influence, threat, danger | `view`, `maps` | — | `AI_VIEW_UNITS_CAP` |
| 2 | Pending decisions (AI-060) | `cities`, `strategy`, `religion`, `diplomacy` | `ResolveCapture`, `ChooseVillageReward`, `ChooseDedication`, `FoundPantheon`, `FoundReligion`; for a human seat the planner plays, `AnswerFreeCity`, `RespondProposal` | — |
| 3 | Focus, motivation, victory denial, posture, operations, war and peace | `strategy`, `diplomacy` | `Denounce`, `DeclareWar`, `Propose` (peace) | `AI_SIM_TARGETS_MAX` simulations |
| 4 | Proposals and treaty notice | `diplomacy` | `Propose`, `CancelTreaty` | `AI_PROPOSALS_PER_TURN` |
| 5 | Research | `research` | `SetResearch` | 40 candidates |
| 6 | Policies | `policy`, `research` | `AdoptPolicy`; `SetResearch` before the Rationalism finisher (AI-270) | — |
| 7 | Religion | `religion` | `EnhanceReligion`, `PurchaseItem` (faith), `LaunchInquisition` | — |
| 8 | Great-person offers | `greatpeople` | `RecruitGreatPerson`, `PassGreatPerson`, `PatronizeGreatPerson` | — |
| 9 | City-states | `citystates` | `SendEnvoy`, `LevyMilitary` | — |
| 10 | Cities | `cities` | `SetQueue`, `PurchaseItem`, `PurchaseTile`, `SetCityFocus`, `SetSpecialists`, `UpgradeUnit` | `AI_PURCHASES_PER_TURN` |
| 11 | Military units | `tactics`, `naval` | `Promote`, `CityStrike`, `EncampmentStrike`, `MeleeAttack`, `RangedAttack`, `MoveUnit`, `SwapUnits`, `Pillage`, `DisbandUnit`, Legion `BuildImprovement`, `BuildRoad`, `RemoveFeature` (AI-395); `ChooseVillageReward` after a move that made an offer (AI-060) | `AI_KILL_TARGETS_MAX`, `AI_ATTACKERS_MAX` |
| 12 | Civilians and scouts | `settle`, `builders`, `trade`, `religion`, `greatpeople`, `explore` | `MoveUnit`, `FoundCity`, build actions, `StartTradeRoute`, `ChangeTradeRoute`, `CancelTradeRoute`, `RehomeTrader`, `SpreadReligion`, `ActivateGreatPerson`; `ChooseVillageReward` after a move that made an offer (AI-060) | `AI_SETTLE_CANDIDATES_MAX`, `AI_PATH_CALLS_CAP` |
| 13 | Late blockers (AI-060), memory, end | `cities`, `strategy`, `religion`, `research`, `tactics`, `memory` | `ResolveCapture`, `ChooseVillageReward`, `SetQueue`, `SetResearch`, `FoundPantheon` and the other phase 2 commands for blockers that arose this turn; for a human seat the planner plays, `SetUnitOrder` (`skip`); `SetAIMemory`, `EndTurn` | — |

Promise requests (AI-825) are `Propose` commands of phase 4.

### 3.2 Leader fields read by ai.md (civilizations.md table 3.2; AI-100)

civilizations.md table 3.2 holds every value (CIV-900 to CIV-930); this table only says how ai.md reads each field.

| `LeaderDef` field | Stored as | Read here as | Used by |
|---|---|---|---|
| `aiPersonality.expansion` | percent | `expansion` = `pers.expansion / 100` (jittered, AI-100) | Settler value (table 3.7) |
| `aiPersonality.aggression` | percent | `aggression` = `pers.aggression / 100` | motivation (table 3.12), peace reserve (AI-310), `milWeight` (table 3.6), beliefs (table 3.18) |
| `aiPersonality.science` | percent | `science` = `pers.science / 100` | science value (AI-140), Campus planning weight (AI-360) |
| `aiPersonality.builder` | percent | `builder` = `pers.builder / 100` | building and wonder value (AI-140, table 3.7) |
| `aiPersonality.loyalty`, `warmongerHate`, `greed` | percent | not read by ai.md | diplomacy.md DIP-140, DIP-250, DIP-740 |
| `religionWeight` | tenths | `religionWeight` = value / 10 (CIV-915) | faith weight (AI-140, table 3.4), Holy Site (AI-360, AI-710, table 3.6), Stonehenge tier (table 3.9) |
| `cityTarget` | cities | at or above this many cities, Settler value x `CITY_TARGET_OVER_PCT` / 100 | table 3.7 |
| `focusPref {domination, science, culture}` | score | `focusPref[T]` (CIV-920; preferred type = highest) | AI-110, AI-115, table 3.5 |
| `policyOrder` | 4 tree IDs | personality rank 4, 3, 2, 1 | AI-750 |

### 3.3 Yield weights (`FOCUS_WEIGHTS`, value points per unit per turn; AI-140)

| Focus | Food | Production | Gold | Science | Culture | Faith |
|---|---|---|---|---|---|---|
| domination | 1.5 | 1.5 | 1.0 | 1.0 | 0.8 | 0.5 |
| science | 1.5 | 1.2 | 0.8 | 1.5 | 0.8 | 0.5 |
| culture | 1.5 | 1.2 | 0.8 | 1.0 | 1.5 | 0.8 |
| `balanced` (player automation, city-states) | 1.5 | 1.0 | 1.0 | 1.0 | 1.0 | 0.5 |

### 3.4 Gold-equivalents (`GOLD_EQUIVALENTS`; AI-140, AI-060, AI-615, AI-770)

| Item | Gold |
|---|---|
| Gold; faith; food; science or culture; production (lumps) | 1; `(religionWeight + 1) / 2`; 1.5; 2; 4 |
| Eureka on T (0 if known or boosted); random eureka | `EUREKA_PERCENT`% of T's effective cost (TECH-200, tenths) / 10 x 2; mean over the pool |
| Free building; free unit | cost x 4 (0 if present); cost x 4 (military x 0.3 above the military target) |
| Wonder production `pct` | `pct`% of the target site's cost x 4 (0 without a site) |
| Population point (`reward.population`, grants) | 60 |
| Map reveal (`reward.map`) | 2 per tile it reveals that the AI has not explored |
| Experience (`reward.experience`) | 15 if it gives the unit a new level (UNIT-840), else 5 |
| Promotion level on N units; envoy; tile | 15 x N; 40; 20 |
| Heal (`heal` grant) | 0.5 per HP restored, summed over the units healed |
| Great person (`greatPerson` grant) | `personValue` (AI-770) of the class's first offered person; a `greatPerson` grant inside that person's own value counts 0 |
| `gpPoints` | amount / the class's current cost x the value of the class's first offered person |
| Great Prophet; `prophetPoints` | 200 while a religion can still be founded and the AI has none, else 0; amount / the current prophet cost x that value |
| Loyalty point | 2 in a city with negative change, else 0 |
| Per-turn yield (legacy, Great Work, trade capacity at its route's value) | value points x `LUMP_TURNS` x 2 |
| Era score point | `ERA_SCORE_VALUE x LUMP_TURNS` |

### 3.5 Victory focus review (AI-110)

| Term | Science | Culture | Domination |
|---|---|---|---|
| Progress | `5 x (own techs - mean of known living majors)`, ±30 | `8 x (own policies - mean)`, ±30 | power vs weakest reachable rival ≥ 1.5: +30, ≥ 1.2: +15, ≥ 0.8: 0, else -20; +20 per foreign original capital held |
| Feasibility | -40 after turn 100 if a known rival has 4+ more techs | -40 after turn 100 if a rival has 4+ more policies | -60 if no rival is reachable by land and AI-640 cannot apply |
| Base | `focusPref.science` | `focusPref.culture` | `focusPref.domination` |

### 3.6 Research values per unlock (`RESEARCH_VALUES`; AI-250)

`milWeight` = aggression x (1.5 in `buildup`, `attack`, `defend`; 1.3 with domination focus; else 1).

| Unlock (technology.md table 3.2) | Value |
|---|---|
| Military unit that becomes the AI's best of its class | 6 x `milWeight`, +6 if its template slot is empty |
| `unit.trader`; `abl.trade_capacity` | 8; 8 |
| District type | 10 x table 3.9 focus weight / 100 (districts-buildings-wonders.md); Holy Site x `religionWeight`; Harbor 0 without a coastal city |
| Building | its table 3.7 value in the AI's median-production city; walls 3 (6 once a hostile civilization is met) |
| Wonder not yet built | its tier value (table 3.9) |
| Improvement; improvement upgrade (`abl.farm_upgrade` and the other upgrade abilities) | 2 + 1 per own tile it improves, max 8; 1 per own improvement of the type, max 8 |
| Strategic resource reveal | 4 (+4 in `buildup`, `attack`, `defend`) |
| `abl.embark_land` | 6 if a settle target, operation or reachable rival needs water, else 1 |
| `abl.ocean`; `abl.sea_trade`; `abl.urban_defenses` | 6 Continents, 2 Pangaea; 3; 6 (+6 at war) |
| `abl.build_road`, `abl.remove_woods`, `abl.remove_rainforest`, `abl.remove_marsh` | 2 |
| Any other ability (content-registry.md 3.17) | 1 |
| Space components (counted once) | 60 science focus, 20 otherwise |
| First tech of a new era | +`ERA_SCORE_VALUE` |

### 3.7 Production values (AI-290)

| Item | Value |
|---|---|
| `unit.settler` | `SETTLER_VALUE x expansion x clamp(bestSiteScore / capitalSiteScore, 0.6, 1.2)` when AI-240 passes; x `CITY_TARGET_OVER_PCT` / 100 at or above `cityTarget` cities (table 3.2) |
| `unit.builder`; `unit.trader` | `BUILDER_VALUE x max(0, wantedBuilders - owned - queued)`; `TRADER_VALUE x max(0, capacity - owned - queued)` |
| Military or naval unit | `MIL_VALUE x max(0, target - owned - queued)` (AI-310, AI-630) + `MIL_EMERGENCY` in a threatened city lacking a garrison or second defender, or under AI-620 (1) |
| Building | weighted yield delta (AoE: x own City Centers newly reached) + `GPP_VALUE` per point (x2 focus class) + `SPECIALIST_SLOT_PCT`% of a specialist per slot + housing (AI-430) + `AMENITY_VALUE` per needed amenity + `LOYALTY_POINT_VALUE` per point where change is negative − maintenance x gold weight + `EUREKA_BUILD_BONUS` if it completes an unboosted eureka on the research path + era score (AI-160) + `SCIENCE_PREP_VALUE` for AI-130's Factories |
| Walls | `WALLS_THREAT_VALUE` (threatened, or within 6 of a hostile city); `WALLS_CAPITAL_VALUE` (capital, hostile met); else `WALLS_BASE_VALUE` |
| District | `DISTRICT_VALUE_SCALE x buildValue / 10` (AI-370) + `SCIENCE_PREP_VALUE` for AI-130's Industrial Zones |
| Wonder | tier value x builder + era score |
| Repair | 2 x the lost yield value |
| Victory project | utility `VICTORY_PROJECT_UTILITY` (matching focus) or `VICTORY_PROJECT_UTILITY_OTHER` |

### 3.8 Army template (AI-500; ruling B11)

| Slot | Classes | Min / target | Ancient era | Typical type, Classical / Medieval / Renaissance / Industrial / Modern |
|---|---|---|---|---|
| Line | melee, anti-cavalry | 3 / 4 | 3 / 4 | Swordsman (Legion) / Man-at-Arms, Pikeman / Musketman, Pike and Shot / Line Infantry / Infantry, AT Crew |
| Ranged | ranged | 1 / 2 | 2 / 2 | Archer / Crossbowman / Crossbowman / Field Cannon / Machine Gun |
| Siege | siege | 2 / 2; 3 / 3 Modern or vs a city with an Encampment | none buildable | Catapult / Trebuchet / Bombard / Artillery / Artillery |
| Cavalry | light, heavy | 1 / 1 | 1 / 1 | Horseman / Knight, Courser / Knight / Cuirassier, Cavalry / Tank |
| Landing minimums (AI-640) | | line 2, siege 1, 4 land units; 2 warships | | |

Each slot uses the best `canTrain` type of the class; line units are anti-cavalry when the target shows 2+ cavalry. A slot whose class has no `canTrain` type (no tech, or no free resource slot, UNIT-940) counts as filled (AI-500). AI-510's extras add to the siege and line targets; the line target with extras never exceeds `LINE_SLOT_MAX` (4, ruling B11's 3 to 4 melee or anti-cavalry units).

### 3.9 Wonder tiers (AI-320; A, B, C = `WONDER_VALUE_A`, `WONDER_VALUE_B`, `WONDER_VALUE_C`)

| Wonder | Dom. | Sci. | Cul. | Wonder | Dom. | Sci. | Cul. |
|---|---|---|---|---|---|---|---|
| `won.stonehenge` (+1 tier at `religionWeight` 2; never once a prophet is claimed or impossible) | C | C | B | `won.angkor_wat` | B | B | B |
| `won.hanging_gardens` | B | B | B | `won.alhambra` | A | C | B |
| `won.pyramids` | B | B | A | `won.forbidden_city` | B | B | A |
| `won.oracle` | C | B | A | `won.venetian_arsenal` (naval share 25%+) | B | C | C |
| `won.great_library` | C | A | B | `won.oxford_university` | C | A | C |
| `won.colossus` (coastal) | C | B | B | `won.ruhr_valley` | A | A | B |
| `won.colosseum` | B | C | A | `won.big_ben` | B | B | B |
| `won.terracotta_army` | A | C | C | `won.broadway` | C | C | A |
| `won.machu_picchu` | B | B | B | `won.estadio_do_maracana` | C | C | A |

### 3.10 Settle-site terms (`SETTLE_TERMS`; AI-200)

| Term | Value |
|---|---|
| `ringW(d)` | 1.5, 1.0, 0.5 for d = 1, 2, 3 |
| `tileValue(x)` | `1.5 x food + production + 0.5 x gold + science + 0.5 x culture + 0.5 x faith`; +6 for a luxury the AI lacks and no other target claims, +1 for one it has, +3 revealed strategic, +1 bonus resource |
| `siteBonus` | fresh water +8; coastal +4; Hills +5; on a luxury -4; on a bonus resource -2 |
| `spacing` | distance to the nearest own City Center 4: 0; 5: 6; 6: 8; 7: 4; 8: 2; 9+: 0; x2 if that city is the capital |
| `districtTerm` | `PLAN_SETTLE_FACTOR x` (best Campus + Commercial Hub + Industrial Zone adjacency within 3, City Center assumed on t), tenths / 10 |
| `loyaltyTerm` | band `stable` 0; `declining` `3 x change / 10` (`change` in tenths from `foundingLoyalty`, LOY-810: −40 gives −12) |
| `eraTerm` | era score the founding would earn (AI-160) |
| `borderPenalty`; `campPenalty` | 15 within 2 of a foreign major's territory; 10 per known camp (AI-040) within 3 |

### 3.11 Builder jobs (AI-380)

| Job | Score |
|---|---|
| Improve | weighted yield gain of the best valid improvement + 2 if worked + housing value + `BUILDER_LUXURY_BONUS` for a missing luxury source (+`AMENITY_JOB_BONUS` if a city lacks amenities) + `BUILDER_STRATEGIC_BONUS` for a source of a resource with no free slot or none owned + `EUREKA_BUILD_BONUS` for an unboosted eureka |
| Repair | 2 x the improvement's yield value |
| Road between two own cities within 8 tiles without a road path (next tile of the shortest path) | `BUILDER_ROAD_SCORE` |
| Chop or harvest (AI-390) | the advanced item's utility x turns saved |

### 3.12 Motivation terms (`MOTIVATION_TERMS`; AI-440, AI-460)

Reason keys are section 7's; "—" marks a term that is never positive.

| Term | Value | Reason |
|---|---|---|
| Base | -15 | — |
| Aggression | `floor((33 x (pers.aggression - 100) + 50) / 100)` | `AI_REASON_HOSTILITY` |
| Power ratio r (own / target total power; AI-940) | > 5: +20; > 2: +10; > 1.4: +4; > 1.2: +2; ≥ 0.8: -5; ≥ 0.6: -10; ≥ 0.4: -20; else -40 | `AI_REASON_WEAKNESS` |
| Score ratio (target / own) | > 2: +15; > 1.5: +10; > 1.25: +5 | `AI_REASON_HOSTILITY` |
| Each other major at war with the AI | -20 | — |
| Nearest City Centers apart | > 20: -10; > 14: -8; > 10: -3; < 6: +5 | `AI_REASON_FORWARD_SETTLING` |
| No land path | -50 without a possible landing, -15 with one | — |
| AI's band toward the target | Hostile +10; Unfriendly +5; Friendly -5; friendship -10; pact -15 | `AI_REASON_HOSTILITY` |
| Target founded a city within 5 of an own city in the last 30 turns | +10 | `AI_REASON_FORWARD_SETTLING` |
| Best target city `changeGarrisoned >= 0`; all reachable at or below `10 x RAZE_LOYALTY_CHANGE` (`changeGarrisoned` in tenths, LOY-820) | +5; -5 | `AI_REASON_WEAKNESS` |
| Target holds a city the AI founded | +15 | `AI_REASON_RECONQUEST` |
| Target refused an AI demand (timer `refusedDemand.<civ>`, 30 turns) | +5 | `AI_REASON_HOSTILITY` |
| Unique-unit window: the AI can train its REG-110 unique unit (`canTrain`; not obsolete, ruling B10) and owns at least `UNIQUE_WINDOW_UNITS` of it | `MOT_UNIQUE_WINDOW` | `AI_REASON_WEAKNESS` |
| Victory denial: the target is the AI's `denialTarget` (AI-850) | `MOT_DENIAL_WARNING` (imminent) or `MOT_DENIAL_CLOSE` (near) | `AI_REASON_VICTORY_DENIAL` |
| Difficulty | `aiWarMotivation` (victory-flow.md table 3.4) | — |

### 3.13 Posture transitions (AI-450)

| From | To | Condition |
|---|---|---|
| any | `defend` | at war with a major or the Free Cities and, at some own city, hostile power within `DEFEND_RADIUS` ≥ `DEFEND_RATIO`% of own power there; or an own city below `DEFEND_CITY_HP_PCT`% HP; or a city lost this turn |
| `peace` | `buildup` | AI-460 finds a target |
| `buildup` | `attack` | gather complete and either the launch passed (AI-510) with war declared or already existing (a Free City), or AI-480 applies, or a joint war it proposed against the target was accepted (AI-840) |
| `buildup` | `peace` | gather incomplete after `BUILDUP_MAX_TURNS`; AI-510's give-up; motivation below 0; attitude toward the target Friendly or better; or AI-470 item 2 or 4 fails. `plannedWar` and `operation` become null and AI-510's extras return to 0. A motivation between 0 and the band threshold keeps `buildup` (no declaration while AI-470 item 3 fails) |
| `attack` | `attack` | capture with a successful retarget (AI-530) |
| `attack` | `peace` | operation aborted or ended (AI-530), or peace made with the target; the war lasts until peace (AI-830) |
| `defend` | `postureBeforeDefend` | no hostile military unit within `DEFEND_RADIUS` of any own city for `DEFEND_QUIET_TURNS` turns (`defendQuiet`) |

### 3.14 Siege target score (AI-490, AI-530)

`100 - 3 x marchTurns - 2 x (cityCS - own best line CS) + 30 (original capital, domination focus) + 15 (changeGarrisoned >= 0) - 20 (changeGarrisoned <= 10 x RAZE_LOYALTY_CHANGE) + 20 (victory-denial city, AI-850) + 10 (wall HP 0) + 15 (founded by this AI)`, with `marchTurns` as AI-490 defines it (the reference type's path turns from `rally(C)` when choosing, the slowest assigned unit's afterwards), `cityCS` from `cityStrength` and `changeGarrisoned` from `captureLoyaltyPreview(C, civ)` in tenths (LOY-820).

### 3.15 `simulateSiege` (AI-510)

Expected values at roll 100 from `D(d)` only (`D(d)` is units-combat.md table 3.9's roll-100 damage for difference d); `predict` is not called, and strengths include only the terms this table lists (no terrain, fortification, flanking, support, promotions or effects). No RNG. The simulation uses the operation's assigned units at their current HP and the hostile military units visible within 2 of the target city. Within every step units act in ascending `UnitId`; "lowest HP" ties go to the lowest `UnitId`. A unit's strength S is its CS (bombard in step 1, RS in step 2) minus its wound penalty (UNIT-540). `cityCS_t`, recomputed before each attack, is the city's CS without walls (`cityStrength` without its wall and wound parts) + `WALL_CS_PER_TIER x tier` while walls stand and the owner does not know `tech.steel` (UNIT-650), − the city's wound penalty (UNIT-540 with maximum HP `CITY_MAX_HP`). Wall HP and its maximum are UNIT-650's (`WALL_HP_ANCIENT`, `WALL_HP_MEDIEVAL`, `WALL_HP_RENAISSANCE` by tier; `WALL_HP_URBAN` with Urban Defenses); wall damage rates are units-combat.md table 3.7's `WALL_RATE_*` constants. Active units are alive and have no retreat counter. Each simulated turn t = 1 to `SIEGE_PREDICT_TURNS`:

| Step | Rule |
|---|---|
| 1 Siege | each active siege unit: `d = D(S - cityCS_t)`; walls standing: walls lose `max(1, roundHalfUp(d x WALL_RATE_SIEGE, 100))`, else city HP loses d (not below 0) |
| 2 Ranged | each active ranged unit: `D(S - RANGED_VS_STRUCTURE_PENALTY - cityCS_t)` (naval ranged without the penalty, UNIT-520); walls lose `max(1, roundHalfUp(D x WALL_RATE_RANGED, 100))`, else city HP |
| 3 Capture | city HP 0 and an active melee-capable unit that has not attacked this turn: captured at t |
| 4 Melee | each active melee-capable unit allowed to attack the city (walls down; or Ancient Walls standing, the unit of the melee or anti-cavalry class, and a siege unit bombarded in step 1 this turn or the operation has no siege unit; cavalry, recon and naval melee never attack standing walls) whose retaliation `D(cityCS_t - S)` is below its HP − `SIM_MELEE_SAFETY`: deals `D(S - cityCS_t)` (to standing walls at table 3.7's rate, else to city HP) and takes the retaliation; captured at t if city HP reaches 0 and the attacker survives or another active melee-capable unit has not attacked |
| 5 Defence | walls standing: the city strikes the active unit with the lowest HP with its UNIT-670 strike strength against that unit's CS − wound penalty (+`SIEGE_VS_STRIKE_BONUS` for siege, UNIT-520); then each hostile unit, in ascending `UnitId`, attacks the active unit with the lowest HP once with its CS (RS for ranged, bombard − `BOMBARD_VS_UNIT_PENALTY` for siege) minus its wound penalty against the target's CS − wound penalty; no retaliation is simulated; damage is capped at the target's HP |
| 6 Losses | units at 0 HP are lost. Then each surviving unit with a retreat counter decrements it and heals `HEAL_OTHER` (max 100); each other unit below `SIM_RETREAT_HP` gets counter `SIM_RETREAT_TURNS`. A unit whose counter reaches 0 is active again whatever its HP and is checked again at the end of the next turn |
| 7 Heal | the city heals `CITY_HEAL` HP, up to `CITY_MAX_HP`, unless `SIM_BESIEGE_UNITS` active melee-capable units remain and, if coastal, the army has `ceil(water neighbours / 3)` ships |

Output: the capture turn or none, and units lost.

### 3.16 Promotion order (AI-660)

| Class | Order |
|---|---|
| melee | `promo.battlecry`, `promo.tortoise`, `promo.urban_warfare`, `promo.elite_guard` (garrisons start with `promo.tortoise`) |
| anti-cavalry | `promo.echelon`, `promo.thrust`, `promo.schiltron`, `promo.choke_points` |
| ranged | `promo.volley`, `promo.arrow_storm`, `promo.garrison`, `promo.suppression` |
| siege | `promo.grape_shot`, `promo.shells`, `promo.crew_weapons`, `promo.forward_observers` |
| light cavalry | `promo.coursers`, `promo.caparison`, `promo.double_envelopment`, `promo.pursuit` |
| heavy cavalry | `promo.charge`, `promo.barding`, `promo.marauding`, `promo.breakthrough` |
| recon | `promo.alpine`, `promo.ranger`, `promo.spyglass`, `promo.ambush` |
| naval melee | `promo.embolon`, `promo.helmsman`, `promo.reinforced_hull`, `promo.auxiliary_ships` |
| naval ranged | `promo.bombardment`, `promo.line_of_battle`, `promo.rolling_barrage`, `promo.coincidence_rangefinding` |

### 3.17 Memory keys (AI-050)

Diplomacy's cooldowns (DIP-025 keys `proposal`, `decline:<kind>`, `demand`, `promise:<id>`) live in diplomacy.md's views and are read there, never copied here.

| Key | Kind | Meaning |
|---|---|---|
| `requeue.<cityId>`, `plan.<cityId>` | timer | next queue review (AI-280); next `TileClaimed` re-plan (AI-350) |
| `dof.<civId>`, `pact.<civId>`, `alliance.<civId>`, `jointWar.<civId>`, `gift.<civId>`, `peace.<civId>` | timer | next allowed proposal of that kind to that civilization (AI-820, AI-830, AI-840) |
| `refusedDemand.<civId>`; `focusReview`; `slotRaise` | timer | end of the +5 term; next focus review; first turn a template slot may be raised again (AI-510) |
| `pers.expansion`, `pers.aggression`, `pers.science`, `pers.builder` | number | jittered personality, percent (AI-100) |
| `capitalSiteScore`; `defendQuiet`; `dofHold.<civId>` | number | capital site score x10; quiet turns in `defend`; consecutive turns at `DOF_PROPOSE` or more |
| `slot.siege`, `slot.line`; `settleTarget.<unitId>`; `settlerIdle.<unitId>`; `scoutDone` | number | template extras (AI-510); a Settler's target tile; its turns without target; 1 when no frontier is left |
| `campTarget`; `denialTarget`; `denialWar.<civId>` | number | `TileIndex` of the camp being cleared (AI-615); the `CivId` held for victory denial (AI-850); 1 when the war on that civilization was declared on its `denialTarget` (AI-470, AI-830) |

### 3.18 Belief values (`BELIEF_VALUES`, per turn before weights; AI-710, AI-720)

"Own" counts queued Settlers' cities and planned Holy Sites.

| Belief | Value | Belief | Value |
|---|---|---|---|
| `bel.earth_spirits` | 1 faith per Desert, Tundra, Snow next to own Holy Sites | `bel.sacred_path` | same for Rainforest, Marsh |
| `bel.stone_circles` | 2 faith per own Quarry or improvable Stone, Marble | `bel.fertility_rites` | 10% of own food surplus + a Builder / `LUMP_TURNS` |
| `bel.river_goddess` | 2 amenities, 2 housing per own Holy Site on a river | `bel.city_patron_goddess` | 0.3 x 25% of production of own cities without specialty districts |
| `bel.divine_spark` | 1 point per own Holy Site, Campus, Theater Square | `bel.god_of_the_forge` | 25% of 20% of production while Ancient or Classical |
| `bel.god_of_the_sea` | 1 production per own or improvable sea resource | `bel.tithe`; `bel.pilgrimage` | 2 gold; 2 faith per own following city + 1 per foreign city in range of 2 own cities |
| `bel.world_church`; `bel.cross_cultural_dialogue` | 1 culture; 1 science per 4 expected followers | `bel.work_ethic`; `bel.choral_music` | 2 production; 2 culture per Shrine, 4 per Temple |
| `bel.feed_the_world` | 2 food, 1 housing per Shrine; 4 food per Temple | `bel.jesuit_education` | 2 per own city with a Campus or Theater Square |
| `bel.meeting_house`; `bel.wat`; `bel.dar_e_mehr`; `bel.stupa` | 3 faith + 3 production; science; culture; 1 amenity per Holy Site with a Temple | `bel.scripture` | 4 if a foreign-religion city is in range of an own city, else 2 |
| `bel.holy_order` | 25% of Missionary and Inquisition faith of the last 20 turns / 20 | `bel.defender_of_the_faith`; `bel.crusade` | 6 x (2 - aggression); 8 if aggression ≥ 1.2 and a neighbour's city follows its religion, else 1 |

### 3.19 Difficulty behaviour (AI-920 to AI-940)

Every difficulty number is victory-flow.md table 3.4's (VIC-150), read through `difficultyRow(state, ctx)` (ARCH-450) and never copied here. Bonuses: `aiYieldPct` and `aiGrowthPct` (VIC-160; Chieftain's negative production percentage applies to wonders too, DIST-820), `aiExtraStartUnits` (VIC-110), `aiStartPromotions` (VIC-120, picked by AI-660), `warGraceTurn` (VIC-180, AI-470), and the human's barbarian bonus (UNIT-530). The behaviour fields ai.md reads from the same rows (VIC-200):

| `DifficultyDef` field | Read by | Meaning here |
|---|---|---|
| `aiTopChoices` | AI-930 | production picks uniformly among this many best utilities |
| `aiWarMotivation` | table 3.12 | added to every war motivation |
| `victoryDenialMax` | AI-850 | AIs that may hold the same `denialTarget` at once |
| `aiEnvoyKeep` | AI-870 | envoys a suzerain of a contested city-state keeps unspent |
| `ratioHumanDivisorPct` | AI-940 | divisor, in percent, of the power ratio against the human |

### 3.20 Debug layers (`AIDebugInfo`; AI-950)

| Layer | Content |
|---|---|
| `strategy` | focus and table 3.5 scores; posture, `postureSince`; `plannedWar`; motivation per civilization with its terms and reasons; `denialTarget` |
| `operation` | kind, stage, target, rally, units, start and current power, slot extras, last `simulateSiege` turn by turn |
| `settle` | 10 best sites with table 3.10 terms; `settleTargets` |
| `danger`, `influence` | heat maps |
| `plans` | `cityPlans` as ghost pins with scores |
| `production`, `research` | 5 best candidates per city with value, turns, utility; 5 best research targets |
| `tactics`, `log` | last turn's kill plans, attack and position scores, `campTarget` with its value and expected loss; refused commands with reasons |

### 3.21 Headless gates (AI-970; batches, cadence and status are testing-balance.md table 3.13's)

| # | Gate | Pass | Measured by; status (testing-balance.md table 3.13) |
|---|---|---|---|
| G1 | Time, Large 4 civs (Medium in the PR run) | major planning p95 ≤ 150 ms; Node AI phase p95 ≤ 1,000 ms | N22 (nightly, Large) and TEST-510 (PR, Medium); gate |
| G2 | Idle Settlers | idle-settler events (testing-balance.md `IDLE_SETTLER_TURNS`) ≤ 1% of Settlers built, as N21 | N21; gate |
| G3 | Expansion | ≥ 90% of AI majors alive at turn 60 have 3+ cities (fail below 80%), as N18 | N18; gate |
| G4 | Conquest | a capture before turn 100 in 50%+ of games | N19; gate |
| G5 | Template | 80%+ of launches from the Classical era have 2+ siege units | WARN row |
| G6 | Siege success | 40%+ of launches capture their first target | WARN row |
| G7 | Capital defence | 2 military units on or next to the capital in 95%+ of turns after a hostile civilization is met | WARN row |
| G8 | Sites | no city with under 8 passable land tiles within 2, or nearer a foreign capital than all own cities | WARN row |
| G9 | Missionaries | every external Missionary the AI buys targets a city that `spreadPreview` showed flipping when bought (AI-730 (7)) | WARN row |
| G10 | Denunciations | at most 2 per AI per 100 turns outside AI-460 | WARN row |
| G11 | Stalemates | 80%+ of wars quiet for 15 turns end within 15 more | WARN row |
| G12 | Fair offers | no proposal to the human below 0 by its valuation | WARN row |
| G13 | Culture pace | culture focus: 20 policies at turns 150 to 170 (median) | N11; gate |
| G14 | Science pace | median science win at turns 165 to 185 (ruling A13) | N10; gate |
| G15 | Victory window | focused wins at turns 150 to 200, median 160 to 185 per type (ruling A17) | N03 and N04; gate |
| G16 | Trees | each tree 8% to 30% of adoptions | WARN row |
| G17 | Leaders | each leader wins 12% to 22% | N15; gate |
| G18 | Navies, Continents | every coastal AI has a ship by turn 120; at most testing-balance.md's `EMBARKED_LOSS_MAX_PCT` of AI land units that embark die while embarked | WARN row |
| G19 | Landing, Medium Continents `2+2`, 4 civs, flag on | testing-balance.md TEST-720 L1 to L5 (weekly, 50 games, seed 7000) | TEST-720; weekly gate, the only switch rule for `continentsTwoPlusTwo` (AI-990) |
| G20 | Determinism and fog | ARCH-640 and ARCH-650 pass with every planner | TEST-300 and TEST-280 item 9; PR gate |

## 4. Constants

Sources: R- codes as in the introduction; G2 to G6 = `_check-completeness.md`; A, B, C codes = canonical rulings; "design" = this document's choice (section 11). Planner constants marked "tenths" combine with districts-buildings-wonders.md table 3.9's scores, which are in tenths.

| Name | Value | Unit | Range (`a..b`) | Source |
|---|---|---|---|---|
| `UTILITY_JITTER_PCT` | 10 | % | 0..20 | R-ai 3.3 |
| `AI_PATH_CALLS_CAP`; `AI_PATH_NODE_CAP`; `AI_VIEW_UNITS_CAP` | 200; 3,000; 300 | calls; nodes; units | ±50% | design (Large: 2,280 tiles, ~200 units) |
| `AI_SETTLE_CANDIDATES_MAX`; `AI_KILL_TARGETS_MAX`; `AI_ATTACKERS_MAX`; `AI_SIM_TARGETS_MAX`; `AI_DANGER_MAX_THREATS` | 40; 20; 40; 3; 8 | count | ±50% | design |
| `AI_PROPOSALS_PER_TURN`; `AI_PURCHASES_PER_TURN` | 2; 2 | count | 1..4 | design |
| `PERS_JITTER_PCT`; `FOCUS_JITTER` | 5; 15 | %; score | 0..10; 0..30 | R-ai 3.1 |
| `FOCUS_REVIEW_TURNS`; `FOCUS_SWITCH_MARGIN`; `FOCUS_LOCK_TURN` | 20; 25; 150 | turns; score; turn | fixed; 10..40; 120..170 | B11; A17 |
| `FOCUS_WEIGHTS` | table 3.3 | weight | ±0.3 | R-ai 1.3, 3.3 |
| `GOLD_EQUIVALENTS` | table 3.4 | gold | ±50% | R-civ6-extras 4; A5 |
| `LUMP_TURNS`; `ERA_SCORE_VALUE` | 20; 1 | turns; value points | 10..30; 0.5..3 | design; eras-ages.md 8 |
| `SCIENCE_PREP_VALUE` | 20 | value points | 10..40 | A13 (G14 pace) |
| `INFLUENCE_RADIUS`; `THREAT_RADIUS`; `THREAT_RATIO` | 4; 3; 50 | tiles; tiles; % | 3..6; 2..4; 30..100 | R-ai 3.7 |
| `SETTLE_TERMS` | table 3.10 | score | ±50% each | R-ai 3.2 |
| `SETTLE_HOSTILE_RADIUS`; `SETTLE_MIN_LAND_R2`; `SETTLE_JUNK_PCT` | 2; 8; 60 | tiles; tiles; % | 1..3; 6..10; 40..75 | R-ai 3.2 |
| `SETTLE_TRAVEL_PCT`; `SETTLE_TRAVEL_FLOOR_PCT` | 3; 50 | % | 2..5; 30..70 | R-ai 3.2 |
| `SETTLE_SEARCH_RADIUS`; `SETTLE_RESERVE_RADIUS`; `SETTLE_FALLBACK_RADIUS` | 10; 3; 10 | tiles | 8..14; fixed; 6..15 | design (section 11; R-ai 3.2 gives 8); `CITY_MIN_DISTANCE` - 1 |
| `SETTLE_LAST_TURN`; `SETTLER_IDLE_LIMIT`; `CAPITAL_MOVE_MARGIN` | 150; 5; 10 | turn; turns; score | 120..170; 3..8; 5..20 | design; R-ai 4 |
| `SETTLERS_IN_FLIGHT`; `SETTLERS_IN_FLIGHT_LARGE` | 1; 2 | Settlers | 1..3 | R-ai 3.2 |
| `CITY_TARGET_OVER_PCT` | 30 | % | 0..60 | design (economy check: 6 cities) |
| `RESEARCH_VALUES` | table 3.6 | value | ±50% | design |
| `RESEARCH_PATH_MAX`; `RESEARCH_PATH_VALUE_PCT`; `RESEARCH_SWITCH_PCT` | 5; 50; 125 | techs; %; % | 3..8; 25..75; 110..150 | rulings C; technology.md 8 |
| `REQUEUE_TURNS`; `REQUEUE_SWITCH_PCT`; `REQUEUE_PROTECT_PCT` | 5; 150; 50 | turns; %; % | 3..10; 120..200; 25..75 | design |
| `SETTLER_VALUE`; `BUILDER_VALUE`; `TRADER_VALUE` | 30; 12; 10 | value | ±50% | R-ai 3.3; R-trade 3.5 |
| `BUILDER_JOBS_PER_BUILDER` | 3 | jobs | 2..4 | R-ai 3.3 |
| `MIL_VALUE`; `MIL_EMERGENCY` | 8; 40 | value | ±50% | R-ai 3.3 |
| `MIL_RESERVE_PER_CITY`; `MIL_DOMINATION_MULT` | 0.5; 1.5 | units; multiplier | 0.3..1; 1.2..2 | R-ai 3.3 |
| `MIL_CAP_MAX`; `MIL_CAP_BASE`; `MIL_CAP_PER_CITY` | 25; 4; 2 | land units | 20..30; 3..6; 1.5..3 | R-lun 3.14 |
| `WALLS_THREAT_VALUE`; `WALLS_CAPITAL_VALUE`; `WALLS_BASE_VALUE` | 30; 12; 2 | value | ±50% | R-ai 3.3 |
| `HOUSING_VALUE_TIGHT`; `HOUSING_VALUE_LOOSE`; `HOUSING_JOB_BONUS` | 4; 1; 3 | value; value; score | ±50% | design |
| `AMENITY_VALUE`; `AMENITY_JOB_BONUS`; `LOYALTY_POINT_VALUE` | 6; 5; 1 | value; score; value | ±50% | R-ai 3.3 |
| `GPP_VALUE`; `SPECIALIST_SLOT_PCT`; `EUREKA_BUILD_BONUS` | 0.5; 50; 3 | value; %; value | ±50% | design; technology.md 8 |
| `DISTRICT_VALUE_SCALE` | 2 | multiplier (of `buildValue / 10`) | 1..4 | design |
| `WONDER_VALUE_A`; `WONDER_VALUE_B`; `WONDER_VALUE_C` | 16; 10; 4 | value | ±50% | R-ai 3.3 |
| `WONDER_MAX_TURNS` | 25 | turns | 20..30 | design (section 11; R-ai 3.3's 15% of game length is 30) |
| `PROJECT_FALLBACK_UTILITY` | 0.2 | utility | 0.1..0.5 | design |
| `VICTORY_PROJECT_UTILITY`; `VICTORY_PROJECT_UTILITY_OTHER` | 100; 50 | utility | fixed; 20..80 | G3 |
| `GOLD_RESERVE_BASE`; `GOLD_RESERVE_PER_ERA` | 40; 15 | gold | 20..80; 5..30 | design |
| `TILE_BUY_UPKEEP_TURNS`; `PURCHASE_MIN_TURNS` | 10; 3 | turns | fixed; 2..5 | G6; design |
| `AI_PLAN_REFRESH_TURNS`; `AI_PLAN_REPLAN_GAIN_PCT` | 5; 15 | turns; % | 3..10; 5..30 | R-districts 3.10, 4 |
| `AI_PLAN_WONDER_TS_BONUS`; `AI_PLAN_ENCAMP_FRONT` | 20; 20 | tenths of score | 10..30; 0..40 | R-districts 3.10, 4 |
| `BUILDER_DISTANCE_COST`; `BUILDER_ROAD_SCORE`; `BUILDER_LUXURY_BONUS`; `BUILDER_STRATEGIC_BONUS` | 0.5; 3; 5; 5 | score | ±50% | R-ai 3.4 |
| `SCOUT_REVEAL_W`; `SCOUT_DANGER_W`; `SCOUT_VILLAGE_RADIUS`; `SCOUT_RETIRE_TURN` | 2; 5; 4; 60 | score; score; tiles; turn | ±50% | R-ai 3.4 |
| `MOTIVATION_TERMS` | table 3.12 | motivation | ±50% each | R-ai 1.5; R-dip 3.9 |
| `MOT_FREE_CITY`; `MOT_FREE_CITY_OWN` | 20; 15 | motivation | 10..30; 0..25 | design |
| `MOT_DENIAL_WARNING`; `MOT_DENIAL_CLOSE` | 25; 15 | motivation | ±10 | R-pol 3.5; G3 |
| `MOT_UNIQUE_WINDOW`; `UNIQUE_WINDOW_UNITS` | 10; 3 | motivation; units | 5..20; 2..4 | civilizations.md section 8; R-pol 4 |
| `AI_WAR_MIN_TURN`; `WAR_PLAN_TURNS`; `POSTURE_MIN_TURNS` | 20; 10; 3 | turn; turns; turns | 10..40; 6..12; 2..5 | R-ai 1.5, 3.5 |
| `DEFEND_RADIUS`; `DEFEND_RATIO`; `DEFEND_CITY_HP_PCT`; `DEFEND_QUIET_TURNS` | 4; 75; 60; 3 | tiles; %; %; turns | 3..6; 50..100; 40..80; 2..5 | R-ai 3.5 |
| `BUILDUP_MAX_TURNS` | 20 | turns | 12..30 | R-ai 3.5 |
| `RALLY_RADIUS`; `GATHER_MAX_TURNS`; `GATHER_EXTRA_TURNS`; `GATHER_MIN_PCT` | 3; 15; 10; 75 | tiles; turns; turns; % | 2..4; 10..20; 5..15; 60..90 | design |
| `SIEGE_PREDICT_TURNS`; `SIEGE_MAX_LOSSES` | 8; 2 | turns; units | fixed | B11 |
| `MARCH_MAX_TURNS`; `COHESION_GAP`; `SIEGE_STAGE_PCT` | 12; 2; 60 | turns; tiles; % | 8..16; 1..3; 50..80 | design; R-ai 3.6 |
| `SIEGE_SLOT_MAX`; `LINE_SLOT_MAX`; `SLOT_RAISE_INTERVAL` | 4; 4; 5 | units; units; turns | 3..5; fixed; 3..8 | siege_grid5_out.md; B11 (3 to 4 line units); design |
| `OP_STALL_TURNS`; `OP_ABORT_POWER_PCT`; `RETARGET_RANGE` | 10; 50; 10 | turns; %; tiles | 8..16; 40..60; 6..12 | design (section 11; R-ai 3.5 gives 8% of game length); R-ai 3.5 |
| `SUPPORT_COMMIT_PCT` | 50 | % | fixed | R-dip 3.6 |
| `SIM_MELEE_SAFETY`; `SIM_RETREAT_HP`; `SIM_RETREAT_TURNS`; `SIM_BESIEGE_UNITS` | 10; 30; 2; 3 | HP; HP; turns; units | 5..20; 20..40; 1..3; 3..4 | UNIT-700 |
| `STRIKE_KILL_SCORE`; `CAPTURE_SCORE`; `KILL_SAFETY`; `ATTACK_MIN_SCORE`; `MELEE_CITY_FRIENDS` | 1,000; 10,000; 10; 30; 5 | score; score; HP; score; units | fixed; fixed; 0..20; 20..50; 3..6 | R-ai 1.4, 3.6 |
| `POS_DIST_W`; `POS_DEFENCE_W`; `POS_RANGED_BONUS`; `POS_MELEE_FRIEND` | 2; 10; 8; 4 | score (defence: per +3) | ±50% | R-ai 3.6 |
| `POS_K_RANGED`; `POS_K_HEALTHY`; `POS_K_WOUNDED` | 1.0; 0.5; 2.0 | multiplier | ±50% | R-ai 3.6 |
| `RETREAT_HP`; `HEAL_TARGET_HP`; `PROMOTE_HEAL_HP`; `PILLAGE_HEAL_HP` | 40; 80; 60; 75 | HP | ±20 | R-ai 3.6; R-combat 3.4 |
| `PILLAGE_DENIAL_W` | 1 | multiplier | 0.5..2 | design |
| `CAMP_CLEAR_RANGE`; `CAMP_SOURCE_VALUE`; `CAMP_CLEAR_UNITS` | 8; 20; 2 | tiles; gold; units | 6..10; 10..40; 1..3 | world.md section 8; design |
| `NAVAL_THREAT_RADIUS`; `NAVAL_RANGED_PER_COASTAL`; `NAVAL_ESCORT_RADIUS`; `SHIP_RETREAT_HP` | 4; 3; 6; 50 | tiles; cities; tiles; HP | fixed; fixed; fixed; 30..60 | R-lun 3.12 |
| `NAVAL_SHARE_PANGAEA`; `NAVAL_SHARE_CONTINENTS`; `NAVAL_SHARE_OVERSEAS` | 10; 25; 40 | % of the land target | ±10 | R-lun 3.12 |
| `LANDING_MAX_WATER`; `LANDING_MIN_ESCORTS`; `LANDING_RADIUS`; `LANDING_STAGING_DIST`; `LANDING_ESCORT_LOSS_PCT` | 12; 2; 2; 3; 50 | water tiles; ships; tiles; water tiles; % | 8..16; 2..3; fixed; 2..4; fixed | R-lun 3.12 |
| `RAZE_LOYALTY_CHANGE` | -5 | whole loyalty per turn (kind `int`, not converted to tenths, ARCH-760; rules compare `10 x RAZE_LOYALTY_CHANGE` with the tenths `captureLoyaltyPreview` returns) | -8..-3 | G2; LOY `LOYALTY_BAND_UNSAFE` |
| `BELIEF_VALUES` | table 3.18 | value | ±50% | R-rel 3.10 |
| `TEMPLE_ENHANCE_BONUS`; `BELIEF_HORIZON`; `BELIEF_FOCUS_MULT` | 4; 30; 150 | value; turns; % | 2..8; 20..40; 120..200 | R-rel 3.10 |
| `FAITH_RESERVE_PCT`; `FAITH_BANK_MAX`; `PROPHET_PATRON_MAX_MISSING` | 10; 500; 10 | %; faith; points | 0..20; 300..800; 5..15 | R-rel 3.10 |
| `INQUISITION_FOREIGN_PCT`; `MISSIONARY_PER_CITIES` | 35; 4 | %; cities | 25..50; 3..6 | R-rel 3.9, 3.10 |
| `ROUTE_W` (gold, food, production, science, culture, faith) | 1.0, 1.0, 1.5, 1.5, 1.5, 0.75 | weight | ±0.5 | R-trade 3.5 |
| `ROUTE_W_FOOD_SMALL`; `ROUTE_SMALL_CITY_POP`; `ROUTE_FOCUS_MULT`; `ROUTE_SWITCH_PCT` | 1.5; 4; 150; 125 | weight; pop; %; % | ±25% | R-trade 3.5 |
| `ROUTE_NO_ROAD_BONUS`; `ROUTE_FRIEND_BONUS`; `ROUTE_CAMP_PENALTY`; `ROUTE_WAR_HORIZON` | 3; 2; 5; 10 | score; score; score; turns | ±2; ±2; ±2; fixed | R-trade 3.5 |
| `QUEST_BONUS`; `QUEST_MAX_TURNS` | 8; 10 | score; turns | 4..12; 5..15 | R-trade 3.5 |
| `GP_FOCUS_MULT`; `GP_PATRON_VALUE_PCT`; `GP_PATRON_GOLD_SHARE` | 150; 150; 50 | % | 120..200; 120..200; 30..70 | design |
| `GP_RETIRE_PROMOTE_UNITS`; `GP_RETIRE_REVOLT_TURNS` | 3; 5 | units; turns | 2..4; 3..8 | great-people.md 8 |
| `DOF_HOLD_TURNS`; `DOF_COOLDOWN`; `JOINT_WAR_COOLDOWN` | 5; 20; 20 | turns | 3..8; 10..30; 10..30 | R-dip 3.9; diplomacy.md section 8 |
| `GIFT_INCOME_MULT`; `GIFT_COOLDOWN` | 2; 30 | income scale; turns | 1..4; 20..40 | R-dip 3.9 |
| `PEACE_OFFER_COOLDOWN`; `PEACE_LOSING_SCORE`; `STALEMATE_TURNS` | 5; -20; 10 | turns; war score; turns | 3..10; -30..-10; 8..15 | R-dip 3.8 |
| `ENVOY_SCORES` (first, tier 3, tier 6, suzerain, contest, far) | 10, 6, 5, 8, 4, -3 | score | ±50% | R-trade 3.5 |
| `ENVOY_FOCUS_MULT`; `LEVY_RANGE` | 150; 10 | %; tiles | 120..200; 6..15 | R-trade 3.5; design |
| `BARB_PILLAGE_HP`; `RAIDER_RANGE` | 50; 6 | HP; tiles | 30..60; fixed | R-ai 1.7; B6 (read by world.md) |

Read elsewhere, used by name and never copied:

- **diplomacy.md:** `WAR_MOTIVATION_HOSTILE`, `WAR_MOTIVATION_UNFRIENDLY`, `WAR_MOTIVATION_NEUTRAL`; `DOF_PROPOSE`, `DOF_KEEP`; `PACT_PROPOSE`, `PACT_KEEP`; `ALLIANCE_PROPOSE`, `ALLIANCE_KEEP`, `ALLIANCE_FRIENDSHIP_MIN_TURNS`; `DEAL_PROPOSAL_INTERVAL`, `DECLINED_COOLDOWN`; `DEMAND_COOLDOWN`, `DEMAND_MIN_RATIO_PCT`, `DEMAND_GOLD_MAX_PCT`; `DENOUNCE_HOSTILE`, `DENOUNCE_DROP`, `DENOUNCE_REFLEX_TURNS`, `UNFRIENDLY_MAX`, `ATTITUDE_HISTORY_TURNS`; `TROOPS_MASSING_LEAD`, `FORMAL_WAR_DENOUNCE_TURNS`, `MIN_WAR_TURNS`; `PEACE_WW_AMENITIES`; `PROMISE_REQUEST_COOLDOWN`; `SETTLE_NEAR_RANGE`; `CLOSE_TO_VICTORY_NEAR_PCT` (through `attitude.close_to_victory`).
- **civilizations.md:** `PERSONALITY_MIN`, `PERSONALITY_MAX`, `PERSONALITY_WORD_LOW`, `PERSONALITY_WORD_HIGH`.
- **districts-buildings-wonders.md:** `DIST_PLACE_RADIUS` and its planning constants `PLAN_CLAIMABLE_PCT`, `PLAN_LOSS_SCALE_PCT`, `PLAN_W_FOOD`, `PLAN_W_PROD`, `PLAN_W_GOLD`, `PLAN_LOSS_RESOURCE`, `PLAN_LOSS_HOLY_WOODS`, `PLAN_SYNERGY_DISTRICT`, `PLAN_SYNERGY_PAIR`, `PLAN_MIN_ADJACENCY`, `PLAN_BUILD_BONUS`, `PLAN_NEED_EC_PER_AMENITY`, `PLAN_NEED_ENCAMPMENT`, `PLAN_NEED_HARBOR`, `PLAN_SETTLE_FACTOR` (this document's planner constants are prefixed `AI_PLAN_`).
- **world.md:** `CAMP_GOLD_BASE`, `CAMP_GOLD_PER_ERA`. **units-combat.md:** `PILLAGE_COST`, `PILLAGE_HEAL`, `WALL_CS_PER_TIER`; `RANGED_VS_STRUCTURE_PENALTY`, `BOMBARD_VS_UNIT_PENALTY`, `SIEGE_VS_STRIKE_BONUS`; `WALL_RATE_SIEGE`, `WALL_RATE_MELEE_ANCIENT`, `WALL_RATE_MELEE_LATER`, `WALL_RATE_RANGED`, `WALL_RATE_OTHER` (table 3.7); `WALL_HP_ANCIENT`, `WALL_HP_MEDIEVAL`, `WALL_HP_RENAISSANCE`, `WALL_HP_URBAN`; `CITY_MAX_HP`, `CITY_HEAL`, `HEAL_OTHER`, `CITY_STRIKE_RANGE`; `AI_POWER_X100` (ARCH-590). **victory-flow.md:** the `DifficultyDef` fields of table 3.4 (behaviour fields `aiTopChoices`, `aiWarMotivation`, `victoryDenialMax`, `aiEnvoyKeep`, `ratioHumanDivisorPct`; table 3.19). **tiles-improvements.md:** `AUTOMATION_SEARCH_RADIUS`. **city-states.md:** `CS_LEASH`, `CS_UNIT_CAP`. **cities.md:** `CITY_MIN_DISTANCE`. **loyalty.md:** `LOYALTY_PRESSURE_RANGE`, `LOYALTY_BAND_UNSAFE`. **religion.md:** `PRESSURE_RANGE` (religious pressure, AI-720, AI-730). **technology.md:** `EUREKA_PERCENT`. **testing-balance.md:** `IDLE_SETTLER_TURNS`, `EMBARKED_LOSS_MAX_PCT`.

## 5. Edge cases

- **No valid site:** Settler value 0; a Settler that lost its target follows AI-240's fallback; one attacked en route returns home by a safe path.
- **Target city taken by a third party; target eliminated:** AI-530 retargets or ends the operation; an eliminated target's `warTarget`, `plannedWar`, motivation, `denialTarget` and `denialWar` entries are cleared.
- **War declared on the AI during `buildup`:** `defend` may interrupt (table 3.13); `buildup` then resumes with timers from `postureSince`. A forced peace (an ally's peace, a suzerain change) ends the operation. The attacker leaves `defensiveWars` at `PeaceMade` (AI-480).
- **Denunciation blocked:** while the AI holds an active denunciation of a civilization it is at peace with, a target toward which it is not Hostile and with no denunciation either way is not planned (AI-460), because DIP-970 would refuse the denunciation the formal casus needs.
- **Treaty partner:** never a war target (AI-470 item 2 must pass when planning); the AI gives notice only on attitude (AI-840).
- **Free City target:** threshold `WAR_MOTIVATION_HOSTILE`; no `plannedWar`, denunciation, massing warning or `DeclareWar`; the operation launches on AI-510 alone.
- **Joint war declined, or accepted on the human's turn:** declined leaves the operation to AI-510; accepted starts both wars at once (DIP-610) and the operation marches on the AI's next turn.
- **Ancient walled capitals:** no siege type exists and `simulateSiege` fails (section 9 scenario 5); melee may attack the Ancient Walls because the army has no siege unit; no extra is added (no siege type is buildable and the line target 4 already equals `LINE_SLOT_MAX`, ruling B11), so after `GATHER_MAX_TURNS + GATHER_EXTRA_TURNS` turns unlaunched the AI gives up (AI-510).
- **No cavalry type trainable** (no tech or no free Horses or Iron slot): the cavalry slot counts as filled (AI-500).
- **Shortage or levy expiry mid-operation:** unsupplied units fight at the penalty and their line stops being built; levied units leave `operation.units` when they change owner; AI-530's power test may abort.
- **Wonder lost:** DIST-800 refunds into overflow; the empty queue is refilled the same turn. **Blocked district site** (DIST-310): the item stays; tactics clear the tile.
- **Fewer than three Factory cities at Rocketry:** the eligible cities build the components one after another (AI-130); none eligible: AI-130's preparation term keeps Factories valued.
- **Captures in phase 11** are resolved in phase 13. **Free City offers** to an AI join automatically (LOY-600); a human seat the planner plays accepts them in phase 2 (AI-060 (a)).
- **No coastal city:** naval target 0, no landings, -50 toward overseas rivals.
- **Tree complete:** research is automatic (TECH-720). **All religions founded:** Holy Site weight x0.5, no prophet patronage (GP-150); the Great Prophet row of table 3.4 is 0.
- **Human slot AI-controlled** (`__game.autoplay`, the TEST-425 driver on a recipe with seat 0 human): the major planner runs with that civilization's personality and issues `SetAIMemory` (ARCH-550); it also clears the human-only blockers (AI-060: Free City offers, pending proposals, units needing orders) and ends with `EndTurn {force: false}` (ruling E16); a direct war on a city-state such a seat inherited ends by AI-830's empty peace.
- **Victory denial slots full:** with `victoryDenialMax` other AIs holding `denialTarget = X`, a further Unfriendly AI adds no denial term toward X until one clears it (AI-850).
- **Barbarians:** a guard never acts; a raider whose home camp was destroyed is re-homed by world.md (WORLD-290) or, without a camp left, is homeless and follows AI-910. **Equal scores:** AI-030 tie-breaks; no dependence on iteration order (ARCH-300).

## 6. Interactions

- **architecture.md:** `planCivTurn`, `planAutomation`, `AIMemory`, `AIOperation`, `SetAIMemory`, `ai/view.ts`, `AIDebugInfo`, Table 3.16 budgets, `AI_POWER_X100`, the `ai` stream, ARCH-650, ARCH-780 (i18n files), ARCH-970.
- **technology.md:** `researchPath`, effective cost, the free tech (TECH-600, section 8; AI-270). **cities.md:** CITY-570 selectors, `foundingPreview`, purchases, focus, specialist locks (CITY-320), capture options, CITY-780.
- **districts-buildings-wonders.md:** DIST-200 to DIST-245 placement, DIST-760, DIST-930 selectors, table 3.9 (in tenths), discount, capacity, wonder race, Suggest layout (DIST-960).
- **units-combat.md:** `power` (section 8), `predict`, `cityStrength`, `reachable`, `findPath`, `canTrain`, upgrades, pillage cost and healing, tables 3.5, 3.7, 3.8, 3.9, UNIT-520, UNIT-540, UNIT-650, UNIT-670, UNIT-680, UNIT-700, UNIT-710, UNIT-790 and their constants by name (section 4).
- **tiles-improvements.md, trade.md, religion.md, culture-policies.md, great-people.md, eras-ages.md, loyalty.md, city-states.md:** the selectors each section 8 lists; TILE-950 and table 3.9 (Legion), CS-830 (peace with a city-state), great-people.md table 3.6 (grant kinds valued in table 3.4).
- **diplomacy.md:** attitudes and history, treaties, war records, war score and tiers, valuation, acceptance (also for pending proposals to a human seat the planner plays, DIP-710, AI-060), cooldown keys, gates DIP-940 to DIP-980, `attitude.close_to_victory`, promises (table 3.10), and its section 4 constants by name.
- **map.md, world.md, victory-flow.md:** landmasses and `continentsTwoPlusTwo` (MAP-120); fog states and `Civ.seen` (table 3.12, MAP-870, known camps of AI-040); camps, guards and homes (barbarian planner only), villages and camp gold; victory progress, warnings, difficulty rows (table 3.19), setup flags and the `unitsNeedOrders` blocker (VIC-290, AI-060).
- **loyalty.md:** Free City offers and `AnswerFreeCity` (LOY-600, LOY-620, LOY-630; AI-060).
- **trade.md:** `routeOptions`, `ChangeTradeRoute` (TRADE-420), `CancelTradeRoute` (TRADE-430), `RehomeTrader` (TRADE-150) for AI-740's switch.
- **civilizations.md:** table 3.2 (`LeaderDef`), CIV-915, CIV-970 personality words; Legion and unique-window decisions of its section 8. **ui-ux.md:** notifications, debug panel. **testing-balance.md:** `aiFocusPreferred`, N18, N21, AI-S scenarios, table 3.13 (where table 3.21's rows are measured, with their batches, cadence and status), TEST-710, TEST-720.

## 7. Player-facing information

- Leader screen: personality words (civilizations.md CIV-970, from unjittered values). Setup: victory-flow.md table 3.4's bonuses as numbers.
- Troops-massing warning at least `TROOPS_MASSING_LEAD` turns before a war (DIP-920, DIP-950); every AI war declaration carries `plannedWar.reason` (DIP-300 step 10), shown on the leader screen as the last stated war reason. The reason keys are owned by this document, in `data/i18n/en/ai.json` (ARCH-780): `AI_REASON_VICTORY_DENIAL` "You are too close to victory", `AI_REASON_FORWARD_SETTLING` "You settled on our doorstep", `AI_REASON_RECONQUEST` "You hold cities that are ours", `AI_REASON_WEAKNESS` "Your empire looks weak", `AI_REASON_HOSTILITY` "We have long distrusted you".
- Turn summary: "Builder has nothing to do", "Scout has nothing left to explore"; Suggest layout ghost pins (DIST-960).
- Debug builds only: table 3.20's overlays.

## 8. AI hooks

This document is the AI. Beyond other documents' section 8 lists it needs:

| Document | Needed |
|---|---|
| diplomacy.md | `attitude(civ, other)` with band (table 3.13) and `attitudeHistory` (DIP-965); `treaties`, `warRecord` (start, aggressor, `jointPartners`), `isUntrustworthy`, `cooldowns` (DIP-025's keys), `massingWarned`, `closeToVictoryStage` (none, near, imminent), `wouldAccept` (DIP-965; for every proposal kind and any recipient, AI-controlled or a human seat the planner plays, AI-040, AI-060, AI-800); `warScore`; `peaceTier`, `peaceSuggest`; `dealValue`, `dealSuggest`, `tradableItems` (gold entry with the counterpart's treasury); `incomeScale` |
| victory-flow.md | public `victoryProgress(civ)` per type; active warnings; `DifficultyDef` rows (`warGraceTurn`, `aiTopChoices`, `aiWarMotivation`, `victoryDenialMax`, `aiEnvoyKeep`, `ratioHumanDivisorPct`, start extras; table 3.19); `setup.flags.aiFocusPreferred` as a known flag |
| world.md | `world.camps` (with `guard`) and `world.homes`, for the barbarian planner only (AI-890 to AI-910; majors see camps only as AI-040's known camps); barbarian entry limits; camp gold constants; `villageOfferPreview` |
| city-states.md | the table 3.6 selectors, including `heldEnvoysBeforeConquest(S, civ)` (AI-690) and `levyPrice` (AI-870) |
| great-people.md | `activationTargets(unit)` |
| civilizations.md | the `LeaderDef` fields of table 3.2 |
| units-combat.md | the `power` metric of section 8 (per unit floored, as AI-170 writes it) |
| architecture.md (contract work package) | `Ruleset.ai` from `data/rules/ai.json` (tables 3.3 to 3.18 and list-valued constants); `AIDebugInfo` with table 3.20's layers; the memory keys of table 3.17 |

## 9. Test scenarios

`D(d)` is units-combat.md table 3.9's roll-100 damage. Leader values are civilizations.md table 3.2's.

1. **Power (AI-170).** Given a Swordsman (CS 35) at 50 HP and a full Warrior (CS 20), when power is computed, then they give `floor(1644 x 50 / 100) = 822` and 495, total 1,317; an Archer (CS 15) at full HP gives 332, whatever its RS.
2. **Danger (AI-190).** Given an enemy Archer (RS 25, 2 moves, range 2) 3 tiles from flat tile X, when `dangerTo(own Warrior, X)` is read, then it is `D(5) = 37`; on Hills `D(2) = 33`; at distance 5, 0.
3. **Kill planner (AI-570).** Given an enemy Warrior at 30 HP on flat, not fortified (`fortifyTurns` 0), next to an own Archer and Warrior, when the planner runs, then only the Archer is committed (25 vs 20 − 7: expected 48, roll 90 44) and the Warrior stays free.
4. **Launch passes (AI-510).** Given an inland city (CS 37 without walls, Ancient Walls 75 HP, 200 HP, strike 25, owner without Steel, no outside defenders) and, in ascending `UnitId`, 3 Swordsmen, 1 Archer and 2 Catapults at full HP, when `simulateSiege` runs, then on turn 1 the Catapults take the walls to 50 then 25, the Archer to 21, the first two Swordsmen (after the bombardment) to 8 and 0, and the third Swordsman takes the city to 172 HP; Swordsmen 63/63/67; turn 2 ends with city 8 HP, Swordsmen 32/33/40; on turn 3 a Catapult zeroes it and a Swordsman captures: turn 3, 0 losses, launch.
5. **Launch fails (AI-510).** Given an Ancient hills capital (Spearman; CS 31 without walls, Ancient Walls 75 HP, strike 25) and, in ascending `UnitId`, 4 Warriors and 2 Archers (no siege unit, so the Warriors may attack the Ancient Walls), when simulated, then walls fall on turn 4 and the city keeps 142 HP after turn 8 (the first Warrior retreats at 2 HP after turn 1, returns active at 22 HP after turn 3 and retreats again after turn 4): no launch and no war; no slot rises (no siege type is buildable, and the line target 4 of the Ancient column already equals `LINE_SLOT_MAX`), so `slotRaise` stays unset, and once `GATHER_MAX_TURNS + GATHER_EXTRA_TURNS` (25) turns pass unlaunched, posture returns to `peace`.
6. **Motivation (AI-440, AI-460).** Given the Aztec AI (jittered `pers.aggression` 130; 2 Eagle Warriors, so no unique-window term) toward Korea on turn 60 at Prince (`aiWarMotivation` 0) with power ratio 2.5, equal scores, no other war, nearest cities 9 apart, no other term and attitude Unfriendly, when motivation is computed, then it is −15 + 10 + 10 + 5 = 10, not above `WAR_MOTIVATION_UNFRIENDLY` (15), and posture stays `peace`; with Korea Hostile it is 15 > `WAR_MOTIVATION_HOSTILE` (10), posture becomes `buildup`, `plannedWar.reason` is `AI_REASON_HOSTILITY` (aggression, power ratio and band tie at +10; aggression is listed first) and `declareTurn` = 60 + max(3, 10 − 1) = 69.
7. **Defend (table 3.13).** Given war with hostile power 3,000 and own power 3,900 within 4 of an own city, when posture is evaluated, then 3,000 ≥ 2,925 and it becomes `defend`, returning after 3 quiet turns.
8. **Settle guards (AI-200, AI-210).** Given equal sites 4 and 6 tiles from the capital, when scored, then spacing is 0 and 16; given a site 7 tiles from a foreign capital and 8 from the nearest own city, one with 7 passable land tiles within 2, or one 4 tiles from a City Center of a civilization the AI promised `promise.no_settling`, then it is excluded.
9. **Capture choice (AI-690).** Given a captured rival-founded city of population 3 (2 after capture) 3 tiles from an own city, when resolved, then `raze`; 5 tiles away with `changeGarrisoned` = −20 (tenths: −2 loyalty per turn), `keep`; with −50 (`10 x RAZE_LOYALTY_CHANGE`), `raze`; with −40, `keep`. Given a city-state's city at which the AI held 1 envoy before its conquest (`envoysAtConquest`, so `heldEnvoysBeforeConquest` = 1 while every live envoy count is 0, CS-900), taken from a third party, then `liberate`; with `heldEnvoysBeforeConquest` = 0, it is not liberated. Given an original capital, `keep`.
10. **Research dedication (AI-260).** Given target utility 0.80, when the best candidate is 0.95, then the target stays (below 1.00); when it is 1.10, then the AI switches.
11. **Trade route (AI-740).** Given a science-focus AI with options A (domestic, origin and destination joined by a road: 3 food, 2 production, origin population 6) and B (international: 7 gold, 1 science), when a Trader is assigned, then A scores 6.0 and B 7.0 + 1.5 x 1.5 = 9.25, so B; after the lock only an option of 11.5625 or more replaces it. Without the road, A would score 9.0.
12. **Trade switch (AI-740).** Given scenario 11's route B (score 9.25) from origin O, past its lock (`turn >= lockedUntil`), when phase 12 runs and the best option is C, from O, scoring 11.6 (at least `ROUTE_SWITCH_PCT` 125% of 9.25 = 11.5625), then the AI sends `ChangeTradeRoute {route, C}`; if instead the best option scores 11.6 from another own city P, it sends `CancelTradeRoute {route}`, `RehomeTrader {unit, P}` and `StartTradeRoute` from P in the same turn; with a best option of 11.5, or before the lock, it sends nothing for that Trader. An automated human Trader (AI-400) does the same.
13. **Promotion (AI-660).** Given a Pikeman with `promo.echelon`, a pending promotion and no attack, when promotions run, then it takes `promo.thrust`; a melee garrison's first promotion is `promo.tortoise`.
14. **Peace (AI-830).** Given a 12-turn war with AI war score −25, when the strategy phase runs, then it offers the tier the enemy's +25 gives and waits 5 turns before offering again; given score 10 after 10 turns without captures or deaths, then it proposes white peace.
15. **Denial limit (AI-850).** Given Prince (`victoryDenialMax` 1), a leader X with an active culture warning (imminent), AI 1 at war with X holding `denialTarget = X`, and AI 2 Unfriendly toward X, when AI 2 computes motivation, then it takes no `denialTarget` and its denial term is 0; on King (`victoryDenialMax` 3) it takes `denialTarget = X` and the term is +25.
16. **Top choices (AI-930).** Given Chieftain (`aiTopChoices` 3) and jittered utilities Library 0.9, Warrior 0.8, Builder 0.7, when the generator draws 2, then the Builder is queued, and the same seed repeats it; on Prince the Library is queued with no draw.
17. **Raider (AI-900).** Given a barbarian Warrior raider (2 MP) at 40 HP standing on an enemy Farm 3 tiles from its camp with an enemy Warrior adjacent, when it acts, then item 1 applies: it pillages (healing `PILLAGE_HEAL` 25 to 65 HP; `PILLAGE_COST` 3 MP takes all its movement) and does not attack.
18. **Leash and embarking (AI-860, AI-620).** Given an enemy 4 tiles outside a city-state's territory, when its Archer acts, then it does not pursue (at 2 tiles it attacks if in reach). Given a Coast tile in a visible enemy Galley's reach, when an AI land unit positions, then it does not embark there unless an own ship stands on it.
19. **Capital defenders (AI-600).** Given an AI that has met the human, with a Warrior garrison and an Archer 3 tiles away, when the military phase runs, then the Archer moves adjacent to the capital, preferring Hills or Woods.
20. **Player automation (AI-400).** Given an automated human Builder with jobs Farm (+1 food, 0.5 housing) and a Plantation for a missing luxury while a city has −1 amenities, when `planAutomation` runs, then it heads for the Plantation (+5, +5) and never issues `RemoveFeature`.
21. **Denunciation gate (AI-460, AI-810, DIP-970).** Given an AI that denounced C on turn 40 (active until turn 60, at peace with C) and on turn 45 has motivation 30 toward D, Neutral, with no denunciation between them, passing AI-470 items 2, 4 and 6, when AI-460 runs, then D is not a target; on turn 60, when the denunciation of C has ended, D becomes the target, and on turn 61 (with `plannedWar` stored) the AI denounces D. Given instead the AI is Hostile toward D, D is a target on turn 45 with no denunciation. Given B denounced the AI on turn 50 and the AI's attitude toward B is −45, the AI does not denounce B before turn 55.
22. **Forced focus (AI-115).** Given `setup.flags.aiFocusPreferred` true and Seondeok (`focusPref` 70 / 140 / 90), when turns 1 and 21 are planned, then focus is `science` on turn 1 with no `FOCUS_JITTER` draw and still `science` on turn 21, even when table 3.5 scores culture 40 higher.
23. **Focus switch margin (AI-110).** Given a culture-focus AI at turn 41 whose table 3.5 scores are culture 120 and science 140, when the review runs, then it stays culture (140 < 145); with science 145 it switches to science and sets `focusTurn` = 41.
24. **Buildup hysteresis (table 3.13).** Given an AI in `buildup` against an Unfriendly target whose motivation falls from 18 to 12, when posture is evaluated, then it stays in `buildup` and sends no `DeclareWar` (AI-470 item 3 fails); at −1 it returns to `peace` with `plannedWar` and `operation` null.
25. **Opening (AI-300).** Given a Prince start (Settler, Warrior, Scout) and a capital founded on turn 1 at population 1, then it queues `unit.warrior` (the Scout is done; 1 of 2 melee units); when the Warrior completes at population 1, `bld.monument`; when the Monument completes at population 2, `unit.settler`; when the Settler completes and walks to its site, `unit.builder`. Given King (two starting Warriors), the first item is the Settler (Monument while population 1). Given the Aztecs, the Warrior item is `unit.eagle_warrior`.
26. **Treaty notice (AI-840, DIP-980).** Given an AI allied with B (friendship since turn 20, alliance since turn 40, a defensive pact signed on turn 25), when its attitude toward B is 19 on turn 70, then it sends `CancelTreaty {B, alliance}`; at 14, also `CancelTreaty {B, defensivePact}`; at 4, `CancelTreaty {B, friendship}` first (which also ends the alliance, DIP-580). At 20 it sends nothing.
27. **Demand (AI-820 (7)).** Given an AI with total power 2,100 against B's 1,000, at peace, not friends, no denunciation either way, attitude −20 toward B, no luxury of B with 2+ copies that the AI lacks, and B's treasury 300 gold on the deal screen, when AI-820 runs, then it demands 75 gold (`floor(300 x 25 / 100)`); with power 1,900 (190%), no demand; with the `demand` cooldown key in force, no demand.
28. **Joint war (AI-840, AI-540).** Given AI A in `buildup` against T on turn 80 with its gather complete, `plannedWar` made on turn 72 with `declareTurn` 80 (massing warning on turn 72), A's denunciation of T from turn 74, attitude Unfriendly, 4 living majors, and Z (Friendly toward A, Unfriendly toward T, motivation 5 toward T, 5 military units, a city on T's landmass) owning a tile adjacent to T's territory, when phase 4 runs, then A proposes a joint war on T to Z; Z accepts (DIP-960; price 0), A and Z declare at once (DIP-610); on turn 81 A's posture is `attack` with its operation in `march`, and Z, having no offensive operation, starts `supportAlly` against T with at least half its field army.
29. **Victory denial stages (AI-850).** Given 4 majors at Prince, leader X knowing 28 techs with no warning (near), and AI A at attitude −20 toward X with no other AI holding `denialTarget = X`, then A takes `denialTarget = X` and adds `MOT_DENIAL_CLOSE` (15); when X's warning `X:science:components` is issued, `MOT_DENIAL_WARNING` (25); with X at 27 techs, 13 policies and no foreign capital, A clears `denialTarget` and adds nothing. A's attitude rising to −10 while at peace also clears it.
30. **Camp clearing (AI-615, AI-040).** Given a Classical AI with a camp in its visible set 5 tiles from its capital (guard: a full, fortified Warrior on flat grassland, defence 24), the moment `moment.camp_destroyed` (+2 era score) available, no quest, and a free Archer and Swordsman (cost 70), when AI-615 runs, then `campValue` = 35 + 2 x 20 + 20 = 95; the Archer's predicted hit leaves the guard 69 HP (`D(1)` = 31), the Swordsman then deals 53 and takes 17, so `expectedLoss` = `floor(70 x 4 x 17 / 100)` = 47; 95 − 47 = 48 > 0: `campTarget` is the camp and both units are committed. Given instead that the camp's tile is fogged and its `Civ.seen` snapshot shows the camp, it is a known camp with `expectedLoss` 0 (95 > 0) and is the target. Given a camp that world.md created on a fogged tile whose snapshot predates it (MAP-870), the AI does not know it: it is no candidate and adds no `campPenalty` or `ROUTE_CAMP_PENALTY`.
31. **Naval target (AI-630).** Given a Continents AI with a coastal city and a land target of 8, then its naval target is `floor(8 x 25 / 100)` = 2, on top of the 8 land units and outside `MIL_CAP_*`; with a land target of 3 it is 0, or 1 once a hostile ship has been seen; without a coastal city, 0.
32. **Slot extras (AI-510).** Given a Classical operation (siege target 2) whose launch test fails on turns 30 to 36 with simulated walls standing and Catapults buildable, then `slot.siege` becomes 1 on turn 30 and 2 on turn 35 (siege target 4 = `SIEGE_SLOT_MAX`) and nothing else changes on turns 31 to 34 and 36; when the operation ends, `slot.siege` and `slot.line` are 0.
33. **Legion (AI-395).** Given Rome, knowing `tech.machinery`, with a Legion holding 1 charge, not in an operation, next to an own Hills tile without resource or improvement that lies 2 tiles from Greek territory, and attitude −20 toward Greece, when phase 11 step (7) runs, then the Legion enters the tile and sends `BuildImprovement {imp.fort}`; with attitude −10 and no war, it builds a road only if it stands on the next tile of a table 3.11 road job, else keeps the charge. Without `tech.machinery`, item (1) never applies, whatever the attitude. A second Legion in the same turn spends nothing.
34. **Science preparation (AI-130).** Given a science-focus AI knowing `tech.industrialization` with cities of production 40 (Industrial Zone, no Factory), 35 (neither) and 30 (neither), then `SCIENCE_PREP_VALUE` (20) is added to `bld.factory` in the first city and to `dist.industrial_zone` (then, once it is built, `bld.factory`) in the other two. Given Rocketry with only two Factory cities P (production 50) and Q (40), then P builds the first component in table order and Q the second; the third is queued by whichever finishes first.
35. **Barbarian guard (AI-890).** Given a camp whose guard has an own Warrior at 10 HP adjacent, when the barbarian planner runs, then it issues no command for the guard; a raider adjacent to the same Warrior with movement left attacks it (item 3) if its predicted damage dealt is at least the damage taken.
36. **Specialist locks (AI-345).** Given a science-focus AI city whose growth is `stopped`, with a Campus holding a Library and a University (2 slots), when phase 10 runs, then it sends `SetSpecialists {city, campus, count: 2}`; when growth becomes `capped`, `count: -1`.
37. **City strike (AI-560).** Given an own city with standing walls whose owner knows `tech.archery` (strike strength 25, no `strikeSupport` garrison) and three visible enemy units within `CITY_STRIKE_RANGE` on flat grassland, not fortified, none next to another unit of its own: Warrior W1 (ID 4, 100 HP) adjacent to the city, Catapult C (ID 6, 100 HP) and Warrior W2 (ID 8, 20 HP) each 2 tiles away, when phase 11 runs, then W1 scores `D(25 − 20)` = 37 + 20 (adjacent) = 57, C scores `D(25 − 35)` = 20 + 30 (siege) = 50 (CS 25 + `SIEGE_VS_STRIKE_BONUS`), and W2 (CS 20 − wound penalty 8 = 12; `d` 13; roll-90 damage 45 ≥ 20, a certain kill) scores `STRIKE_KILL_SCORE`: the city sends `CityStrike` at W2. With W2 at 49 HP instead (wound penalty 5, `d` 10, roll 90 gives 40 < 49), W2 scores 45 + 10 (below 50 HP) = 55 and the city strikes W1.
38. **Naval threat (AI-620 (1)).** Given an AI knowing `tech.shipbuilding` with coastal cities P and Q 6 tiles apart, no naval ranged unit owned or queued, and Q building `bld.monument` with 10% progress, when an enemy Galley is seen 3 tiles from Q and 9 from P, then in phase 10 Q's queue becomes `unit.quadrireme` and P's is unchanged (`ceil(2 / 3)` = 1 naval ranged unit is reached). With a Quadrireme already owned, nothing is queued; with the Galley 5 tiles from Q and 9 from P (beyond `NAVAL_THREAT_RADIUS` 4), nothing is queued.
39. **Upgrade order (AI-670).** Given a Medieval AI (reserve 40 + 15 x 2 = 70) knowing `tech.machinery`, holding 300 gold, with two Archers that are neither garrisons nor in an operation, each on an own land tile with movement left: A1 (ID 3, 5 XP) and A2 (ID 7, 12 XP), when phase 10 runs, then each Crossbowman upgrade costs `max(15, floor5(10 + 2 x (145 − 50)))` = 200, A2 is upgraded (300 − 200 = 100 ≥ 70) and A1 is not (100 − 200 < 70). With 269 gold, neither is (69 < 70).
40. **Loyalty Monument (AI-700, AI-330).** Given an AI city that received a `LoyaltyWarning` this turn and has no Monument (cost 50, no progress: price `floor(4 x 50)` = 200), no threatened city, and 210 gold in the Classical era (reserve 55), when phase 10 runs, then the first purchase is `PurchaseItem {city, bld.monument, gold}`, leaving 10 gold, below the reserve. With a Monument already built, no Monument is bought and the city's next fix is AI-420's amenity response.
41. **Pantheon (AI-710).** Given a domination-focus AI on turn 20, no pantheon taken by anyone, faith at least `PANTHEON_COST`, one city (food surplus 4, production 6, no specialty district, 2 Fish tiles with Fishing Boats, no Quarry, Stone or Marble), no Holy Site, Campus or Theater Square built or planned, no Settler queued and no Builder trained yet (Builder cost 40), when phase 2 runs, then the per-turn values (each x `BELIEF_HORIZON`) are `bel.fertility_rites` 1.5 x 0.4 + 160 / 20 = 8.6, `bel.god_of_the_sea` 1.5 x 2 = 3.0, `bel.city_patron_goddess` 1.5 x 0.3 x 25% x 6 = 0.675, `bel.god_of_the_forge` at most 1.5 x 25% x 20% x 6 = 0.45 and every other pantheon 0: it sends `FoundPantheon {bel.fertility_rites}`. With Fertility Rites already taken, `FoundPantheon {bel.god_of_the_sea}`.
42. **Holy City (AI-720).** Given an AI in `foundable` whose Holy City candidates are A and B (12 tiles apart, each with an active Holy Site), and own cities C (6 tiles from A, 8 from B) and D (14 from A, 9 from B), with religion.md's `PRESSURE_RANGE` 10, when phase 2 runs, then `FoundReligion` names B as `holyCity` (B covers B, C and D; A covers A and C). Given instead D 10 tiles from A and B's Holy Site pillaged (still a candidate, REL-300), both cover 3 cities and A, whose Holy Site is active, is chosen.
43. **Dedications (AI-760).** Given a science-focus AI at peace with every major that starts a Golden age on entering the Medieval era (`dedicationChoice` 1), when phase 2 runs, then it sends `ChooseDedication` with `ded.free_inquiry`; at war with a major, `ded.to_arms`. Given a Heroic age (`dedicationChoice` 2) at peace with `dedicationForecast` monumentality 3, free inquiry 5, reform the coinage 2, to arms 0, then `ded.free_inquiry` and `ded.monumentality`. Given a Normal age with forecast monumentality 2, free inquiry 2, reform the coinage 1, to arms 0, then `ded.monumentality` (tie, eras-ages.md table 3.3 order).
44. **Recruit or pass (AI-770).** Given a domination-focus AI (focus class `gp.great_general`) with points for the Classical offers of two classes and no priority rival, the Artist offer `person.valmiki` and `person.homer` with no Great Work slot and no planned Theater Square in any of its cities, and the Merchant offer reduced to `person.marcus_crassus` (Zhang Qian claimed), when phase 8 runs, then both Artists are worth 0 and get `PassGreatPerson`, and Marcus Crassus, worth 145 + 3 x 20 = 205 (no focus multiplier), gets `RecruitGreatPerson`.
45. **Patronage (AI-780).** Given a science-focus AI in the Classical era (reserve 55) holding 15 of the 25 points for `person.euclid`, the only Great Scientist offered (Hypatia claimed), which no other civilization can afford, so `missing` is 10 and the gold price `80 + 15 x 10` = 230, when phase 8 runs with 515 gold, then it sends `PatronizeGreatPerson {person.euclid, gold}` (230 ≤ 50% of 515 − 55 = 460); with 514 gold it does not (230 > 229.5).
46. **General retires (AI-790).** Given an AI's `person.hannibal_barca` General (retire: promote 1, land) with movement left and three own land military units within `GP_EFFECT_RANGE` (2), when phase 12 runs, then it sends `ActivateGreatPerson` (`GP_RETIRE_PROMOTE_UNITS` 3 reached). With two such units and no other retire condition, it does not retire and stays adjacent to the larger group.
47. **Luxury swap (AI-820 (1)).** Given AI A with two sources of `res.silk` and none of `res.wine`, and AI B, met and at peace with A, with two sources of `res.wine` and none of `res.silk`, no proposal cooldown in force, and B's acceptance (DIP-960) answering yes, when phase 4 runs, then A proposes a trade deal giving one `res.silk` and taking one `res.wine`, each a per-turn item for `DEAL_TURNS` (DIP-630). With only one Silk source, A offers no swap.
48. **Promise request (AI-825).** Given AI A and the human B, met, at peace, no denunciation either way, where B founded a city 4 tiles from an A City Center 3 turns ago (within `SETTLE_NEAR_RANGE` 5 and `PROMISE_TRIGGER_TURNS` 10), and DIP-025's `promise:promise.no_settling` key toward B is not in force, when phase 4 runs, then A sends `Propose` with the `promise.no_settling` request to B (DIP-810), which sets that key. With the key in force, or with a denunciation either way, A sends no request.
49. **Envoys and levy (AI-870).** Given a domination-focus AI at Prince with 1 unspent envoy, `cs.zanzibar` (trade) where it has 2 envoys, a rival 1 and no suzerain, and `cs.geneva` (scientific) where it has none, both nearer its own capital than any rival's, when phase 9 runs, then Zanzibar scores 6 (reaching 3) + 8 (suzerain) = 14 and Geneva 10 (first envoy): `SendEnvoy {cs.zanzibar}`. With `cs.kabul` (militaristic, matching domination) in place of Geneva, Kabul scores 10 x 150% = 15 and gets the envoy. Given the AI suzerain of Zanzibar, which owns a Warrior and an Archer (`levyPrice` `max(30, 30 + 50)` = 80), in `buildup` against T whose nearest city is 8 tiles from Zanzibar's City Center (`LEVY_RANGE` 10), holding 150 gold in the Classical era (reserve 55), then it sends `LevyMilitary {cs.zanzibar}` (150 − 80 = 70 ≥ 55); with 130 gold (50 < 55), or with T's nearest city 12 tiles away, it does not. Given King (`aiEnvoyKeep` 1), the AI suzerain of Zanzibar with 3 envoys against a rival's 2 (contested) and 1 unspent envoy, then it sends no `SendEnvoy`; on Prince (`aiEnvoyKeep` 0) it sends the envoy.
50. **Free City strike (AI-880).** Given a Free City with Ancient Walls standing and, within `CITY_STRIKE_RANGE`, a visible enemy Warrior at 60 HP (ID 5) adjacent and an enemy Archer at 40 HP (ID 9) 2 tiles away, when the Free Cities planner runs, then it sends `CityStrike` at the Archer, moves no unit, and ends with `SetAIMemory` and `EndTurn`. A Free City without standing walls sends no strike.
51. **Emergency garrison (AI-330 (1)).** Given an Ancient AI (reserve 40) holding 130 gold whose best melee or anti-cavalry type is `unit.warrior` (cost 30: price 120), and a threatened city (AI-180) with no unit in its City Center, when phase 10 runs, then its first purchase is `PurchaseItem {city, unit.warrior, gold}`, leaving 10 gold, below the reserve. Were the city not threatened, buying the Warrior as a `queue[0]` item (item 6) would need 160 gold (price at most gold − 40).
52. **City focus (AI-340).** Given an AI city with `balanced` focus whose growth becomes `capped` (CITY-260) with a food total of +2 and no victory project, when phase 10 runs, then it sends `SetCityFocus {city, production}`, and nothing on the next turn while that holds; when growth returns to `growing`, `SetCityFocus {city, balanced}`; with a food total of −1 while `capped`, `SetCityFocus {city, food}` (food takes precedence).
53. **Free tech (AI-270, TECH-600).** Given an AI holding every Rationalism policy except `pol.rationalism_scientific_revolution`, which it can adopt, with research queue `[tech.banking, tech.mass_production]` (`researchTarget` `tech.mass_production`) and, as its available techs with value above 0, `tech.banking`, `tech.gunpowder` and `tech.scientific_theory` (effective costs 355, 355 and 675), when phase 6 runs, then it sends `SetResearch {queue: [tech.scientific_theory, tech.banking, tech.mass_production]}` and then `AdoptPolicy {pol.rationalism_scientific_revolution}`, whose events include, in order, `PolicyTreeCompleted {tree: ptree.rationalism}`, `EffectGranted` (`freeTech`) and `TechResearched {tech: tech.scientific_theory, cause: free}` (POL-320); the queue is then `[tech.banking, tech.mass_production]` and `researchTarget` is unchanged. Given instead that it also lacks `pol.rationalism_humanism` and can afford one policy only, it adopts Humanism, which does not complete the tree, and sends no `SetResearch` in phase 6. No wonder, `won.oxford_university` included, changes its research.
54. **Autoplayed human seat (AI-060, ruling E16).** Given testing-balance.md's `ui-blockers` state (seat 0 human with the blockers `villageReward`, `chooseResearch`, `chooseProduction` for 2 cities, `proposal` for Trajan's deal and `unitsNeedOrders` for 3 units), when the TEST-425 driver plans civilization 0, then phase 2 sends `ChooseVillageReward` with the option of the higher table 3.4 gold-equivalent and `RespondProposal {proposal, accept}` with `accept` equal to `wouldAccept`'s answer for civilization 0 (DIP-960: `dealValue`'s `accept`); phase 5 sends `SetResearch`; phase 10 sends `SetQueue` for both cities; phase 13 sends `SetUnitOrder {unit, order: 'skip'}` for every unit VIC-290 still lists; the output ends with `SetAIMemory` and `EndTurn {force: false}`, which is accepted, and no `aiBlockerUnresolved` is logged; after the next `units` step none of those units has an order. Given `ui-freecity` (a pending `freeCityOffer` to civilization 0), phase 2 sends `AnswerFreeCity {city, accept: true}`, the city joins civilization 0 (LOY-610) and phase 10 queues an item in it. Given a spectator setup, civilization 0 sends no `AnswerFreeCity`, `RespondProposal` or `skip` order (LOY-600 joins at once, proposals to it are answered inside `Propose`, VIC-290 applies to nobody).

## 10. Out of scope

Look-ahead search, learning, behaviour trees and time-based planning (R-ai 3.10; ARCH-540); technology trading (TECH-040) and hidden agendas (R-dip 3.12); air units, nuclear weapons, espionage, world congress, religious combat and victory (decisions.md); more than one offensive operation (B11); corps and armies (B9); difficulty bonuses to combat strength or free Settlers (R-ai 3.8); wars on city-states; citizen micromanagement beyond focus and AI-345's specialist locks (cities.md's citizen manager, CITY-240); backstabbing a treaty partner (the AI gives notice only on attitude).

## 11. Derivation

- **Architecture:** R-ai 3.1 (Unciv order, argmax over short lists) plus every "AI coverage" item of rulings section C and B11; 2 s from B12; per-civ budgets from ARCH Table 3.16.
- **Power:** ruling B11 and ARCH-590 as written: `AI_POWER_X100` of each unit's CS, one number shared with units-combat.md section 8 and diplomacy.md's demand and pact checks, so the AI never proposes what validation refuses. (An earlier draft used each unit's main strength; it was dropped because no other document used it.)
- **Settling:** R-ai 3.2 (Unciv, Vox Populi), ring 3 added for the radius-3 work area (A9); `districtTerm` R-districts 3.10; loyalty guard R-civ6-extras 1. `SETTLE_SEARCH_RADIUS` 10 instead of R-ai 3.2's 8: that report's maps were smaller, while ours spread cities of work radius 3 at spacing 4 to 6 over 54x32 and 60x38 maps (B8), so a radius of 8 leaves the second continent ring of sites out of reach of the capital for longer.
- **Production and planner:** R-ai 3.3 (`need x value / turns`, Unciv), Unciv opening (scout, warrior, settler at population 2, worker); R-districts 3.10 and districts-buildings-wonders.md table 3.9 (planning at founding answers CFC 648444). Food weighs 1.5 in every focus (table 3.3) because R-ai 1.3 and 3.3 rank food first (Unciv: food x3, production x2) and table 3.10's `tileValue` already uses 1.5 x food. `WONDER_MAX_TURNS` 25 rather than R-ai 3.3's 30 (15% of 200 turns): A17 targets 15 to 22 turns for a wonder in the capital at unlock, so 25 admits every on-target wonder in the best city while refusing the 30-turn builds that lose races. Gold-equivalents value production at A5's 4 gold per point; an era-score point converts back to exactly `ERA_SCORE_VALUE` value points (AI-140, AI-160); eurekas use whole science (TECH-200 costs are tenths).
- **Posture and motivation:** R-ai 1.5 and 3.5 (Unciv), including the planning duration `max(3, 10 - motivation / 10)` used for `declareTurn` and the hysteresis (plan above the threshold, abandon below 0); thresholds and denunciations are diplomacy.md's (R-dip 3.9). The unique-unit window answers civilizations.md section 8 (the Eagle Warrior is "dead weight" for an AI that never fights early, R-pol 4).
- **Launch:** B11 and `siege_grid5_out.md`: with package F3 two siege units take Medieval and Renaissance cities in 5 to 8 turns while one-siege mixes fail or stall, hence the template. The 8 turns count from arrival; the march is capped separately at 12. Expected damage matches `predict`; a pessimistic variant (roll 90 dealt, 110 received; `research/_work/spec/ai/sim.py`) rejected the Renaissance two-Bombard army the grid captures in 8 turns, so it was not adopted. Table 3.15's order, retreat timing, wall term and melee condition are those `research/_work/spec/ai/sim2.py` uses to reproduce scenarios 4 and 5. Raising a slot once per 5 turns keeps an army from swelling to `SIEGE_SLOT_MAX` within a few turns of failed tests. `LINE_SLOT_MAX` 4 is B11's "3 to 4 melee or anti-cavalry", and table 3.8's Ancient line is 3 / 4 for the same reason, so failed tests raise only the siege slot. Table 3.15 and `dangerTo` read units-combat.md's constants by name (section 4), so tuning `SIEGE_VS_STRIKE_BONUS` or the wall constants, which units-combat.md section 12 moves first, moves `simulateSiege` and `predict` together. `OP_STALL_TURNS` 10 rather than R-ai 3.5's 16 (8% of 200): a working siege makes progress every turn (bombardment alone damages walls or HP), and B11 predicts captures within 8, so 10 idle turns already mean failure.
- **Tactics:** R-ai 3.6 (Unciv `BattleHelper`). **Naval:** R-lun 3.12. **Religion, trade, policies, great people, city-states:** R-rel 3.10, R-trade 3.5, R-pol 3.7, the section 8 lists of their documents. **Camps:** world.md section 8 (value against `predict` losses); 8 tiles matches its "raider source within 8 tiles"; losses priced at A5's 4 gold per production point. **Legion:** civilizations.md section 8 (Forts at hostile borders, roads between cities).
- **Diplomacy:** R-dip 3.7 to 3.9 through diplomacy.md's constants and gates; victory denial per B11 with VIC-200's `victoryDenialMax`, limited on lower levels against dog-pile feedback; "close to victory" is diplomacy.md's `attitude.close_to_victory`, so the AI reacts exactly when attitudes do.
- **Difficulty:** B5, G5; Chieftain's top-3 is Civ V's option pool (R-ai 1.3), carried by `aiTopChoices`; victory-flow.md's `ratioHumanDivisorPct` follows Unciv's `aiUnitCostModifier^1.5`, that is `(1 + aiYieldPct / 100)^1.5` on the levels above Prince (1.15^1.5 and 1.30^1.5) and no divisor below. Every difficulty number lives in victory-flow.md table 3.4 (VIC-150; the pattern of ruling E14), so ai.md reads `aiEnvoyKeep` and `ratioHumanDivisorPct` there.
- **Blockers under autoplay:** ruling E16. A Free City offer is accepted because an AI-controlled seat joins automatically (LOY-600), so an autoplayed seat ends where an AI seat would; units needing orders get `skip`, the only order that expires by itself (units-combat.md table 3.13), so autoplay leaves no sleeping or fortified units behind for the player. Blockers that arise during the turn (a village entered in phase 12, a city founded or kept late) are why phase 13 rereads `getBlockers`: a hard blocker left there would make even `EndTurn {force: true}` fail (ARCH-510).
- **Free tech:** ruling E20 and TECH-600. The Rationalism finisher completes the current research at adoption (POL-320; culture-policies.md scenario 10), so the research is set before the `AdoptPolicy`, never after; the rest of the queue is kept so the dedication rule (AI-260) continues after the free tech.
- **Personalities:** civilizations.md table 3.2 and section 11 (R-pol 3.6 mapping; two leaders per victory type; religion weights two high, two medium, two low per R-rel 3.10). The jitter is clamped to `PERSONALITY_MIN..PERSONALITY_MAX` so that it never leaves the data's range.
- **Gates:** R-ai 4, R-rel 3.10, R-dip 3.13, R-lun 3.14, R-pol 3.7, A13, A17, R-combat 3.10; G2 and G3 use testing-balance.md's N21 and N18 bands. testing-balance.md owns how each row is run (table 3.13: batches, cadence, gate or WARN); G19 is its weekly TEST-720, whose two consecutive passes map.md MAP-120 requires before the `2+2` layout becomes the default.

## 12. Tuning notes

- **Watch:** first war turn and wars per leader; launches and captures (G5, G6); idle Settlers and city counts at turns 60, 100, 150 (G2, G3); AI phase p95 on Large (G1); victory turns (G13 to G15); the first district in AI capitals (about T30 for a human, economy check); camps cleared by majors before turn 80 (world.md section 12).
- **Too passive:** lower diplomacy.md's `WAR_MOTIVATION_NEUTRAL` (it moves AI-460 and the DIP-940 gate together; never tune a copy), then `GATHER_MIN_PCT`; never `SIEGE_PREDICT_TURNS` (a ruling). **Too aggressive or dog-piling:** raise `WAR_MOTIVATION_HOSTILE`, `WAR_MOTIVATION_UNFRIENDLY`, `WAR_MOTIVATION_NEUTRAL`; lower `MOT_DENIAL_WARNING`, `MOT_DENIAL_CLOSE`, `MOT_UNIQUE_WINDOW`; `victoryDenialMax` is victory-flow.md's.
- **Failed sieges (G6):** raise `SIEGE_SLOT_MAX`, lower `SLOT_RAISE_INTERVAL`; try `SIM_BESIEGE_UNITS` 4 (`LINE_SLOT_MAX` is fixed by ruling B11). **Slow expansion:** raise `SETTLER_VALUE`, `SETTLE_SEARCH_RADIUS`. **Wonder hoarding:** lower `WONDER_VALUE_A`. **Science pace (G14):** `SCIENCE_PREP_VALUE` before AI yields.
- **Over budget:** lower `AI_PATH_CALLS_CAP`, `AI_SETTLE_CANDIDATES_MAX`; never cap kills or captures. **Landings (G19):** raise `NAVAL_SHARE_OVERSEAS`, `LANDING_MIN_ESCORTS`; the `2+2` flag stays off until G19 (TEST-720) has passed two consecutive weekly runs (AI-990, MAP-120).
