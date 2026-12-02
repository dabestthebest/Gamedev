# AI opponents: research and recommendations

Web tools worked this session. Flags: **V** = confirmed in a source read this session; **U** = recalled only. "VP DLL" = the Community Patch / Vox Populi DLL for Civ V, derived from Firaxis' Brave New World source: the structure is Civ V's, the constants are VP defaults shown in code comments. Unciv (a Civ V G&K reimplementation) values are from `master` as read today.

## 1. Franchise reference

### 1.1 How the AIs are layered

| Game | Layer | What it does | Flag |
|---|---|---|---|
| Civ V | Grand Strategy | "sets the victory conditions to pursue" | V |
| Civ V | Flavors, economic and military strategies | Personality weights, shifted by strategies "re-evaluated after a configurable amount of turns" for long-term consistency | V |
| Civ V | Military AI | Picks cities to attack or defend; defence state ENOUGH / NEUTRAL / NEEDED / CRITICAL | V |
| Civ V | City Strategy AI | Picks a unit or building; scoring delegated to per-type production AIs | V |
| Civ V | Operational + Army AI | Builds armies (also settler + escort). States: RECRUITING_UNITS → GATHERING_FORCES → MOVING_TO_TARGET → AT_TARGET. Aborts include HALF_STRENGTH, LOST_TARGET, TIMED_OUT | V |
| Civ V | Tactical AI | "Dominance zones" around each city; strength ratio picks a posture; units that can reach a target are run through a combat simulation, executed "if the simulation yields a good result" | V |
| Civ V | Homeland AI | Civilians and peacetime military: explore, settle, garrison, heal, sentry, worker, patrol, upgrade | V |
| Civ V | Danger plots | Each AI caches which plots the enemy can attack and avoids them | V |
| Civ V | Admitted weakness | Homeland and tactical AI "greedily assign the first possible move without checking alternatives"; "most of the time is ultimately spent for pathfinding and combat simulation" | V |
| Civ VI | Behaviour trees + operations | Data tables (BehaviorTrees, BehaviorTreeNodes, TreeData); city-attack operations gated by a minimum odds of success and team requirements; modders call it nearly undocumented | V (forum threads); details U |
| Civ VI | Agendas | One visible historical agenda plus one hidden (Gathering Storm: two hidden); the leader likes or dislikes you by whether you match | V |
| Unciv | Fixed per-unit priority list | escort settler → ruin → HP<50 retreat/heal → relieve sieged city → attack → retake city → march on enemy city → clear camp → garrison → heal → advance on enemy within 5 tiles → mass at border → explore | V |
| Freeciv | "Want" | Every option gets a numeric want. `Battle_Profit = ShieldsLostByEnemy × P(win) − ShieldsLostByUs × P(lose)`; future benefit discounted by `((MORT−1)/MORT)^delay`, MORT = 24 | V |

Civ V/VP posture rule (V): a side is dominant when the strength ratio is above 170% or below 30% (`AI_TACTICAL_MAP_DOMINANCE_PERCENTAGE` 70). In enemy land: city about to fall → SURGICAL_CITY_STRIKE; enemy dominant, or enemy melee > 3× ours while we are mostly ranged → WITHDRAW; even → ATTRITION or EXPLOIT_FLANKS; friendly dominant → STEAMROLL. In own land: HEDGEHOG if the enemy is dominant, else COUNTERATTACK.

### 1.2 Settle-site scoring

| Item | Unciv `CityLocationTileRanker` (V) | Civ V VP `CvSiteEvaluationClasses` (V) |
|---|---|---|
| Tile yield weights | food 1.2, production 1, science 1, culture 1, gold 1/3 | food 12, production 8, gold 8, happiness 8, science 5, faith 4, resources 3, strategic 3 |
| Ring weights | centre ×3, ring 1 ×1.5, ring 2 ×1 | rings 1–5: 6, 6, 3, 1, 1 |
| Resources | bonus +1, strategic +2, luxury +10; first new luxury type +10 more | via the resource multiplier |
| City tile | river +20, hill +14, by mountain +5, coast +3; on a resource −4 (bonus resource −8 more) | river +35% of total, coast +40%, on resource −10%, chokepoint +10% |
| Distance to own cities | 3 → −25, <3 → −30, 4 → +6, 5 → +8, 6 → +4, 7 → +2; doubled for the capital | minimum range 3, sweet-spot dropoff 4 |
| Other | −2.4 per missing map-edge tile; −3% per tile from the settler; search radius `clamp(8 − distFromHome, 1, 5)`; unexplored tiles valued at local average; settle in place if within 2 points of the best | requires "some food close by ... and some hammers" |
| Settler gating | ≤2 settlers in flight; happiness > city count; military units ≥ cities; city pop ≥ 3; highest-production city builds | n/a |

### 1.3 City production (Unciv `ConstructionAutomation`, V)

| Rule | Value |
|---|---|
| Choice | `argmax(choiceModifier / remainingWork)` |
| Building value | yield delta, food ×3, production ×2, gold ×2; happiness ×3 if happiness <10 or < city count; then personality scaling |
| Workers wanted | 1 with one city; `1.8 × cities` up to 5; `9 + 1.3 × (cities − 5)` beyond; modifier `wanted / (workers + 0.17)` |
| Military at peace | only above-average-production cities; none if income <0 or units > `max(7, 5 × cities)` |
| Military modifier | `1 + sqrt(cities / (units + 1)) / 2`; ×2 at war; 2 if afraid of barbarians; 5 if a settler waits unescorted |
| Wonders | only above-average-production city and total population ≥ 12 |
| Unit type | ungarrisoned city at peace: best ranged; else random among types stronger than best/3 |
| Civ V option pool (V, wiki) | AI picks among its top N scored options: N = 10 Settler, 4 Chieftain, 3 Warlord, 2 Prince and above |

### 1.4 Tactics (Unciv `BattleHelper`, `UnitAutomation`, `NextTurnAutomation`, V)

| Rule | Value |
|---|---|
| Attack a unit | `200 − targetHP + damageDealt + 5 × movementLeft`; civilian 50 (+60 settler) |
| Attack a city | 100; siege +100; ranged +10; `−(cityHP − 60)/2`; +15 per friendly and −5 per enemy unit within 2; **10000 if a melee unit can capture** |
| Thresholds | attack only if score > 30; never if retaliation ≥ own HP; melee avoids a city that would kill it in about two exchanges unless ≥5 friends within 3 |
| Retreat / heal | HP < 50: retreat if enemy within 3, else heal; heal in place if full in 2 turns; pillage to heal |
| Move order | settlers, civilians, then `distanceToEnemy + HP/10 − promotions + (ranged 10, melee 30)` |
| City assault | with >4 own units within 4 tiles: siege fires first, melee hit the most-surrounded enemy; all-in below 20% city HP |
| Target | enemy city closest to our capital plus that civ's cities within 10 tiles; "only focus on *attacking* 1 enemy at a time" |

### 1.5 War decision (Unciv `MotivationToAttackAutomation`, `DeclareWarPlanEvaluator`, V)

Motivation = −15 base (personality-scaled) + strength ratio (abridged: >5 → +20, >2 → +10, >1.4 → +4, >1.2 → +2, 0.8–1.2 → −5, >0.6 → −10, >0.4 → −20, else −40) + target score (>2× ours +15, >1.5× +10, >1.25× +5) + production ratio (+10 to −15) − 20 per concurrent war + distance (nearest cities >20 apart −10, >14 −8, >10 −3, <6 +5) + relationship (+10 to −10) + 15 if the target is about to win; −50 with no land path. Plan when `motivation > 15`; declare unplanned when `> 40`; planning lasts `max(3, 10 − motivation/10)` turns. Against a human the ratio is scaled by `aiUnitCostModifier^1.5`, so bonus-fed AIs are not extra aggressive.

### 1.6 Difficulty handicaps

| Game / level | AI bonuses | Flag |
|---|---|---|
| Civ IV Noble; Deity | costs 100%; Deity 60% plus 4 defenders, 2 workers, 1 explorer, 4 free techs | V |
| Civ V BNW, every level | AI base handicap: research cost 85%, policy cost 75%, base happiness 15 (human Prince 9) | V |
| Civ V BNW King | growth 90%, train 85%, construct 85%, 1 free tech, +1 defender, free XP 10 | V |
| Civ V BNW Emperor | growth 80%, train 80%, construct 75%, 3 free techs, +1 defender, +1 scout | V |
| Civ V BNW Immortal | growth 70%, train 65%, construct 60%, 4 free techs, +2 defenders, +1 worker, +1 scout | V |
| Civ V BNW Deity | growth 55%, train 50%, construct 50%, 5 free techs, **+1 settler**, +2 defenders, +2 workers, XP +100% | V |
| Civ VI Prince → Deity | science/culture/faith +8% → +40%; production/gold +20% → +100%; combat 0 → +4; settlers 1/1/2/2/3; warriors 1/2/3/4/5; builders 0/1/1/2/2 | V in the wiki table. I recall Deity commonly quoted as +32% / +80% (U); the offset is unresolved |
| Civ VII Governor → Deity | combat 0/+1/+3/+5/+8; unit production 0 → +160%; other yields 0 → +80% | V |
| Freeciv | Handicap flags, not yields: H_FOG, H_MAP, H_TARGETS (no unseen information); 'easy' "does random stupid things" | V |

### 1.7 Barbarians

| Rule | Value | Flag |
|---|---|---|
| Civ V | camps on unobserved land without a resource; 25 gold at Prince; one unit stays in camp; roamers "won't attack stronger units", hit the weakest, pillage, capture civilians | V |
| Civ V grace | turn barbarians may enter player land: Settler never, Chieftain 60, Warlord 20, Prince+ 0; land target range 5 at Prince | V |
| Civ VI | scout must find a city and return; then a wave of 3–6 units; no healing without pillaging; tech = known by half the civs; camp gold 50 at Prince | V |
| Unciv placement | 50% chance per turn to try; camps ≥7 tiles apart, ≥4 from capitals; a destroyed camp blocks 4 tiles for 15 turns | V |
| Unciv spawning | every 8–12 turns, faster by up to 3, slower by 8/5/3/0 on the four lowest levels; halved when attacked; no roamers before turn 10; none if >2 barbarians within 4 tiles | V |
| Unciv unit AI | HP<50 pillage to heal → attack if profitable → pillage → wander; ranged act before melee | V |

## 2. Player feedback

**Broad consensus (many threads, many years)**

- **Tactical failure under one unit per tile is the top complaint.** Attacks arrive "a unit or two at a time", "catapults sent ahead unsupported", the AI is "1 turn away from potentially capturing a city and decide[s] to stop", "not taking cities at 0 health with melee units", unescorted settlers, exposed embarked units (CivFanatics "Why Civ 6's AI sucks", "Technical commentary on Civ/game AI"). From 2010: "A bigger army can actually be worse than a smaller one because it can't move" ("1 unit per hex: failed experiment").
- **The designer agrees.** Jon Shafer: Civ V's AI "floated from one 'strategy' to another without any real cohesion"; leaders "were all crazy, and in the exact same way"; with 1UPT "the map filled up pretty quickly".
- **Passive AI.** Civ VI AIs jointly declare war and "did not move a single unit toward my lands"; aggression fades "by the Medieval era or so"; the AI "rarely purposefully tries to thwart your victory condition" (CivFanatics "AI too passive in Civ VI?"). Counterpoint there: on Immortal one AI "always sends all the troops they have".
- **Arbitrary agendas.** Agendas the player cannot act on "are just arbitrary penalties"; leaders call you "weak in espionage turn 25"; AIs declare war, attack ineffectively, then offer gold for peace (CivFanatics "Everything that doesn't work with diplomacy right now"; four posters on agendas).
- **Forward settling, junk cities.** Civ VII forward settling is "almost impossible to play against" and the captured city is "fairly useless" (OpenCritic, citing r/civ). Posters report AIs preferring one-tile islands and counting already-claimed resources.
- **Bonuses instead of brains.** "The AI doesn't get smarter, it just gets more bonuses" (Steam; search summary only). Soren Johnson: gradual discounts "never earned much ire" because "their effect is too small to notice on a turn-by-turn basis"; free units under fog showed the AI "playing by different rules"; "transparency is the antidote to suspicion and distrust".

**What feels good**

- Removing "obvious mistakes" matters more than depth ("Technical commentary").
- Legible motives. Johnson: depth is worthless "if that is not made transparent to the player". Civ IV's numeric attitude modifiers and Vox Populi's "Transparent Diplomacy" are praised (search summaries only).
- Role-play over ruthlessness by default: Civ V's dog-pile on a winning human is "a terrible mechanic" that "makes diplomacy meaningless"; Old World keeps play-to-win behaviour in an opt-in Competitive mode.
- Vox Populi is cited as proof a competent 1UPT AI is possible (Aristos, CivFanatics).

**One-off or contested:** "The AI cannot be fixed" (Bibor); better AI would need "10 minutes between turns" (Victoria); a modder says removing random patrols "reduced turn times by as much as 40%".

## 3. Recommendations for the small game

### 3.1 Architecture (about 950 lines)

| Module | Lines |
|---|---|
| `aiMaps`: danger map, strength influence, city threat | 80 |
| `aiStrategy`: posture state machine, war target, one army operation | 120 |
| `aiSettle`: site score, reservation | 90 |
| `aiProduction`: item utility, research pick, gold spend | 150 |
| `aiWorkers` | 90 |
| `aiExplore` | 50 |
| `aiTactics`: kill planner, attack and position scores, retreat, garrison | 230 |
| Barbarians (reuse `aiTactics`) | 50 |
| Difficulty table, personalities, debug overlay, glue | 90 |

Turn order (Unciv's): maps → strategy → research → cities → settlers → workers → military → scouts. Every decision is `argmax(score)` over a short candidate list, never first-match. Personality = five multipliers in 0.7–1.3 (expansion, aggression, science, builder, loyalty), like Unciv's ±30%.

### 3.2 Settle-site score

`score = Σ ringWeight × tileValue + siteBonus + spacing − penalties`

| Term | Value | Derivation |
|---|---|---|
| tileValue | `1.5×food + production + 0.5×gold + science`; new luxury +6, strategic +3, bonus +1 | Unciv and VP both rank food first, gold last |
| ringWeight | ring 1 ×1.5, ring 2 ×1, ring 3 ×0.5; centre not counted | Unciv 3/1.5/1; VP 6/6/3 |
| siteBonus | fresh water +8, coast +4 (0 without ships), hill +5, on a luxury −4 | Unciv +20/+3/+14/−4, scaled down |
| spacing | below minimum forbidden; minimum +0, +1 tile +6, +2 tiles +8, +3 tiles +4, +4 tiles +2; capital counts double | Unciv table |
| forward-settle guard | forbidden if nearer a foreign capital than any own city; −15 within 2 tiles of foreign borders | forward-settling complaints |
| junk-city guard | reject below 60% of the capital's own score, or with fewer than 8 land tiles in radius 2 | island and "iceball city" complaints |
| danger | −10 per barbarian camp within 3; forbidden with a visible hostile unit within 2 | Freeciv to-do list |
| travel | −3% per path tile; search within 8 tiles of own cities; reserve the tile | Unciv |

Gating: one settler in flight (two on 60×40); founding city pop ≥ 2; military units ≥ cities; stop at the city cap or when no site passes. Settlers cross only danger-0 tiles or move with an escort. Square grid: same numbers with Chebyshev distance for 8-way movement; ×1.4 on distance thresholds for 4-way.

### 3.3 City production

`utility = need × value / turnsToBuild`, ±10% jitter; on Easy pick randomly among the top 3 (Civ V's option pool).

| Item | need × value |
|---|---|
| First city | fixed opening: scout → warrior → settler at pop 2 → worker |
| Settler | 3.0 × expansion when gating passes |
| Worker | `wanted / (workers + 0.17)`, wanted = `ceil(0.75 × cities)`. Consumable builders instead: one per city with ≥3 unimproved worked tiles |
| Military | `1 + sqrt(cities/(units+1))/2`; ×2 in BUILDUP/ATTACK; ×5 in a city where enemy strength within 3 tiles exceeds the garrison; 0 at peace once units ≥ `max(3, 1.5 × cities)` or income < 0 |
| Building | yield delta × (food 3, production 2, science 1.5, gold 1, culture 1, happiness 2); gold 2 if income < 0; walls 4 in a border or threatened city, else 1 |
| Wonder | building value × 1.5; top-production city only; only if it takes ≤ 15% of game length; one at a time |

Army mix. 1UPT: 50% melee, 35% ranged, 15% siege or cavalry. Stacks: 60% best attacker, 25% best defender, 15% siege. Build the class furthest below target.

### 3.4 Workers and scouts

- Worker tile score = weighted yield gain + 5 if it connects a luxury or strategic resource + 2 if worked now − 0.5 × path distance. Skip tiles with danger; one worker per tile; flee to the nearest city when a hostile unit is within 2. Roads only from each new city to the capital.
- Scout: best reachable tile by `2 × tilesRevealed + (hill ? 1 : 0) − 5 × danger`; otherwise path to the nearest frontier; detour to a ruin within 4. One scout (two on 60×40); it becomes a garrison when nothing is left or after 30% of the game.

### 3.5 Posture state machine

| Transition | Condition |
|---|---|
| any → DEFEND | at war and enemy strength within 4 tiles of an own city ≥ 0.75 × own local strength, or an own city below 60% HP |
| PEACE → BUILDUP | best target's motivation > 15 (1.5 formula, reduced to base, strength, score, distance, relationship, −20 per current war). Not before 10% of game length; in a 2-civ game not before 25% unless forward-settled |
| BUILDUP → ATTACK | army gathered at the own city nearest the target with strength ≥ 1.5 × (visible defenders + city strength); declare with a stated reason |
| BUILDUP → PEACE | not ready after 10% of game length (min 6 turns), or motivation < 0 |
| ATTACK → ATTACK | on capture, retarget the nearest enemy city within 10 tiles while the ratio ≥ 1.0; refuse peace while ratio ≥ 1.5 and the enemy holds ≤ 2 cities |
| ATTACK → PEACE | army below 50% of starting strength, or no city damage for 8% of game length |
| DEFEND → previous | no enemy near own cities for 3 turns |

Minimum 3 turns per state; one war at a time. Three turns before declaring, the player sees "troops massing on your border". Attitude modifiers are shown as numbers. Humans and AIs are scored identically apart from the early grace period.

### 3.6 Tactical scoring (`expectedDamage()` comes from the combat module)

| Step | One unit per tile | Stacks |
|---|---|---|
| Kill planner | per visible enemy by ascending HP: if units in reach can deal ≥ its HP, commit them, ranged first | per enemy tile: attack if best attacker vs best defender wins ≥ 60%, or ≥ 40% with ≥3 more units |
| Attack score | `200 − targetHP% + dealt − taken + 100 if kill + 30 if already hit this turn + 5 × movesLeft`; skip if ≤ 30 or taken ≥ own HP | siege first, then attackers by odds; stop below 40% |
| City | 100, siege +100, ranged +10, `−(cityHP% − 60)/2`, +15 per friend within 2; **always capture with melee when possible** | assault when stack strength ≥ 1.5 × defenders × defence modifiers |
| Position | `−2 × dist(objective) + 10 × defenceBonus − k × danger`, k = 1 ranged, 0.5 healthy melee, 2 below 50% HP; ranged +8 with a target in range and no adjacent enemy melee; melee +4 per adjacent friend | one stack at the slowest unit's speed; best defender always stays in it |
| Objective | melee adjacent to target; ranged and siege at maximum range; when marching, nearest-to-target moves first | best-defence neighbour of the target |
| Retreat | HP < 40%, danger > 0, no kill available: go to the lowest-danger reachable tile, then home; heal to 80% | wounded stay inside a stack that has a healthy defender, else walk home |
| Garrison | one unit per city never leaves (ranged preferred); two in cities within 5 tiles of a foreign city during DEFEND | one or two best defenders |

### 3.7 Maps and speed

- `danger[tile]` = summed expected damage from each visible hostile unit within its moves + range by grid distance, plus city bombardment. `influence[civ][tile]` = Σ strength × HP% / (1 + distance) within 4 tiles. `Float32Array`, rebuilt once per AI turn.
- Scale: 2,400 tiles and about 200 units at most. One movement flood per unit for local choices; A* with a binary heap only for long routes, cached and re-planned when blocked. No random patrols.
- 50 ms per civ; one timer slice per civ; animate only visible moves; cap every loop. Seeded random numbers.
- The AI uses only explored tiles and visible units. Its one global input, each civ's total military strength, is also on the player's score screen.

### 3.8 Difficulty

| Level | AI production, growth, science | Start | Behaviour |
|---|---|---|---|
| Easy | costs ×1.25 | – | top-3 random choice; motivation −10; barbarians stay out of player borders for the first 10% of turns |
| Normal | none | – | full |
| Hard | +15% | +1 warrior | full |
| Very hard | +30% | +1 warrior, +1 worker, one free promotion | full |

Derivation: Civ V King (85% costs ≈ +18%) and Emperor (80% ≈ +25%) bracket the top two levels. Immortal/Deity values, free settlers and Civ VI's combat bonus are excluded: with a 4–10 city cap one free settler is 10–25% of a finished empire, and front-loaded starts make only the early game dangerous. Show the multipliers on the setup screen.

### 3.9 Barbarians

Camps on unseen unowned land, ≥ 6 tiles apart and ≥ 5 from any city; at most `max(1, floor(landTiles / 120))` (about 2 on 30×20, 10 on 60×40). One fortified defender per camp; a roamer every `clamp(round(T / 25), 4, 8)` turns (T = game length; Unciv's 8–12 shortened for short games); none in the first 5% of turns; at most 2 per camp. Unit = best type known to half the civs. Roamers use the tactical scorer against the nearest unit or improvement within 5 tiles, pillage below 50% HP, and cannot capture cities. A cleared camp pays about one cheap unit's cost.

### 3.10 Leave out

Naval invasions, air units, multi-front wars, AI-to-AI technology trading (read as a "trading cartel"), agendas the player cannot influence, victory-denial dog-piles on Normal, behaviour trees, look-ahead search, learning, promotion planning, citizen micromanagement beyond the shared city governor.

## 4. Open questions and risks

- **One unit per tile or stacks** decides about 150 lines and most bug risk. Stacks need no position scoring and are safer for an LLM-built AI; 1UPT needs the kill planner, march ordering and roomy maps.
- Combat rules the AI depends on: ranged attacks, zone of control, city bombardment, capture rule, healing.
- Whether diplomacy exists; without it posture uses strength, distance and score only.
- Persistent workers or consumable builders; whether roads matter; city cap and minimum spacing.
- The Civ VI yield figures conflict between the wiki and my recollection; none of our numbers depend on them.
- Weights are derived, not play-tested. Build headless AI-vs-AI autoplay early and assert: no exceptions, no settler idle over 10 turns, every AI at ≥ 3 cities by 30% of the game, a city captured in half the runs, AI phase under 300 ms. Add a debug overlay for posture, target and site scores.

## 5. Sources

- Unciv: https://github.com/yairm210/Unciv/tree/master/core/src/com/unciv/logic/automation (`unit/CityLocationTileRanker.kt`, `BattleHelper.kt`, `UnitAutomation.kt`, `WorkerAutomation.kt`, `HeadTowardsEnemyCityAutomation.kt`; `city/ConstructionAutomation.kt`; `civilization/NextTurnAutomation.kt`, `MotivationToAttackAutomation.kt`, `DeclareWarPlanEvaluator.kt`, `BarbarianManager.kt`, `BarbarianEncampment.kt`, `BarbarianAutomation.kt`; `Automation.kt`), `models/stats/Stats.kt`, `android/assets/jsons/Civ V - Gods & Kings/Difficulties.json`
- Civ V Community Patch DLL: https://github.com/LoneGazebo/Community-Patch-DLL (`CvGameCoreDLL_Expansion2/GAMECORE_OVERVIEW.md`, `CvTacticalAnalysisMap.cpp`, `CvSiteEvaluationClasses.cpp`, `CvAIOperation.h`, `CvArmyAI.h`, `CvMilitaryAI.h`; `CvGameCoreDLLUtil/include/CvEnums.h`)
- Freeciv: https://raw.githubusercontent.com/freeciv/freeciv/main/doc/README.AI
- https://civilization.fandom.com/wiki/Difficulty_level_(Civ5)
- https://civilization.fandom.com/wiki/Difficulty_level_(Civ6)
- https://civilization.fandom.com/wiki/Difficulty_level_(Civ4)
- https://civilization.fandom.com/wiki/Difficulty_level_(Civ7)
- https://civilization.fandom.com/wiki/Barbarian_(Civ5)
- https://civilization.fandom.com/wiki/Encampment_(Civ5)
- https://civilization.fandom.com/wiki/Barbarian_(Civ6)
- https://civilization.fandom.com/wiki/Agenda_(Civ6)
- https://civilization.fandom.com/wiki/Diplomacy_(Civ6)
- Jon Shafer, "Revisiting the Design of Civ 5": https://gamedeveloper.com/design/revisiting-the-design-of-civ-5
- Soren Johnson, "Game AI & Our Cheatin' Hearts": https://www.gamedeveloper.com/game-platforms/analysis-game-ai-our-cheatin-hearts
- Soren Johnson interview: https://franklantz.substack.com/p/ai-games-and-civilization
- Soren Johnson, Old World Designer Notes #3: https://www.designer-notes.com/?p=1696
- https://forums.civfanatics.com/threads/why-civ-6s-ai-sucks.646173/
- https://forums.civfanatics.com/threads/technical-commentary-on-civ-game-ai.629321/page-3
- https://forums.civfanatics.com/threads/1-unit-per-hex-failed-experiment.387544/
- https://forums.civfanatics.com/threads/ai-too-passive-in-civ-vi.680516/
- https://forums.civfanatics.com/threads/everything-that-doesnt-work-with-diplomacy-right-now.608690/
- https://forums.civfanatics.com/threads/the-ai-is-still-bad.694495/latest
- https://forums.civfanatics.com/threads/civilization-7-behavior-tree-system-architecture.695219
- https://forums.civfanatics.com/threads/can-someone-please-help-me-understand-how-the-behaviortrees-work.608855
- https://opencritic.com/news/12009/civilization-7-fans-are-getting-sick-of-aggressive-forward-settling-ai
- Search-result summaries only, pages not opened: Steam Civ V/VI threads on AI bonuses; CivFanatics threads on Civ IV attitude modifiers and Vox Populi "Transparent Diplomacy"
