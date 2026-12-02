# Completeness check: decisions and required systems

Checked on 2026-11-30 against `decisions.md` and the 17 reports in this folder. Downloads and scripts are in `_work/completeness/`.

Four reports (`economy.md`, `world-systems.md`, `tech-pacing.md`, `player-feedback.md`) and partly `ai.md` were written at 21:09, before the user fixed the decisions. They still propose options the decisions rule out: no districts, merged housing, score and Hegemony victories, minimal diplomacy, no city-states, and 12/20/35-tech trees. Where they disagree with a decision or a later report, this check names the canonical source (section 2).

Status key: **complete** = the report gives rules and numbers an agent can implement and test. **partial** = rules exist but are missing numbers, edge cases or a screen, or they conflict with another report. **missing** = no report specifies the system.

---

## 1. Coverage matrix

### 1.1 User decisions

| # | Decision | Report and section | Status | Note |
|---|---|---|---|---|
| 1 | Polished: animations, sound, tuned balance | engine-art 3.3–3.9; tech-arch 3.7 (animation queue), 3.13 (simulation); agent-workflow M5 | complete | Tuning is by AI-only simulation, as designed |
| 2 | Hex; 1 military + 1 civilian per tile | tech-arch 3.5–3.6; combat 3.3; mapgen 3.1 | complete | |
| 3a | Domination: every rival's original capital | world-systems 3.1 | partial | world-systems uses "K of N capitals" (K = 3 of 4); elimination, Palace relocation and check timing are missing. **Filled: G1** |
| 3b | Science: research the tree, then a space-launch project | world-systems 3.1; districts 3.2 (built in an Industrial Zone city with a Factory); civ6-extras 2 (era score) | partial | Three sequential stages in the capital, costs given as wonder multiples; no project list tied to the tree. **Filled: G3** |
| 3c | Culture: policies plus a final project | policies-civs 3.5 | complete | 20 policies, then the 800-production Utopia Project; warnings and counterplay included |
| 3d | No score victory | world-systems 3.1–3.2 | conflict | world-systems still proposes Score and Hegemony victories; player-feedback 3.3 adds "Declare victory". Removed in G4; score kept for display only |
| 4 | About 200 turns; wins at turns 150–200 | tech-pacing 5–7 (35 techs at T200); economy 3.1; districts 3.1 | complete | Reports use different time-scale factors (policies-civs section 4). See Still missing |
| 5 | Civ VI districts | districts 3.2–3.11 | complete | Placement radius conflicts with economy's territory radius. **Filled: G6** |
| 6 | Full diplomacy | diplomacy 3.1–3.13 | complete | |
| 7 | Barbarians, villages, city-states, naval, natural wonders | world-systems 3.4–3.5; ai.md 3.9; trade-citystates-wonders 3.3–3.4; late-units-naval 3.3, 3.8–3.12; mapgen 3.7 | complete | Barbarian spawn numbers differ between world-systems and ai.md (section 2) |
| 8 | Unique civs; amenities and housing; trade routes; great people | policies-civs 3.6; districts 3.6–3.7; trade-citystates-wonders 3.1; civ6-extras 4 | complete | |
| 9 | Eurekas, loyalty, religion, golden and dark ages | civ6-extras 1–3; religion 3.1–3.12 | complete | |
| 10 | Six eras, about 40 techs ending at Rocketry | tech-pacing 5 (35 techs; the last column is Industrial content); civ6-extras 3 (about 60 trigger names); late-units-naval 3.14 | partial | No report gives a 40-tech tree with a Modern column and Rocketry. Unlock tech names differ across 6 reports. See Still missing 1 |
| 11 | External free art pack | engine-art 3.3–3.6, 3.10 | complete | |
| 12 | Web technology if feasible | engine-art 3.1–3.2 | complete | |
| 13 | Six civs, up to four per game | policies-civs 3.6 | complete | City-name lists are missing (Still missing 2) |
| 14 | Built by a cloud agent in PR-sized packages | agent-workflow 3.1–3.10 | complete | |

### 1.2 Planner defaults

| Default | Report and section | Status | Note |
|---|---|---|---|
| Desktop browser, mouse and keyboard | tech-arch 3.10 | complete | |
| Single player | implicit everywhere | complete | |
| Save, load, autosave | tech-arch 3.8 | complete | 10 rolling autosaves, quicksave, file export, migrations |
| Setup screen | decisions; mapgen 3.2, 3.13; tech-arch 3.11 (one row) | partial | **Filled: G5** |
| Four difficulty levels | ai.md 3.8 (4 levels); world-systems 3.3 (5 levels) | conflict | **Resolved in G5** |
| Civ V policy trees, no civics tree | policies-civs 3.1–3.4 | complete | |
| Cut systems | decisions | n/a | No report re-adds a cut system. The Spaceport district is optional in districts 3.2 |

### 1.3 Systems a Civ VI-like needs

| System | Report and section | Status | Note |
|---|---|---|---|
| Setup screen | as 1.2 | partial | **G5** |
| Save and load | tech-arch 3.8 | complete | |
| Tutorial | agent-workflow M5 (WP-090 "onboarding hints", name only) | missing | **G9** |
| Civilopedia | tech-arch 3.11 ("generated from ruleset JSON"); agent-workflow WP-079 | partial | **G9** |
| Notifications | tech-arch 3.11 (grouped, turn-stamped, 20-turn log); world-systems 3.1, 3.4, 3.7 (announcements) | partial | No list of notification kinds, priorities or filters. **G8** |
| End-of-game screens | tech-arch 3.8, 3.11 (graph, replay map, "Keep playing"); player-feedback 3.1 (Hall of Fame) | partial | **G4** |
| Settings | tech-arch 3.11 (keymap, animation speed, auto-cycle, UI scale, colour-blind palette); engine-art 3.9 (volumes) | partial | **G10** |
| Accessibility | tech-arch 3.11; engine-art 3.4 (Okabe–Ito civ colours) | partial | **G10** |
| Audio | engine-art 3.9 | complete | |
| AI turn speed | tech-arch 3.7 (≤ 1 s, visible events only, 2×, flush); ai.md 3.7 (50 ms per civ) | complete | |
| Localisation of strings | engine-art (one mention) | missing | **G10** |
| Difficulty | ai.md 3.8; world-systems 3.3 | conflict | **G5** |
| Barbarians | world-systems 3.4; ai.md 3.9; districts 3.7 (unrest rebels) | complete | Two spawn tables (section 2) |
| Tribal villages | world-systems 3.5; civ6-extras 3 (eureka reward) | complete | Reward lists differ slightly (section 2) |
| Borders and tile purchase | economy 3.6 | partial | Radius 2 conflicts with districts placed within 3 tiles; with no culture per citizen (policies-civs 3.2), a city without a Monument never grows. **G6** |
| Pillaging | combat 3.4; districts 3.5 | complete | Improvement repair is unspecified (added in G7) |
| Improvements and builders | economy 3.2, 3.8; districts 3.8 (chops); late-units-naval 3.5 (builder cost); trade-citystates-wonders 3.2 (builder road) | partial | No improvement table with techs, no luxury or bonus resource list. **G7** |
| Roads | trade-citystates-wonders 3.2 | complete | |
| Healing | combat 3.4 | complete | |
| Upkeep | economy 3.5, 3.7; combat 3.6, 3.8; late-units-naval 3.2–3.3; districts 3.2, 3.4 | conflict | Flat unit model against per-unit gold (section 2); the gold balance needs re-simulation (Still missing 3) |
| Starvation | economy 1.3, 3.3 | complete | Store below 0 loses 1 pop, store reset to 0 (Civ V) |
| Unhappiness | districts 3.7 (amenity levels, unrest rebels, war weariness) | complete | |
| City capture | combat 3.7 | complete | |
| Razing | combat 3.7 ("follow other reports"); diplomacy 3.4 (grievance only) | missing | **G2** |
| Liberation | diplomacy 3.3–3.4; civ6-extras 1; trade-citystates-wonders 3.3 | partial | Effects are listed; who may liberate, and when, is not. **G2** |
| City-state quests | trade-citystates-wonders 3.3 | complete | Five quest types, issued on meeting and each new era, +1 envoy reward |
| Wonder races | world-systems 3.7; districts 3.9 | complete | |
| Great-person activation | civ6-extras 4 | complete | |
| Religion founding | religion 3.2, 3.6 | complete | |
| Space-race projects | world-systems 3.1; districts 3.2 | partial | **G3** |
| Culture-victory project | policies-civs 3.5 | complete | |
| Domination checks | world-systems 3.1 | partial | **G1** |
| Game end and replay | tech-arch 3.8, 3.11 | partial | **G4** |

### 1.4 Other systems checked

| System | Report | Status |
|---|---|---|
| Fog and line of sight | mapgen 3.12; tech-arch 3.5 | complete |
| Movement, ZOC, embarking | tech-arch 3.6; combat 3.3; late-units-naval 3.8 | complete |
| Combat, promotions, upgrades | combat 3.1–3.8; late-units-naval 3.1–3.6 | complete |
| Growth, production queue, rush-buy | economy 3.3–3.4, 3.7; tech-arch 3.11 | complete |
| Strategic resources | late-units-naval 3.7 | complete |
| Luxury and bonus resource types | mapgen 3.6 (rates only) | partial (G7) |
| AI | ai.md 3.1–3.10 and the AI sections of each report | complete |
| Specialists | districts 1.1, 3.4 (slots per building) | partial (city screen rules for manual specialists not given; low priority) |
| Credits and licences | engine-art 3.6 | complete |
| Calendar (turn to year) | none | missing (optional; Still missing 5) |
| City-name lists | none | missing (Still missing 2) |

---

## 2. Conflicts and canonical choices

| Topic | Disagreement | Canonical |
|---|---|---|
| Domination | world-systems 3.1: hold K = ceil(2N/3) original capitals (3 of 4); decision: every rival's original capital | Decision 3: all, plus your own (G1) |
| Score victory, Hegemony, "Declare victory" | world-systems 3.1–3.2, player-feedback 3.3; decision 3 says no score victory | Removed. Score is a display metric only; "Retire" stays as a defeat (G4) |
| Science victory shape | world-systems: 3 sequential stages in the capital (1.0/1.2/1.5 × the last wonder, about 3,000); districts: built in a Factory city; decision: "a space-launch project" | Three parallel components of 800 each in Factory cities, then an automatic launch (G3) |
| Territory radius | economy 3.3/3.6: work radius 2, territory stops at 2; districts 3.3: districts within 3 tiles | Work, place and buy within 3; claim within 4 (G6) |
| Districts and housing | economy 3.3–3.4: no districts, one merged housing cap | districts.md (decisions 5 and 8) |
| Difficulty | world-systems 3.3: 5 levels; ai.md 3.8: 4 levels | ai.md values with Civ names, plus world-systems' war-grace and barbarian columns (G5) |
| War weariness | world-systems 3.6: production penalty; districts 3.7: amenity loss | districts 3.7; diplomacy.md already points there |
| Captured-city friction | world-systems 3.9: Civ V resistance (no yields for pop turns); civ6-extras 1: loyalty 60 and occupation −5 | civ6-extras (Civ VI) |
| Unit upkeep | economy 3.7: 3 + cities free, then 1 gold each; combat 3.6/3.8 and late-units-naval: Civ VI per-unit gold | Per-unit tables (combat 3.8, late-units-naval 3.2–3.3); economy's deficit rule stays; re-simulate (Still missing 3) |
| Barbarian spawning | world-systems 3.4 (cap land/100, roamer every clamp(T/12, 5, 12)) against ai.md 3.9 (cap land/120, roamer every clamp(T/25, 4, 8)) | world-systems 3.4 for camps and spawns; ai.md for behaviour |
| City-states | world-systems 3.8 leaves them out | trade-citystates-wonders 3.3 (decision 7) |
| Diplomacy | world-systems 3.6 "minimal diplomacy" | diplomacy.md (decision 6) |
| Wonder list | world-systems 3.7 (8) against districts 3.9 (18) | districts 3.9 (it says so itself) |
| Razing city-states | diplomacy 3.4 has a "city-state razed" grievance; Civ V and Civ VI forbid razing city-states | City-states cannot be razed (G2); drop that grievance row |
| Village research reward | world-systems 3.5: 40% of the current tech; civ6-extras 3: one random eureka | The eureka (Civ VI) replaces "Research" in the world-systems table |
| Original capital after recapture | Civ VI keeps the new Palace | The Palace returns automatically (G2, a simplification) |

---

## 3. Filled gaps

Each section gives rules, numbers, sources and acceptance tests. "(V)" means verified this session from the source named, "(U)" means not re-verified, and "design" means our own choice.

### G1. Domination victory, elimination and capitals

| Rule | Value | Basis |
|---|---|---|
| Win condition | Control the original capital of **every other major civ that started the game, alive or eliminated, plus your own** | Civ VI Capital page: "control both your original capital and all other players' original capitals"; Victory page: "whether or not they are still in play" (V). Civ V BNW the same (V) |
| Original capital | The first city a major civ founds; stored in `Civ.originalCapitalTile` (tech-arch 3.3) when it founds that city | Civ V, VI (V) |
| A civ that never founded a city | Eliminated when its last Settler dies; it has no original capital and drops out of the requirement | Civ VI defeat rule: "no cities (or no Settlers, if you haven't founded your Capital yet)" (V) |
| Protection | Original capitals cannot be razed (G2), cannot revolt (civ6-extras 1: loyalty floor 1) and cannot be traded in deals (diplomacy 3.8: "never the capital"). Every original capital therefore always exists and has one holder | combat 3.7; civ6-extras; diplomacy |
| City-states | Never count | Civ V, VI (V) |
| Check timing | After every ownership change (capture, liberation, loyalty flip), and once more at the end of the round. The game ends at once. During the AI phase, finish animating that civ's visible events first | Civ VI ends on the capture (design detail) |
| Elimination | A major civ with no cities is eliminated at once. Its units are removed, its deals and pacts end, its envoys and great-person points are discarded, and diplomacy applies the last-city grievance (diplomacy 3.4). It never returns (G2: no revival of majors) | Civ VI (V) |
| Last civ standing | If every other major is eliminated, the survivor wins even with Domination switched off in setup; the end screen says "Conquest" | Civ VI "Victory" when all others are defeated (V) |
| Two-civ games | One capture can win early. This is accepted, as in Civ VI. The AI cannot declare war on the human before the grace turn (G5), and ai.md must keep 2 defenders in its capital once a hostile civ is met | design |
| Progress display | Victory screen: "Original capitals held n / N" per civ, each rival capital icon showing its current holder | Civ V Victory Overview (V) |
| Warning | Global alert when any civ holds all original capitals but one; AI war motivation +25 against that civ, like policies-civs 3.5's culture rule | player-feedback: "DON'T end by surprise" |

**Tests:** fixture with 3 civs, where A holds B's capital and C holds its own; A captures C's capital and wins on that command. A civ whose capital was taken by C, with A then taking C's capital, counts only for its holder. A civ eliminated before founding is excluded. With Domination off and all rivals eliminated, the result is "Conquest". The AI never offers an original capital in a deal.

### G2. Captured cities: keep, raze or liberate

Capture itself is combat 3.7. On capture of a major civ's city the captor chooses one option. The choice is an end-turn blocker (Civ VI: "it appears in the Notifications tab and is required to end the turn", V); the dialog opens at once, with Keep focused.

| Option | Rule | Basis |
|---|---|---|
| **Keep** | The city joins the captor as Occupied: loyalty starts at 60 and loses 5 per turn unless garrisoned (civ6-extras 1). Population −25%, walls destroyed, units inside die, civilians are captured (combat 3.7). There is no Civ V resistance period. Wonders keep their ongoing effects (world-systems 3.7). A unique district reverts to its generic type. Great works pass to the captor. Trade routes to and from it end | Civ VI City combat page (V) |
| **Raze** | Instant: the city, its districts, buildings and wonders are removed, improvements in its territory are removed, and its tiles become neutral. Roads stay, since roads are neutral (trade-citystates-wonders 3.2). Grievance 3× capture (diplomacy 3.4) | Civ VI: "immediately remove the city … unlike in Civilization V" (V). Forum: a turn "can be several decades", so instant is fine (CFC 576168) |
| Cannot be razed | (1) any major civ's original capital; (2) city-states; (3) Holy Cities; (4) a city holding a world wonder; (5) a city that was yours or an ally's when the war began | (1) Civ V, VI (V); (2) Civ V, Civ VI "former City-States" (V); (3) Civ V (V), which keeps the 2–3 religions alive; (4) design: world wonders are unique, so no destroyed-wonder state is needed; (5) Civ VI (V) |
| **Liberate** | Offered only at the moment of capture (Civ V, V). Returns the city to its founder if the founder is alive, is not the civ it was just taken from, and is not at war with the liberator. A conquered city-state is revived; the liberator gets 3 envoys (6 from the Renaissance) and becomes suzerain (trade-citystates-wonders 3.3; Civ VI, V). The city keeps its post-capture population and gets loyalty 100 (civ6-extras 1); attitude +20 and the capture grievance is cancelled (diplomacy 3.3–3.4). The liberator's units in the city move to the nearest own or neutral tile | Civ VI, Civ V (V) |
| Eliminated majors | Not revived. Civ V revives them; dropped so elimination is final and AI state stays simple | Civ VI (V); design |
| Lost capital | The Palace moves to the largest remaining city. Recapturing the original capital moves it back automatically | Civ V and Civ VI move it (V); the return is a simplification (Civ VI keeps both) |
| Barbarians | Sack instead of capturing (world-systems 3.4) | |
| AI choice | In order: (1) Liberate if allowed and the founder is a city-state where the AI has an envoy, or a civ it rates Friendly or better. (2) Raze if allowed and either (a) population ≤ 2 after the loss and within 3 tiles of an own city, or (b) projected loyalty change with a garrison is ≤ −5 per turn (civ6-extras formula). (3) Otherwise Keep | design |
| Interface | Combat preview shows "Capture: Keep / Raze / Liberate available", as Civ V's tooltip names the liberation bonus (V). The dialog shows per option the grievance change, loyalty per turn, gold upkeep change and amenity effect | tech-arch 3.11 consequence-preview style |

**Tests:** a captured original capital offers no Raze; a captured Holy City offers no Raze; liberating to a civ at war with the liberator is refused with a reason; a liberated city-state gives 3 envoys and suzerainty; razing returns the tiles to neutral and keeps roads; end turn is blocked until the choice is made; the Palace moves on loss and returns on recapture.

### G3. Science victory: the space-launch project

| Rule | Value | Basis |
|---|---|---|
| Unlock | Every technology researched ("research the tree", decision 3). The last tech is Rocketry (decision 10; its eureka is in civ6-extras 3) | decision; Civ V Apollo needs Rocketry (V) |
| The project | **Space Launch**, three components: Booster, Engine, Capsule (Civ V part names). Each costs **800 production**: 1.0 × the Modern wonder in districts 3.9 (810), and equal to the culture victory's 800 (policies-civs 3.5) | Civ V Apollo 750 and G&K parts 750 each (Unciv Buildings.json, V; BNW parts 1,500, Civ5 Spaceship page, V); Civ VI projects 900 to 2,100 (V) |
| Where | Any city with an Industrial Zone and a Factory (districts 3.2). One component per city at a time; components may be built **in parallel** in different cities | Civ V parts in several cities (V). Civ VI's "each project needs its own city in sequence" is the main complaint (Abaxial, CFC 647171) |
| Launch | When the third component completes, the launch happens at the end of that round and the civ wins. **No travel phase** | Civ VI GS's 50-light-year trip: "now I have to wait around 40 turns for no reason" (iammaxhailme, CFC 647171) |
| Hurrying | No gold, faith or Great Engineer completion. Production modifiers apply, including Goddard +20% (civ6-extras 4) | Civ V and VI do not allow buying projects (Civ V only with a Freedom tenet, V) |
| Counterplay | A finished component is stored in the city that built it. If that city is captured, the component is destroyed. Progress on a component in production is lost on capture like any production | Civ V parts die if attacked in transit (V). Replaces world-systems' "losing the capital destroys progress" |
| First component | Reveals the whole map to its owner | Civ VI Launch Earth Satellite (V); mapgen 3.12 option |
| Announcements | Global alert when a civ completes the tree, and at each component's start and finish, with turns left. Victory screen: "Techs n / 40; components n / 3" | Civ V Apollo global alert (V); player-feedback "no surprise endings" |
| Era score | +2 per component (civ6-extras 2, first 4 stages) | |
| AI | War motivation +25 against a civ that completed the tree, matching policies-civs 3.5. A science AI builds components in its three best Factory cities | design |

**Arithmetic.** tech-pacing 7: the reference player completes the tree at 0.9T = turn 180. A science-focused civ at 1.3× science finishes at 0.82T = turn 164. Three components at about 100 production each take 8 turns, so it wins near turn 172; building all three in one city takes 24 turns. Both land in the decision's 150–200 window. The total, 2,400, replaces world-systems' chain of 13B, 16B and 20B (about 3,000).

**Tests:** components cannot start before the last tech; two components can be in production in two cities at once, but not in one; capturing a city with a finished component sets it back to 0 of 3; victory fires in the round the third finishes; buying a component is refused with a reason.

### G4. Game end, defeat, end screens and replay

| Rule | Value | Basis |
|---|---|---|
| Victories | Domination (G1), Science (G3), Culture (policies-civs 3.5); each can be switched off in setup, at least one stays on. Last civ standing always wins (G1) | decision 3; Civ VI (V) |
| Same-round ties | In civ-id order, with the human first, matching world-systems 3.7's wonder tie rule | design |
| Defeat | (1) no cities (or no Settler before the first city); (2) another civ wins; (3) Retire, from the menu after a confirmation | Civ VI Victory page, Defeat section: "Retiring from any game also counts as a defeat" (V) |
| Keep playing | Offered after the human's victory, and after an AI victory if the human is alive. No further victory can be awarded; `victory` stays recorded and the end screen stays reachable from the menu | world-systems 3.1; player-feedback 2.1 |
| Human eliminated | No continue. Options: watch the end screen, load one of the 10 autosaves (tech-arch 3.8), main menu | design |
| Victory moment | Full-screen banner: victory type, leader medallion (engine-art 3.4), turn, one quote line; the victory music (engine-art 3.9); then the end screen | Civ VI victory movies; player-feedback: a two-line victory screen was resented (Civ VII) |

**End screen tabs:**

| Tab | Content | Basis |
|---|---|---|
| Summary | Result, victory type, turn, difficulty, map size and type, seed, play time, rank title, score breakdown | player-feedback 3.1 "real ending" |
| Graphs | Per-civ lines by turn: score, science, culture, gold and production per turn, military strength, cities, population, techs, policies, era score | Civ V and VI end graphs (CFC 653088) |
| Replay map | Strategic-view map (engine-art 3.4 renderer) showing ownership turn by turn; play and pause, 1/2/4 turns per second, scrubber, event markers (cities founded, captured or razed, wonders, wars and peace, religions, great people, era changes) | Missing in Civ VI and the most requested end feature: "Absence of fast Replay … is a HUGE disappointment" (zanevsky), "on the Strategic Map as well" (Grivin), CFC 603020; a mod adds it (Civ6EGRM) |
| Timeline | The game's historic moments (civ6-extras 2 era-score events) as a list with jump-to-turn in the replay | Civ VI timeline (CFC 603020) |
| Hall of Fame | Local, IndexedDB store separate from saves: top 50 games by score, filter by victory type and difficulty; retired games marked | player-feedback 3.1 |

**Data.** Extend tech-arch 3.3 `history` to one record per turn: `{turn, ownerDelta: [tileIndex, owner][], stats: number[civs][10]}`, with stats = score, science, culture, gold, production, military strength, cities, population, techs, policies. Add `moments: {turn, civ, kind, key, tile}[]`, kept for the whole game (the event log keeps 20 turns). Ownership deltas instead of a full owner array per turn: about 2,280 tiles × 300 turns as full arrays would be about 0.9 MB of base64; deltas are a few thousand entries. Stats: 10 × 4 × 300 = 12,000 integers.

**Score (display only).** world-systems 3.2 with P = round(120 / 40) = 3, plus 2 per policy and 15 per space component. It feeds the rank title, the Hall of Fame and the graphs. It never ends the game. Rank titles by score band (Civ VI Ranking, V); set the bands after simulation.

**Tests:** an AI victory shows the defeat screen with "Keep playing"; a human with no cities gets no continue; the replay on a fixture game shows the expected owner at turn n; retiring writes a "retired" Hall of Fame entry; a save after "Keep playing" reloads with the victory still recorded.

### G5. Setup screen, main menu and difficulty

**Main menu:** Continue (newest save), New game, Load, Hall of Fame, Civilopedia, Options, Credits (engine-art 3.6).

**New game:**

| Field | Values | Default | Rule and source |
|---|---|---|---|
| Civilization | 6 civs or Random | last used, else Random | Card: leader, ability, unique unit or building, agenda (policies-civs 3.6; diplomacy 3.11) |
| Opponents | 1–3 | Small 1, Medium 2, Large 3 | Allowed per size: Small 1–2, Medium and Large 1–3 (mapgen 3.2) |
| Opponent civs | Random distinct, or chosen per slot | Random | No duplicates |
| Map size | Small, Medium, Large | Medium | mapgen 3.2 |
| Map type | Continents, Pangaea, Random | Continents | mapgen 3.3 |
| Difficulty | Chieftain, Prince, King, Emperor | Prince | table below |
| Seed | text or number | random, always shown and copyable; "Regenerate" | mapgen 3.13 |
| *Advanced (collapsed)* | | | |
| Start quality | Balanced, Standard, Legendary | Balanced | mapgen 3.13 |
| City-states | 0 to max | 3 / 5 / 6 for 2 / 3 / 4 civs | trade-citystates-wonders 3.3; max = pool of 8, limited by map size |
| Barbarians | Off, Normal, Raging | Normal | world-systems 3.4 |
| Tribal villages | On, Off | On | world-systems 3.5 |
| Victories | Domination, Science, Culture | all on | at least one on (G4) |
| Religions | Standard limit, One per civ | Standard | religion 3.2 |
| Tutorial lessons; advisor warnings | On / Off; All / Important / Off | On and All on the first launch, then last used | G9 |

Buttons: Start; Quick start (last settings, new seed); Learn to play (Small, 1 opponent, Chieftain, Continents, lessons on). Settings persist in localStorage, inside try/catch (tech-arch 3.8).

**Difficulty (four levels; resolves ai.md 3.8 against world-systems 3.3):**

| Level | AI production, growth, science (ai.md) | AI start (ai.md) | AI behaviour (ai.md) | AI may declare war on the human from (world-systems 3.3) | Barbarians may enter human borders from | Human combat bonus vs barbarians (world-systems 3.3) |
|---|---|---|---|---|---|---|
| Chieftain | AI costs × 1.25 | – | top-3 random choice; war motivation −10 | 0.25T (turn 50) | 0.10T (turn 20; ai.md) | +33% |
| Prince | none | – | full | 0.12T (turn 24) | any time | +25% |
| King | +15% | +1 Warrior | full | 0.08T (turn 16) | any time | +10% |
| Emperor | +30% | +1 Warrior, +1 Builder, one free promotion | full | 0.05T (turn 10) | any time | 0 |

Names follow ai.md's own derivation: King ≈ Civ V King (85% costs, about +18%) and Emperor ≈ Civ V Emperor (80%, about +25%). AI bonuses never apply to wonders (world-systems 3.3). The setup screen shows the multipliers (ai.md).

**Tests:** opponents above the size limit are disabled with a reason; turning off every victory is refused; the same seed and settings give the same map hash; Quick start changes only the seed.

### G6. Territory, border growth and tile purchase

| Rule | Value | Basis |
|---|---|---|
| Work radius | 3 (36 tiles plus the centre) | Civ V and VI (economy 1.3, V); districts 3.3 places districts within 3 tiles, which a radius-2 territory cannot hold |
| Initial territory | Centre plus ring 1 | Civ VI "claims 6 tiles when first founded" (V) |
| Claim limit | Radius 4, by culture or gold. Ring-4 tiles give their resource when improved but cannot be worked | Civ VI claims to 5 and works 3 (V); mapgen 3.6 places strategic resources up to 4 tiles from starts |
| Minimum city distance | 4 (three tiles between centres) | Civ VI rule (U); matches mapgen 3.2's spacing check of 4 |
| Border points | Each city adds its own culture plus 1 per turn to its border store. Empire culture for policies counts the same city culture again, as in Civ V | policies-civs 3.2 gives no culture per citizen, so without the +1 a city without a Monument never grows. Civ VI's 0.3 culture per citizen plays this role |
| Next-tile cost | 8 + 4t border points, t = tiles claimed beyond ring 1 (economy 3.6's P × (4 + 2t) at P = 2). Ring-4 tiles cost double | economy 3.6 |
| Which tile | All ring-2 tiles before ring 3, and so on; within a ring, resources first, then the best-yield tile. Shown on the map with turns left | Civ VI Borders page (V) |
| Buy a tile | Gold = (20 × (d − 1) + 5 × t) × (1 + 0.1 × eraIndex), rounded to 5; d = distance 2–4; the tile must touch the city's territory and be unowned | Civ VI 50 at distance 2 and 75 at 3, rising with progress (V); Civ V +5 per tile claimed (V) |
| Wonder completed | The city claims 2 more tiles free | Civ VI (V) |
| Ownership | One city per tile; own cities may swap tiles (tech-arch SwapTile); foreign tiles cannot be bought; a razed city's tiles become neutral | Civ VI (V) |
| AI | Add to ai.md's build utility: buy a tile when a planned district (districts 3.10) sits on an unowned tile and gold ≥ cost + 10 turns of upkeep | design |

**Arithmetic.** Ring 2 is 12 tiles, t = 0…11: 12 × 8 + 4 × 66 = 360 points. Ring 3 is 18 tiles, t = 12…29: 18 × 8 + 4 × 369 = 1,620 points. A city with a Monument makes 1 + 2 = 3 points per turn, so culture alone fills ring 2 around turn 100 to 120. With a Theater Square (about 8 per turn), part of ring 3 is filled by turn 200. Purchases fill the planned district and luxury tiles: a ring-2 tile at t = 6 in the Classical era costs (20 + 30) × 1.1 = 55 gold, about 5 turns of mid-game income (economy 3.7: about 10 per turn). This is the Civ VI pattern, where culture claims the broad area and gold buys the key tiles.

**Tests:** a district cannot be placed on an unowned tile; ring 3 cannot be claimed while a ring-2 tile is free; the purchase price matches the formula at d = 2, 3, 4; a ring-4 luxury counts as owned when improved but cannot be worked.

### G7. Improvements and resources

Unlock techs use Civ VI names. The canonical tree (Still missing 1) must contain them or map them.

| Improvement | Tech | Valid on | Yield | Later | Housing |
|---|---|---|---|---|---|
| Farm | start | flat grassland, plains, floodplains; Wheat, Rice | +1 food | +1 food at the medieval farm tech (economy 3.2) | +0.5 |
| Mine | Mining | hills; Copper, Salt, Silver, Diamonds, Iron, Niter, Coal | +1 production | +1 at Apprenticeship, +1 at Industrialization | – |
| Quarry | Mining | Stone, Marble | +1 production | +1 at Gunpowder (GS) | – |
| Pasture | Animal Husbandry | Cattle, Sheep, Horses | +1 production | +1 food at Stirrups | +0.5 |
| Camp | Animal Husbandry | Deer, Furs, Ivory | +2 gold | – | +0.5 |
| Plantation | Irrigation | Bananas, Wine, Silk, Spices, Incense, Cotton, Dyes | +2 gold | +1 food at Scientific Theory | +0.5 |
| Fishing Boats | Sailing | Fish, Crabs, Pearls, Whales | +1 food | +2 gold at Cartography | +0.5 |
| Lumber Mill | Machinery | Woods | +2 production (GS) | +1 at Steel | – |
| Oil Well; Offshore Platform | Steel; the oil-rig tech | Oil on land; Oil on coast | +2 production | – | – |
| Fort | Military Engineering | any owned land tile | the occupying unit gets +4 defence and full fortification at once | – | – |

Source: Civ VI List of improvements, GS values (V). A builder builds the Fort for 1 charge, because there is no Military Engineer. Farms get no adjacency bonus (economy 3.2 keeps the simple upgrade). Housing values come from districts 3.6.

Builder rules: 3 charges, instant (economy 3.8); only on own tiles; one improvement per tile; repairing a pillaged improvement takes the builder's turn and no charge (Civ VI, U). Chopping and harvesting follow districts 3.8; roads follow trade-citystates-wonders 3.2.

**Resources** (Civ VI yields, V):

| Class | Resource: improvement, base yield |
|---|---|
| Bonus (10) | Wheat, Rice: Farm, +1 food. Cattle, Sheep: Pasture, +1 food. Deer: Camp, +1 production. Bananas: Plantation, +1 food (rainforest). Stone: Quarry, +1 production. Copper: Mine, +2 gold. Fish: Boats, +1 food. Crabs: Boats, +2 gold |
| Luxury, land (12) | Wine (+1 food +1 gold), Silk (+1 culture), Spices (+2 food), Incense (+1 faith), Cotton (+3 gold), Dyes (+1 faith): Plantation. Furs (+1 food +1 gold), Ivory (+1 production +1 gold): Camp. Salt (+1 food +1 gold), Silver (+3 gold), Diamonds (+3 gold): Mine. Marble (+1 culture): Quarry |
| Luxury, sea (2) | Pearls (+1 faith), Whales (+1 production +1 gold): Boats |
| Luxury, city-state only | Zanzibar's two (trade-citystates-wonders 3.3) |
| Strategic (5) | Horses: Pasture, +1 food +1 production. Iron: Mine, +1 science. Niter: Mine, +1 food +1 production. Coal: Mine, +2 production. Oil: Oil Well or Platform, +3 production. Reveal techs and slots: late-units-naval 3.7 |

Every distinct luxury gives 1 amenity to up to 4 cities (districts 3.7).

**Count check against mapgen 3.6:** up to 4 regional types (one per major), 2 random types, 1 near each city-state (these may reuse types already placed) and 1–2 water types. That is at most 8 of the 14 types per map, so maps differ.

**Tests:** a Plantation on Wine gives +1 food, +3 gold and +0.5 housing; Iron is not visible before Bronze Working; repairing a pillaged Farm restores its yield next turn and keeps the builder's charges.

### G8. Notifications, advisor warnings and turn summary

**Priority classes:**

| Class | Display | Kinds |
|---|---|---|
| Blocker | End-turn button text plus a panel entry; click jumps to it (tech-arch 3.7) | choose research; empty production queue; units need orders; pantheon or belief choice; captured-city decision (G2) |
| Alert | Banner that stays until clicked, sound (engine-art 3.9 bell or bong), panel entry | war declared on you or an ally; your city attacked (first hit per city per war); city lost; enemy military unit enters your territory or comes within 2 tiles of a city; barbarian within 3 tiles of your borders (world-systems 3.4); a rival within 3 turns of a wonder you are building, and a wonder lost with the refund shown (world-systems 3.7); victory warnings (G1, G3, policies-civs 3.5); denounced; pact or alliance called into war; city revolts within 3 turns (civ6-extras 1); rival religion founded; new era or age; great person ready to claim; quest completed or failed; deal ends next turn |
| Info | Toast for 4 s plus a panel entry | city grew; production finished; tech or eureka; policy affordable; border tile claimed; trade route finished; promotion available; village reward; pantheon founded; repair finished |
| Log | Turn log only | events between other civs: AI wars and peace, envoys, AI wonders and techs that are visible |

**Grouping:** one entry per kind per turn with a count and an expandable list: "3 cities grew", "3 city-states joined the war" (tech-arch 3.11). When a deal ends, its items share one entry. Players ask for exactly this: "group the population growth notifications", "one combined notification instead of a separate notification for every deal item" (azum4roll, axatin, CFC 688671), and "5 separate notifications that 5 different CS have joined a war".

**Controls:** jump-to, dismiss, right-click dismiss (tech-arch 3.11), "dismiss all of this kind". Per-kind setting in Options: popup / toast / log / off, as players ask (Kwami: choose which appear; evonannoredars: "do not remind me again"; CFC 698158). War, city-attack and city-lost alerts cannot go below toast, because a missed invasion warning is the top advisor complaint (MutilationWave: "not being notified of being invaded until my units are taking fire").

**Turn summary:** at the start of the human's turn, a collapsible "Since your last turn" list of the visible AI-phase events, each with jump-to. It answers the request for a re-readable log of opponent moves (CFC 691300). On load, show the last 5 events and the current goals (player-feedback 3.3).

**Advisor warnings** (setting separate from lessons, G9): city starves next turn; growth stopped by housing; amenities −1 or worse; gold negative next turn (economy 3.7 deficit rule); builder idle with charges while the city works an unimproved resource; unit in danger (ai.md danger map exceeds its HP); strategic shortage (late-units-naval 3.7); trade route ended; loyalty Wavering. Never show "behind in technology" before 0.3T: players call it a nag while the AI has its head start (evonannoredars, CFC 698158). Each warning has "Don't remind me again".

**Data:** `{id, turn, kind, priority, civ, tile?, city?, unit?, params, groupKey}`. Text is rendered from keys and params (G10), and the panel keeps 20 turns (tech-arch 3.8).

**Tests:** three growths in one turn give one entry with count 3; an alert set to "off" falls back to toast for war; the turn summary lists only events the human could see.

### G9. Onboarding: lessons and Civilopedia

**Settings:** "Tutorial lessons: on / off" and "Advisor warnings: all / important / off" (G8). Civ VI ties both to one level (full tutorial, advisor recommendations, or off); a player asks for advisors to be "a separate setting" from tutorials (stealth_nsk, CFC 698158). Civ VII added an "only warnings" mode.

**Lessons:** about 30 one-time contextual cards. Precedents: Unciv's Tutorials.json holds about 50 event-triggered entries that also appear in its Civilopedia (V); Civ VI "explains mechanics as they come up" (Steam thread). Each card has a title, 1–3 steps of at most 60 words, a highlight on the relevant control, and "Open in Civilopedia". At most one card per turn; others queue as a badge. Never during AI playback, never stacked on a blocker. Seen flags are stored in settings, not in the save, and Options has "Reset lessons". There is no scripted tutorial scenario: a Steam poster called Civ VI's "a waste of time" after its opening part, and a script would break with every rules change. The Learn to play preset (G5) plus lessons replaces it.

| Trigger | Lesson |
|---|---|
| Game start | Found the capital; the end-turn button |
| First city | Production and research choices |
| First move order | Movement points, terrain costs, path preview |
| First village or natural wonder seen | Exploration rewards |
| First barbarian seen | Camps, defence, reward |
| First combat preview | Odds, modifiers, retaliation |
| First damaged unit | Healing rates |
| First civ met | Attitude, deals, war and peace |
| First city-state met | Envoys, quests, suzerain |
| Builder built | Charges, improvements, chopping |
| First district unlocked | Placement, adjacency, population limit |
| Housing cap reached | Housing and growth |
| Amenities below 0 | Luxuries, Entertainment Complex |
| First luxury or strategic resource improved | Amenities; strategic slots |
| First eureka | Eurekas |
| First policy affordable | Policy trees, culture victory counter |
| Pantheon affordable | Faith, pantheons |
| First great-person points | Great people and claiming |
| Trader unlocked | Trade routes and roads |
| First era score | Ages, golden and dark |
| Loyalty below 75 in any city | Loyalty |
| Enemy city at 0 HP | Capture needs a melee unit |
| First city captured | Keep, raze, liberate (G2) |
| Embark tech | Embarking and naval danger |
| First wonder available | Wonder races and warnings |
| Turn 10 | The three victories and where to track them |
| First war declared | War weariness, grievances |
| First religion founded anywhere | Religion spread and missionaries |
| First space-project or policy-15 alert | How to stop a rival victory |
| First unit idle 3 turns | Sleep, fortify, auto-explore |

**Civilopedia** (F9, tech-arch 3.10): generated from the ruleset JSON (tech-arch 3.11). Sections: Concepts (one article per system), Terrain and features, Resources, Improvements, Units, Buildings, Districts, Wonders, Natural wonders, Technologies, Policies, Beliefs, Great people, Civilizations and leaders, City-states, Lessons. Each entry shows stats from data, "unlocked by", "unlocks" and "upgrades to" links, and a "show on map" button for owned items. Concept articles are at most 300 words, written from `docs/design/<system>.md` (agent-workflow 3.2). Numbers enter the text only through placeholders such as `{units.warrior.cost}`, so the text cannot drift from the data. Navigation: search, back and forward, and Shift+click or a "?" on any tooltip opens the entry.

**Tests:** every ruleset entry has a Civilopedia page; every placeholder resolves; a lesson never appears during the AI phase; a lesson shown once does not reappear after reload.

### G10. Settings, accessibility and localisation

**Options** (persisted in localStorage, tech-arch 3.8):

| Group | Setting | Default | Source |
|---|---|---|---|
| Gameplay | Quick movement, quick combat; AI moves shown: all visible / combat only / none; animation speed 1–3×; auto-cycle units (off); confirm end turn with idle units; autosave every turn, keep 10; edge scroll (off) | as listed | tech-arch 3.7, 3.9, 3.11 |
| Guidance | Tutorial lessons; advisor warnings; per-kind notification levels | on; all; G8 defaults | G8, G9 |
| Display | UI scale 75–150%; text size Normal / Large / Largest; colour-blind mode Off / Deuteranopia / Protanopia / Tritanopia; high-contrast panels; reduce motion (no camera glides, pulses or shakes); tooltip delay 0–1,000 ms (300) | 100%, Normal, Off, off, off, 300 | tech-arch 3.11; AoE II DE colour-blind modes and AoE IV text scaling (search results); Civ VI's only accessibility option was colour-blind mode (Laurana Kanan, CFC 691300) |
| Audio | Master, music, sfx, UI, ambience volumes; mute when the tab is hidden | engine-art 3.9 | |
| Controls | Rebind every key; keyboard tile cursor | tech-arch 3.10 | |

**Accessibility baseline:**
- Never rely on colour alone. In colour-blind modes, borders carry each civ's emblem pattern along the edge; HP bars show numbers on hover; yield and resource icons differ by shape (engine-art 3.4 glyphs); damage numbers carry a sign.
- Full keyboard play. A tile cursor moves with arrows and the hex keys (Q W E A S D for the six directions), Enter acts, Tab cycles selectable units and cities. Every action already has a button with a hotkey hint (tech-arch 3.10).
- DOM panels use semantic buttons with aria-labels and visible focus outlines. Screen-reader play is not a v1 goal (CFC 691300 asks for it; the community mod for Civ VI shows the scale of the work).
- Jump lists for capitals, cities and units (tech-arch 3.11 reports) and the re-readable turn summary (G8) answer the CFC 691300 requests for quick jumps and an opponent-move log.

**Localisation:**

| Rule | Value | Basis |
|---|---|---|
| String store | All player-facing text in `data/i18n/en.json`, keys in UPPER_SNAKE with prefixes (`UNIT_WARRIOR_NAME`, `UNIT_WARRIOR_DESC`, `NOTIF_CITY_GREW`). Ruleset JSON stores ids only; name and description keys are derived from the id | Civ VI LOC_ keys; Unciv's template strings |
| Messages | Placeholders `{city}`; plurals in a minimal ICU subset `{n, plural, one {# turn} other {# turns}}` resolved with `Intl.PluralRules`. About 80 lines of code, no new dependency (agent-workflow: a dependency needs an ADR) | ICU MessageFormat |
| Numbers | `Intl.NumberFormat` at display time only. Rules never call `Intl` (determinism, tech-arch 3.4) | tech-arch |
| Events and breakdowns | `GameEvent`, notification and `Breakdown` labels carry keys and params, never rendered text, so saves do not depend on the language | tech-arch 3.3 |
| CI | Every used key exists; no unused keys; a lint rule bans string literals in `client/ui` JSX outside `t()` | agent-workflow 3.7 |
| Pseudo-locale | `?locale=pseudo` lengthens strings by 35% and brackets them; one screenshot test per screen catches truncation and hard-coded text | common practice |
| Scope | v1 ships English only. Inter and Cinzel cover Latin; other scripts need fallback fonts (out of scope). Layouts tolerate +35% text length | engine-art 3.8 |

**Tests:** the pseudo-locale screenshot of the city screen shows no clipped text; a save made in English loads with the pseudo-locale and renders every log entry; colour-blind mode changes border rendering in a screenshot.

---

## 4. Still missing

1. **A canonical 40-tech tree.** tech-pacing 5 gives 35 techs in 7 columns, and its last column holds Industrial content (Steam Power, Railroad, Replaceable Parts). There is no Modern column and no Rocketry. Steel sits in column 4 (Medieval) there but is Modern in late-units-naval 3.14. Techs that other reports require but the 35-tree lacks: Astrology, Drama and Poetry, Games and Recreation, Celestial Navigation, Engineering (districts 3.2); Apprenticeship, Stirrups, Castles, Military Tactics, Military Engineering (combat 3.8); Cartography, Metal Casting, Square Rigging, Chemistry, Combustion (late-units-naval 3.14); Irrigation and Theology (G7, religion); Rocketry (decision 10, G3). civ6-extras 3 gives eureka triggers for about 60 names. The tree must be redrawn as about 8 columns × 5 rows, keeping tech-pacing's layout rules and cost formula, and every unlock in G7 and in the reports must be mapped onto it. This is a reconciliation task, not new research.
2. **Content lists:** city-name lists for the six civs (about 12 each); leader agenda text (diplomacy 3.11 defers it to policies-civs, which does not write it); Civilopedia concept articles and lesson copy (G9). These are content packages, not missing rules.
3. **Gold balance re-simulation.** economy.md was tuned with no districts and a flat unit upkeep. City upkeep N(N − 1)/2, district and building maintenance (districts 3.2, 3.4), per-unit gold (combat 3.8, late-units-naval) and the new tile prices (G6) have never been simulated together. economy 3.9's simulation must be re-run with all of them before the first tuning package.
4. **Time-scale factors.** economy uses 0.4 × P, districts 2/3 of Civ VI, religion 0.8, great people 0.4 (noted in policies-civs section 4). One table of scale factors per system, and the reason for each, belongs in `docs/design/overview.md`.
5. **Calendar.** Civ shows years; no report maps turns to years. Optional: a 200-row turn-to-year table in data, or show turns only.
6. **Manual specialist assignment** on the city screen: slot counts exist (districts 1.1, 3.4), but the interaction with the automatic governor (economy 3.8) is not specified. Low priority.
7. **AI naval invasions.** mapgen 3.3 assumes the AI cannot invade by sea, so the human always shares a landmass with an AI; late-units-naval 3.12 asks for at least one overseas landing per game. Both can stand (the landmass rule is a safety net), but the AI package should state which acceptance test applies.

---

## 5. Sources

Civilization Wiki, raw wikitext via `https://civilization.fandom.com/api.php?action=parse&page=…&prop=wikitext&format=json` (copies in `_work/completeness/pages/`): City_(Civ6) (Razing); City_combat_(Civ6) (Capturing cities, Occupied cities); Victory_(Civ6) (Domination, Science, Defeat, Ranking); Capital_(Civ6); Palace_(Civ6); Capital_(Civ5); Occupation_(Civ5) (Liberating, Razing, Exceptions); Domination_victory_(Civ5); Science_victory_(Civ5); Spaceship_(Civ5); Apollo_Program_(Civ5); List_of_projects_in_Civ6; Launch_Earth_Satellite_(Civ6); Launch_Moon_Landing_(Civ6); Launch_Mars_Colony_(Civ6); Exoplanet_Expedition_(Civ6); Borders_(Civ6); List_of_resources_in_Civ6; List_of_improvements_in_Civ6; Liberate.

Unciv (raw.githubusercontent.com): `android/assets/jsons/Civ V - Gods & Kings/Buildings.json` (Apollo 750, SS parts 750, BNW 1,500 comment, Utopia 1,500); `android/assets/jsons/Tutorials.json` (about 50 event-triggered lessons); `core/src/com/unciv/logic/civilization/Notification.kt` (notification categories).

Player feedback:
- https://forums.civfanatics.com/threads/tedious-science-victory.647171 (Abaxial, iammaxhailme, steveg700; 3 call it tedious, 4 call it manageable)
- https://forums.civfanatics.com/threads/no-replay-at-the-end.603020 (zanevsky, Grivin)
- https://forums.civfanatics.com/threads/interesting-insights-from-end-of-game-graphs.653088 ; https://github.com/SamuelH91/Civ6EGRM (replay mod)
- https://forums.civfanatics.com/threads/happening-this-thursday-may-15-we-want-to-hear-your-thoughts-on-advisor-warnings.698158/ (Kwami, evonannoredars, MutilationWave, Isca Dumnoniorum, stealth_nsk)
- https://forums.civfanatics.com/threads/notifications-discussion.688671/ (axatin, azum4roll, Tekamthi; Vox Populi players)
- https://forums.civfanatics.com/threads/accessibility-in-civ-vii.691300 (Laurana Kanan, Opera at Sea, ConquestCola)
- https://forums.civfanatics.com/threads/cities-are-instantly-razed.576168 (instant razing; search summary)
- https://steamcommunity.com/app/289070/discussions/0/1480982971175506398 (Civ VI tutorial; search summary)
- AoE II DE and AoE IV accessibility pages (colour-blind modes, text scaling), via search results only: https://www.ageofempires.com/age-ii-de-accessibility/ , https://www.ageofempires.com/age-iv-accessibility/

Internal: every report listed in the task, sections as cited.
