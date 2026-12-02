# Canonical rulings (planner, 2026-11-30)

The research reports and the three cross-checks in `research/` disagree in places. This file settles those disagreements and fixes the cross-cutting technical choices. It is binding for everyone writing the plan.

## Order of precedence

When sources conflict, the earlier one in this list wins:

1. `decisions.md` (the user's own answers).
2. This file.
3. The "Canonical values" tables in `research/_check-economy-pacing.md` and `research/_check-completeness.md`, and the canonical findings of the military/AI/map check (quoted in section C below, because its report file was never written; its tables are in `research/_work/checks/*_out.md`).
4. The "Recommendations" section of the topic's own research report.
5. Other reports.

The first-round reports (`economy`, `tech-pacing`, `ai`, `player-feedback`, `world-systems`, `trade-citystates-wonders`) were written for a smaller game. Wherever they recommend cutting a system the user chose (districts, religion, loyalty, city-states, great people, full diplomacy, trade-route units, eras and ages, naval play), that recommendation is void. Use those reports for numbers, rules and evidence, not for scope.

## A. Scale and pacing

| # | Topic | Ruling |
|---|---|---|
| A1 | Production cost scale | One scale for everything: **0.8 x Civ VI standard-speed cost** (use the Gathering Storm value where GS lowered a cost), rounded to 5. This covers units, buildings, settlers, builders, traders and religious units. The economy check's table is canonical, and so are the unit costs in `combat.md` and `late-units-naval.md` (for example Warrior 30, Swordsman 70, Musketman 190, Infantry 345). The military check proposed 2/3 for units; that is rejected, because the economy check's full 200-turn simulation met the build-time targets at 0.8, and cheaper units add one-unit-per-tile clutter. The one exception is unique units: each costs its Civ VI value x 0.8. |
| A2 | Districts | Base cost `75 x (1 + 0.6 x eraIndex)` (75/120/165/210/255/300; amended from 60 after the consistency check re-ran the pacing simulation with the documents' real rules), with Civ VI's 40% discount for under-built district types. The cost is locked when the district is placed. Aqueduct: `40 x (1 + 0.6 x eraIndex)`. |
| A3 | Wonders | `round5(0.5 x CivVIcost + 60)`. The list of 18 comes from `districts.md` 3.9. |
| A4 | Civilians | Settler 65, +25 per settler already built; needs population 2 and costs 1 population. Builder 40, +3 per builder trained, 3 charges. Trader 30, +10 per trader owned. |
| A5 | Rush-buy | 4 gold per remaining production point. Districts cannot be bought (Civ VI rule); faith buys only what `religion.md` allows. |
| A6 | Unit upkeep | Civ VI per-unit gold as in the rosters, multiplied by the constant `UNIT_UPKEEP_SCALE`, initial value 1.0. The nightly simulation gates solvency (see A13). The fallback, if the military-check concern proves right, is 0.5. |
| A7 | City upkeep | Total upkeep for N cities is `N(N-1)/2` gold per turn. |
| A8 | Tiles | Civ VI additive yields: hills +1P, woods +1P. Lumber mill +2P. The Civ V overrides are rejected. |
| A9 | Territory | Work radius 3; districts are placed within radius 3. Culture can claim tiles out to radius 4, and ring-4 tiles cost double. Centres must be at least 4 tiles apart. Culture cost per tile is `8 + 4t`, where t is tiles claimed by culture so far, **plus one tile claimed free per population gained** (the economy check's rule, which its simulation was calibrated with). Tile purchase costs `round5((20 x (d - 1) + 5t) x (1 + 0.1 x eraIndex))` for d = 2 to 4. |
| A10 | Palace | +2P, +5G, +2 science, +1 culture, +1 faith, +1 housing, +1 amenity. |
| A11 | Technology | 40 techs: Ancient 10, then 6 per era. Science per tech: Ancient 16 (first 5) and 40 (next 5), Classical 90, Medieval 190, Renaissance 355, Industrial 675, Modern 925; 13,690 in all (amended from 75/180/340/600 and 13,000 after the consistency re-run of the pacing simulation). Eurekas cut 30% of a tech's cost. Catch-up: `cost / (1 + 0.3 x metCivsKnowingTech / livingCivs)`. No per-city tech cost. Future Tech is repeatable after the tree is done. |
| A12 | Policies and culture victory | Policy cost `round5((20 + 11k^1.5)(1 + 0.05(n - 1)))` (multiplier amended from 10 to 11 after the consistency re-run), where k = policies adopted and n = cities, as defined in `policies-civs.md`. Culture victory: adopt 20 policies, know the Industrial-era tech that `policies-civs.md` names, then complete the Utopia project (cost 450). |
| A13 | Science victory | One **Space Launch** made of three components (names chosen by the technology writer, for example Booster, Guidance and Capsule). All three require Rocketry, the last tech. Each component is built in a city that has an Industrial Zone with a Factory. Different cities may build components in parallel; one city builds one component at a time. Components cannot be bought with gold or faith. Initial cost `SPACE_COMPONENT_COST = 500` each. Completing the third component wins immediately; there is no travel phase. Tuning target: a science-focused AI's median win falls between T165 and T185 in the nightly simulation. |
| A14 | Domination | Win by holding every other major civilization's original capital while still holding your own. City-states do not count. A civilization with no cities left is eliminated. |
| A15 | Score | Display, ranking and Hall of Fame only. There is no score victory and no turn limit. Retiring counts as a defeat. |
| A16 | Victory warnings | Notify every player when any civilization comes within one clear step of a victory: second-to-last original capital held, the second space component done, or 18 policies plus Utopia started. Victory progress for every known civilization is always visible on a victory screen. This answers the "no surprise endings" feedback. |
| A17 | Pacing targets (nightly simulation gates) | A focused civilization wins between T150 and T200 (median T160 to T185 per victory type). The tree is finished between T150 and T175 by a science-focused civilization. Ancient era about 40 to 45 turns, later eras 22 to 30. An early unit takes 3 to 6 turns in the capital; a current-era unit 6 to 9 turns in the capital. The first district takes 6 to 8 turns in the capital and 9 to 12 in a typical city. A wonder takes 15 to 22 turns in the capital at unlock. |

## B. Systems

| # | Topic | Ruling |
|---|---|---|
| B1 | Housing and amenities | Rules from `districts.md` 3.6 and 3.7. Growth runs at 100% below the housing cap, 25% from the cap to cap + 3, and stops at cap + 4. War weariness takes amenities (`districts.md` 3.7). |
| B2 | Loyalty | `civ6-extras.md` rules, with pressure range 6 and falloff `7 - d`. With start spacing 11 to 12, capitals stay outside each other's range. Captured cities follow Civ VI occupation (loyalty 60, occupation -5). Keep, raze and liberate rules come from `_check-completeness.md` G2. City-states cannot be razed. The Palace returns automatically to a recaptured original capital. |
| B3 | Great people | Point costs and patronage from `civ6-extras.md` for every class. Prophets use `religion.md`'s ladder of 30/45/60, with the first prophet threshold lowered to **20** so that a religion-first civilization founds around T35 to T40. |
| B4 | Religion | `religion.md` as corrected by the economy check (patronage uses civ6-extras prices). There is no theological combat and no religious victory. |
| B5 | Difficulty | Four levels: Chieftain, Prince, King, Emperor. AI yield and cost multipliers from `ai.md` 3.8 (Chieftain is ai.md's Easy, Prince its Normal, King its Hard, Emperor its Very hard). AI war grace periods of 0.25T, 0.12T, 0.08T and 0.05T. Human combat bonus against barbarians of +7/+5/+2/0 combat strength. AI faith follows the same multiplier as the AI's other yields. |
| B6 | Barbarians | First camp on turn 10. Camp cap `clamp(round(land/100), 2, 12)`, which gives about 5/7/9 to 10 on Small/Medium/Large. One new-camp attempt every 8 turns. Camps at least 5 tiles from any city and at least 6 apart. The first raider appears 4 turns after its camp, then one every `10 + rand(0..2)` turns, with at most 2 raiders per camp within 4 tiles. Raiders target within 6 tiles. A cleared camp blocks new camps nearby for 20 turns and pays `25 + 10 x era` gold. The unit is the best melee or anti-cavalry unit known by at least half of the living majors; every third spawn is ranged; never cavalry or siege; naval melee raiders from turn 30. Behaviour follows `ai.md`. |
| B7 | World counts | City-states 3/5/6 for 2/3/4 civilizations. Natural wonders: number of civs + 1. Tribal villages: `round(0.02 x landTiles)`. A village's "research" reward is a random eureka. |
| B8 | Map | Small 44x26 (2 to 3 civs), Medium 54x32 (2 to 4), Large 60x38 (3 to 4). Map types Continents (default) and Pangaea. No world wrap in version 1. Pointy-top hexes in odd-r offset storage; algorithms use axial coordinates. Continents layout: 2 civs 2+0, 3 civs 3+0, 4 civs 2+2. The 4-civ 2+2 layout is enabled only once the AI naval landing operation (B11) passes its headless test; until then 4-civ Continents uses 4+0 behind a feature flag. |
| B9 | Combat | `combat.md`'s formula, damage `30 x e^(diff/25)`, served from a committed integer table, x roll% where the roll is 90 to 110, drawn once per damage application; the combat preview shows the 0.9/1.1 band. Military-check package F3 applies: the wall bonus counts only while walls stand, Urban Defenses give 300 HP and +0 CS, Artillery comes at Ballistics (Industrial era), and siege units defend at +10 CS against city and Encampment ranged strikes. City garrisons should be melee or anti-cavalry. Melee units deal 50% damage to Ancient Walls. There are no corps or armies, no air units and no nuclear weapons. Embarkation, ship healing and embarked defence follow `late-units-naval.md`. The target must be visible to the attacker's civ; line of sight does not block ranged attacks in version 1. |
| B10 | Units | The merged roster in section C below, at A1 costs, with the extra techs and merges listed there. The Ranger is not in version 1, so the scout line ends at Scout. Obsolescence: a unit cannot be built once its successor is buildable (successor tech known and a resource slot free). Strategic resources follow `late-units-naval.md`, with 4 unit slots per source when a civ averages fewer than 2 sources per type. |
| B11 | AI | `ai.md`'s architecture, extended with every "AI must add" item in section C. The strength metric is `power = sum of e^(CS/12.5) x HP/100` (from a table, not `Math.exp`). The army template: at least 2 siege units (3 in the Modern era or against an Encampment city), at most 1 to 2 ranged, 3 to 4 melee or anti-cavalry, 1 cavalry. A siege launches when a forward simulation predicts capture within 8 turns with at most 2 units lost. A victory focus is chosen on turn 1 and re-evaluated every 20 turns. The AI runs one offensive operation plus any number of defensive wars. Naval tier 1 (coastal defence, escorts, blockades) and **naval tier 2 (landing operations)** are both in scope; tier 2 comes in a later AI work package with its own headless test. City-state AI and great-people AI are required. War gates and peace come from `diplomacy.md` 3.8 and 3.9. Victory denial: AIs that are Unfriendly or Hostile to the leader may act on it, and on Chieftain and Prince only one AI at a time. Minimum war length is 5 turns. |
| B12 | Anti-slog | Required, because a 200-turn game carries the highest slog risk in `player-feedback.md`: all AI turns together take at most 2 s; something completes on most turns; trade routes auto-renew; builders and scouts have optional automation; production queues can repeat; there is a turn summary; there are victory warnings (A16). |

## C. Military/AI/map check findings (its report file was never written)

The authoritative detail is in `research/_work/checks/roster_out.md`, `combat_out.md`, `siege_grid5_out.md`, `hits_out.md` and `map_out.md`. Where those files cost units at 2/3 of Civ VI, use the A1 costs instead.

**Merged roster (strengths, ranges and moves as checked; costs per A1):**

| Era | Units |
|---|---|
| Ancient | Warrior (melee 20, move 2); Scout (recon 10, move 3, sight 3); Archer (ranged 15, RS 25, range 2); Spearman (anti-cav 25); Heavy Chariot (heavy cav 28, move 2, +1 if the turn starts on flat land); Galley (naval melee 30, move 3, coast only until Navigation) |
| Classical | Horseman (light cav 36, move 4, Horses); Swordsman (melee 35, Iron); Catapult (siege 25, bombard 35, range 2); Quadrireme (naval ranged 20, RS 25, range 1, move 3, Shipbuilding) |
| Medieval | Crossbowman (ranged 30, RS 40); Trebuchet (siege 35, B45); Pikeman (anti-cav 45, Castles); Man-at-Arms (melee 45, Apprenticeship, Iron); Knight (heavy cav 50, move 4, Chivalry, Iron); Courser (light cav 46, move 5, Chivalry, Horses) |
| Renaissance | Musketman (melee 55, Gunpowder, Niter); Pike and Shot (anti-cav 55, Metallurgy); Bombard (siege 45, B55, Metallurgy, Niter); Caravel (naval melee 55, move 4, sight 3, Navigation); Frigate (naval ranged 45, RS 55, range 2, move 4, Navigation) |
| Industrial | Line Infantry (melee 65, Rifling, Niter); Cavalry (light cav 62, move 5, Military Science, Horses); Cuirassier (heavy cav 64, move 4, Military Science, Iron); Field Cannon (ranged 50, RS 60, Ballistics); Artillery (siege 60, B80, Ballistics); Ironclad (naval melee 70, move 5, Steam Power, Coal) |
| Modern | Infantry (melee 75, Replaceable Parts); Machine Gun (ranged 65, RS 75, Replaceable Parts); AT Crew (anti-cav 75, Chemistry); Tank (heavy cav 85, move 4, Combustion, Oil); Battleship (naval ranged 65, RS 75, range 3, move 5, Steel, Coal); Destroyer (naval melee 80, move 6, Combustion, Oil) |

**Tech-tree consequences (the technology writer must apply them):**

- Steel moves to the Modern era (Battleship, Oil reveal, Urban Defenses). The Medieval slot is renamed Castles (Pikeman, Medieval Walls).
- Ballistics (Field Cannon, Artillery) and Steam Power (Ironclad) are Industrial. Industrialization is a prerequisite of Steam Power (Coal); Steel is a prerequisite of Combustion (Oil).
- Add the techs Shipbuilding, Apprenticeship, Chemistry, Combustion and Rocketry.
- Merges: Military Engineering into Machinery; Military Tactics and Castles into Castles; Stirrups into Chivalry; Metal Casting and Siege Tactics into Metallurgy; Cartography and Square Rigging into Navigation.
- Other reports also need Astrology, Drama and Poetry, Games and Recreation, Celestial Navigation, Engineering, Irrigation and Theology, or an equivalent home for their unlocks. Every district, building, wonder, unit, improvement, project and policy-tree unlock must have a tech home in the 40.

**Map check results:** start distances D = 12 (Small) and 11 (Medium and Large) were met on 100% of maps. City-states sit at least 7 tiles from majors and at least 6 apart. Natural wonders are at least 8 apart. Each major gets 5 or more city sites. Large maps with 2 civs give 28 sites each, which is too many, hence Large is for 3 to 4 civs only. Add "at least 1 Niter, Coal and Oil within 6 tiles of each major" to the map acceptance test.

**AI coverage the AI writer must add:**

- Districts planner (`districts.md` 3.10 `planCity`) and tile buying for planned districts.
- Amenity and housing responses.
- Religion AI (`religion.md` 3.10), trade AI (trade report 3.5) and policy AI (`policies-civs.md` 3.7).
- War gates from diplomacy, a support-ally operation, and peace by war-score tiers.
- City-state AI: defend within 3 tiles of its border, join the suzerain's wars inside that radius, build the district of its type.
- Great-people AI.
- Victory focus.
- Naval tiers 1 and 2.
- Loyalty-aware settling, war targets and keep/raze/liberate decisions.
- A weighted research target and the dedication rule.
- Promotion pick order, upgrades, resource-slot checks, two capital defenders once a hostile civ is met, and city-strike targeting.

## D. Technical rulings

| # | Topic | Ruling |
|---|---|---|
| D1 | Stack | `engine-art.md` 3.1 exactly: TypeScript (strict), Vite, PixiJS 8 for the map, Preact + signals for the DOM interface, Vitest, Playwright, ESLint with import boundaries, sharp + maxrects-packer for the art build, our own Web Audio engine. Use the version pins listed there. Node 26 LTS in CI, with `engines >= 24`. Output is a static site; this satisfies the user's "HTML only if achievable". |
| D2 | Architecture | `tech-arch.md`'s model: one serialisable plain-data `GameState`; `applyCommand(state, cmd, rules) -> events`; UI and AI share Command objects; AI planning in a Web Worker on a cloned state, with the main thread re-validating its commands; sfc32 RNG state stored in the game state; no `Math.random`, `Date` or transcendental `Math` in rules or AI code, using committed integer tables instead; IndexedDB saves as gzip JSON with integer schema migrations. |
| D3 | Numbers | All yields, stockpiles, costs and progress values are stored as **integer tenths** (fixed point x10). Percentage modifiers apply as integer math with `floor` at the point each rule names. Display rounds to whole numbers, except that adjacency and yields show one decimal where they are fractional. Every number shown to the player comes from a `Breakdown` (list of labelled contributions) and has a tooltip. |
| D4 | Data | Game content and numbers live in `data/rules/*.json`, validated against JSON Schema. The design documents are the initial source of those values. Once the content work package lands, the JSON is authoritative and tuning changes the JSON. |
| D5 | Art | `engine-art.md` 3.3 to 3.6: Kenney Hexagon Kit isometric renders (CC0) for the map, game-icons.net glyphs (CC BY 3.0) on consistent badges for everything else, CSS panels, Cinzel and Inter fonts. Kenney Hexagon Pack is the fallback (3.10). A credits screen and a licence check in CI are required. |
| D6 | Audio | `engine-art.md` 3.9. |
| D7 | Work packaging | `agent-workflow.md` section 3: work packages of at most M size (1 to 3 human-hours, at most 600 changed lines, at most 15 acceptance criteria); lanes by module ownership; contract hot spots edited only by contract packages; generated registries; a guard CI job; human checkpoints. |
| D8 | Devices | Desktop browsers (Chrome, Firefox, Safari), mouse and keyboard, 1280x720 minimum, UI scale 75 to 150%. |

## E. Rulings on questions raised while writing the design documents (2026-12-02)

| # | Question | Ruling |
|---|---|---|
| E1 | Five district projects (research grants, prayers, festival, investment, shipping) | Keep all five. The pacing simulation used one, and they give late cities something useful to build. |
| E2 | Theology (Temple, Enhance Religion) is Medieval; Entertainment Complex, Arena and Colosseum unlock at Horseback Riding; Stadium and Maracana at Steel; Big Ben at Steam Power; Lumber Mill at Iron Working; Temple at Drama and Poetry; Stock Exchange at Steam Power; Seaport at Electricity; Research Lab at Chemistry | Accept all, as technology.md records them. |
| E3 | God of the Sea as a ninth pantheon | Keep. |
| E4 | Extra development dependencies in ARCH (ajv, fast-check, @types/node, @babel/core, @vitest/coverage-v8) | Accept; the M0 scaffold confirms they install and work together. |
| E5 | AI time budget | 150 ms p95 per major civilization; the whole AI phase stays within 2 s (ruling B12). |
| E6 | Storage namespace | The IndexedDB database name and save format string are the permanent internal namespace `game4x`, independent of whatever display title the game gets. Never rename them. The display title is a separate string resource. |
| E7 | City-state levy | Keep levies as city-states.md specifies (CS-700); ARCH must carry the command and events. |
| E8 | AI questions in ai.md | Accept: a city with a loyalty warning buys a Monument ignoring the gold reserve; AI focus classes are Great Scientist (science), Great Artist (culture) and Great General (domination); a fogged known barbarian camp is priced at expected loss 0 until a guard is seen. Great-people passing follows ai.md AI-770 (pass only people worth 0 or less); great-people.md must say the same. |
| E9 | Leader agenda and civilization ability text | civilizations.md gives the 12 English strings verbatim. |
| E10 | Test fixtures | testing-balance.md owns every fixture name, seed and recipe (table 3.4). ui-ux.md table 3.19 must cite those names and add nothing of its own. Add a debug op that grants XP (`setXp`) so the war fixture can show an available promotion. |
| E11 | Notification sounds and pulses | ui-ux.md table 3.7 decides whether a notification plays a sound (Sound column) and pulses (Urgent column). art-audio.md decides which sound: `ui.alert` for a popup, `ui.notify` for a toast. ART-965 and ART-820 must respect the table 3.7 columns. |
| E12 | `TradeRouteEnded` | Add `origin`, `destination` and `otherCiv` fields so the notification can name the cause. |
| E13 | Another civilization completing the tree | Show only the victory warning (stage `tree`), not a separate tree-completed card. The tree-completed card is for the player's own civilization. |
| E14 | `CLOSE_TO_VICTORY_PCT` | Move it into victory-flow.md table 3.4 as a per-difficulty field read through `difficultyRow(state)`. |
| E15 | Events during `createGame` | createGame runs reactions and the settle pass normally (so units created at setup get `maxMoves` and `moves`), but does not deliver the events to the client or notifications. |
| E16 | AI autoplay for seat 0 | The AI's autoplay (used by spectator games and fixtures) must clear every hard end-turn blocker and answer pending proposals before ending the turn. |
| E17 | Fixture seed fallback | Accept the documented fallback to `<name>-1` and so on. |
| E18 | Hidden setup flag `noVictory` | Add it to victory-flow.md (test use only), as testing-balance.md requests. |
| E19 | Terminology | Use "citizen manager" for the automatic citizen assignment everywhere (constants may keep their names). |
| E20 | Free techs | No wonder grants a free tech; the Rationalism finisher is the only source (ai.md AI-270 must drop Oxford). |
| E21 | Combat and city exports | units-combat.md defines `setCityHp`; cities.md defines `setPopulation` and `createCityStateCity`; tiles-improvements.md's `placeImprovement` and `repairImprovementAt` and every other cross-system export named in a design document must appear in ARCH Table 3.1b. Founding uses `clearTileForSite` and `addRoad`. |
| E22 | Contract completeness | architecture.md must contain every state field, command, event, export, debug op, script and ruleset file that any design document's "contract additions" or section 6 asks for, or the design document must withdraw the request. After this round no design document may contain an unresolved contract request. |

## F. Rulings on the last open questions (2026-12-02)

| # | Question | Ruling |
|---|---|---|
| F1 | Do the pacing targets (A17) apply to 2-major games? | Yes, to every player count. 2-major rows stay WARN in the nightly gate until the first real data. If the 2-major domination median is below T150, units-combat.md adds an original-capital defence lever (a combat-strength bonus in UNIT-630 for an original capital still held by its founder, as a named constant). |
| F2 | sim:smoke budget | Pre-approved fallback if 10 full games cannot fit in 3 minutes on the reference runner: 4 full games plus 6 games to T100 with the same gate checks, switched on only by a contract package and recorded in ARCH Table 2.3 and TEST-510. |
| F3 | Music size | Encode music at 96 kbps CBR stereo (about 73 MB), commit normally, no Git LFS. |
| F4 | Readings of B6, B10, B11 | Confirmed as the documents wrote them: B10's "fewer than 2 sources per type" is a whole-map test at game start; B11's CS is each unit's main strength (RS for ranged and naval ranged, embarked defence while embarked); "capture within 8 turns" counts from arrival, with the march capped at MARCH_MAX_TURNS; B6's cap text is amended above. |
| F5 | Documented departures from research (treaties run until cancelled with 5 turns' notice and a 20-turn minimum; pacts survive a signatory's war; the modified war gates and peace tiers; incumbent keeps city-state suzerainty on a tie; levied units are not recalled; the trade plunder rules) | Accept all as written. ARCH-760 adds: a constant that a design document stores only as a ruleset field is not repeated in constants/<prefix>.json. |
| F6 | Religion names | Keep real-world religion names, as Civ VI does, each with a custom-name option. |
| F7 | Parked victory projects | Extend VIC-515 to every victory project: queuing Utopia in a city deletes Utopia's stored progress in the civilization's other cities (CITY-580 applies it; POL-710 cites VIC-515). |
| F8 | Production stored toward a building that is then granted | Refund it: move the stored progress to the city's overflow, uncapped, as DIST-800 does for wonders. DIST-495 owns the rule; CITY-670 and GP-740 cite it; the activation-preview warning is dropped. |
| F9 | Free great person from policies | Keep the automatic grant (no choice token). |
| F10 | Science warning lead | 8 to 10 turns is accepted for science; no earlier stage. |
| F11 | Restart | Stays removed; Quick start covers it. |
| F12 | Discipline adjacency | Any own military unit counts, ships included. |
| F13 | Era-age initial thresholds | Keep (7, 0); the paired move to (8, 100) remains the first tuning step. |
| F14 | Map generation sign-off | Accept the k+0 layout change, the widened batch gates and Civ VI bonus density (BONUS_SHARE is the first knob). |
| F15 | AI animation budget | AI_ANIM_BUDGET_MS 4,000 (range 2,000 to 8,000) and the narrowed ART-775(a) are confirmed. |
| F16 | ai.md's extra changes (promise requests, district value scale, denounce timing, shared constants, the fifth change it lists) | Confirmed. |
| F17 | Alliance combat bonus with two allies | One non-stacking effect (+5 against common enemies), as diplomacy.md now has it. |
