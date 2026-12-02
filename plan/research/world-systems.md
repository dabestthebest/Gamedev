# World systems: victory, difficulty, barbarians, huts, diplomacy, wonders, anti-snowball

Research date 2026-11-30. Web tools worked. The Civilization Wiki blocks page fetches, so its pages were read as raw wikitext through its `api.php`; Unciv and Freeciv numbers were read from their GitHub source files. Forum threads were read through a summarising fetch tool, so forum quotes are as relayed by that tool.

Flags: **V** = confirmed in a source read this session. **U** = recalled, not confirmed. **S** = seen only in a search-result excerpt.

Notation used throughout: **T** = turn limit (50 / 100 / 200), **N** = number of civs, **B** = production cost of the cheapest basic building (Civ V Monument = 40, V).

## 1. Franchise reference

### 1.1 Victory conditions

| Item | Value | Game | Flag |
|---|---|---|---|
| Domination | Last player holding own original capital | Civ V vanilla, G&K | V wiki |
| Domination | Hold every original capital including your own; original capitals cannot be razed | Civ V BNW, Civ VI | V wiki |
| Conquest / Domination | Eliminate all rivals / lead population by 30% and control 65% of land ("percentages may vary") | Civ IV | V wiki |
| Science | Apollo Program (750 production) then 6 parts (3 Boosters, Engine, Cockpit, Stasis Chamber) assembled in the capital; SS Booster costs 1500 | Civ V | V wiki + Unciv |
| Science | Sequential projects: Earth Satellite 900, Moon Landing 1500, then 3 Mars modules (Reactor 1800) in vanilla; GS: Mars Colony, Exoplanet Expedition 2100, then travel 50 light-years at 1 per turn | Civ VI | V wiki |
| Culture | 5 complete policy trees (25 policies) + Utopia Project (1500 production) | Civ V vanilla, G&K | V wiki |
| Culture | Lifetime tourism >= 100% of each rival's lifetime culture ("Influential") | Civ V BNW | V wiki |
| Culture | Visiting tourists > every rival's domestic tourists. Domestic = lifetime culture / 100. Visiting from a civ = lifetime tourism sent / (200 x civs), 150 x civs in vanilla | Civ VI | V wiki |
| Diplomatic | 20 Diplomatic Victory points | Civ VI GS | V wiki |
| Time / Score | Highest score at 2050 AD = turn 500 on Standard | Civ V, Civ VI | V wiki |
| Turn limits | Online 250, Quick 330, Standard 500, Epic 750, Marathon 1500 | Civ VI (Civ V and Civ IV BtS identical minus Online) | V wiki, Unciv `Speeds.json` |
| Threshold victories | Culture, Economic, Military: leader needs a points multiple over second place, held for a 5-turn countdown. Multiple falls 6x, 4x, 3x, 2x, 1.5x, 1.25x as the game progresses | Civ VII, wiki as of this date | V wiki |
| Milestone alerts | Apollo Program and Utopia Project trigger a global alert | Civ V | V Unciv JSON |
| No milestone alerts | "the game will not produce a notification of when other players have achieved major milestones" | Civ VI | V wiki |

Score formulas:

| Game | Formula | Flag |
|---|---|---|
| Civ VI vanilla | 5 per city, 5 per wonder, 3 per district, 3 per great person, 2 per belief, 2 per civic, 2 per tech, 1 per citizen | V wiki |
| Civ VI R&F / GS | 3 per civic, 5 per city, 2 per district, 1 per building, 1 per citizen, 5 per great person, 10 for a religion, 2 per tech, 15 per wonder, plus era score | V wiki |
| Civ V | Components: gold, resources, tiles, cities, population, policies, techs, future techs, wonders ("contributes the most") | V wiki (no weights given) |
| Unciv (Civ V clone) | 10 per city, 3 per citizen (4 BNW), 1 per land tile, 40 per wonder (25 BNW), 4 per tech, 10 per future tech; city, population and tile terms scaled by map size | V source |

Victory timing players report (Civ VI): Deity and Immortal science wins on Standard at turns 219 to 268 of 500, best cited 183 (V, CivFanatics); average players around turn 320 to 340 (S); Online speed 150 to 180 of 250 (V). So strong players finish at 45 to 55% of the limit and the limit itself is almost never reached.

### 1.2 Difficulty

| Item | Value | Game | Flag |
|---|---|---|---|
| AI production and gold bonus by level, Prince to Deity | +20%, +40%, +60%, +80%, +100% | Civ VI | V wiki. Commonly cited values are one step lower (Deity +80%), U |
| AI science, culture, faith bonus, Prince to Deity | +8%, +16%, +24%, +32%, +40% | Civ VI | V wiki, same caveat |
| AI combat bonus, Settler to Deity | -1, -1, -1, 0, +1, +2, +3, +4; player gets +3, +2, +1 on the three easiest | Civ VI | V wiki |
| AI start units at Deity | 3 Settlers, 5 Warriors, 2 Builders (Emperor: 2, 3, 1) | Civ VI | V wiki |
| AI cost multipliers, King to Deity | units and buildings 85%, 80% (75% buildings), 65% (60%), 50%; growth 90%, 80%, 70%, 55% | Civ V BNW | V wiki |
| AI wonder cost | 100% at King and above, so no AI wonder discount | Civ V | V wiki, Unciv |
| Per-era AI modifier, King to Deity | -2, -3, -4, -5 | Civ V | V wiki |
| AI declare-war probability, Settler to Prince | 0%, 75%, 85%, 100% | Civ V | V wiki |
| Human bonus against barbarians, Settler to Deity | 70, 60, 50, 40, 30, 20, 10, 0 percent | Civ V BNW | V wiki |
| Turn barbarians may enter player land | never, 60, 20, then 0 from Prince up | Civ V | V wiki |

### 1.3 Barbarians

| Item | Value | Game | Flag |
|---|---|---|---|
| Camp placement | Only on tiles no civ can see; no resource; at least 7 tiles from another camp, 4 from a capital | Civ V (Unciv) | V source |
| Camp count | First turn adds 1/3 of possible camps; later 50% chance per turn to add one. Possible camps = fog land tiles / (map tiles ^ 0.4) | Unciv | V source |
| Unit spawn | Every 8 to 12 turns per camp; halved on Raging; +8, +5, +3 turns on the three easiest levels; -1 per unit already spawned (max 3) | Unciv | V source |
| Spawn limits | No roaming units before turn 10; none if more than 2 barbarians within 4 tiles; naval after turn 30 | Unciv | V source |
| Cleared camp | Blocks new camps within 4 tiles for 15 turns | Unciv | V source |
| Camp gold | 25 at Prince and above (50, 40, 30 below) | Civ V | V wiki |
| Camp gold | 50 at Prince, 65 down to 30 by level | Civ VI | V wiki |
| XP cap | 30 XP (two promotions) from barbarians | Civ V | V wiki, Unciv |
| XP cap | Normal XP until level 1, then 1 XP per fight | Civ VI | V wiki |
| Scout then raid | Camp has a guard and a Scout. If the Scout sees a city and gets home, the camp spawns 3 to 6 raiders on successive turns. If it never reports, the camp spawns nothing | Civ VI | V wiki |
| Tech level | Techs known by half of the civs | Civ VI | V wiki |
| Tech level | Techs known by all civs | Unciv | V source |
| Cities | Barbarians raze captured cities but cannot take an original capital | Civ VI | V wiki |
| Onset | Units appear after 35 turns at Noble (50 easiest, 10 hardest); 2 free wins at Noble | Civ IV | V wiki |
| Onset | `onsetbarbs` default turn 60 | Freeciv | V source |
| Vox Populi 3.0 | Start end of turn 2; initial camps 1% of eligible tiles; 1 new camp per 2 turns (1 Raging, 3 Chill); camp gold 50 scaling by era | Civ V mod | V CivFanatics |

### 1.4 Goody huts

| Item | Value | Game | Flag |
|---|---|---|---|
| Rewards | Map, reveal camps, free Ancient tech, +1 population, unit upgrade, 50 to 100 gold, 20 culture, faith; Settler and Worker only on easy levels | Civ V | V wiki |
| Repeat rule | Never a reward received from your last two ruins | Civ V | V wiki, Unciv |
| Count | 2.5% of suitable tiles | Unciv | V source |
| Types and odds | 7 equally likely types; within a type minor 55%, medium 30%, major 15%. Gold 40 / 75 / 120. Free tech needs turn 50. Survivors: +1 citizen 40%, Builder 35%, Trader 25%. Free Settler and unit upgrade set to 0% | Civ VI | V wiki |
| Odds at Noble | High gold 15%, low gold 20%, map 10%, warrior 10%, scout 5%, XP 10%, heal 5%, tech 10%, weak barbarians 10%, strong 5%. Scouts never release barbarians | Civ IV | V wiki |
| Odds | 14-way roll: gold 25 (1), 50 (3), 100 (1), tech (3), mercenaries (2), barbarians (1), city or settlers (1), map (2) | Freeciv | V source |
| Choice | Entering a Discovery opens an event with several reward options | Civ VII | V wiki |

### 1.5 Diplomacy, warmonger, war weariness

| Item | Value | Game | Flag |
|---|---|---|---|
| Peace treaty | 10 turns with no war declaration; units expelled from each other's land | Civ V | V wiki; Unciv 10 (15 Epic, 30 Marathon) |
| Deal, friendship, denunciation length | 30 turns | Civ V, Civ VI | V wiki, Unciv |
| Opinion bands | -80, -40, -15, +15, +40, +80 | Unciv | V source |
| Opinion values | Declared war on us -20 (decays 0.125 per turn); warmonger -5 to third parties per declaration (decays 0.5); captured cities decay 0.25; years of peace +0.5 per turn up to +30; friendship +35 | Unciv | V source |
| Opinion values | Delegation +3, embassy +5, open borders +3, trade route +2, gifts up to +10, liberating a city +20, occupying their city -18 with no decay, settling near them -3, broken promise -6, plus a growing penalty for "being close to winning" | Civ VI | V wiki |
| Warmonger points | City capture = 1000 x est_cities / (actual_cities x victim_cities); declaration 250; denunciation 35; decay 5 per turn; bands 20, 50, 100, 200; 50% in Ancient era rising 10 points per era | Civ V BNW | V wiki |
| Warmonger base score | 0 in Ancient, 6 in Classical, up to 24 in Industrial; occupation = 50% of it; surprise war +50%; decay 0.5 per turn | Civ VI vanilla | V wiki |
| Grievances | Surprise war 150, formal war 100, city occupied up to 50, razed up to 150, last city 150 with everyone, denounce 25; decay 10 minus eras elapsed per turn | Civ VI GS | V wiki |
| War weariness | Per battle 16 points at home, 32 abroad (Ancient), 40 and 80 (Industrial); a death adds 3x base; -1 Amenity per 400 points; decays 50 per idle war turn, 200 per peace turn, 2000 on making peace | Civ VI | V wiki |
| City capture | City keeps half its population; resistance turns = population | Civ V | V Unciv source comment |

### 1.6 Wonders, natural wonders, city-states, catch-up

| Item | Value | Game | Flag |
|---|---|---|---|
| Wonder cost by era | 185 Ancient, 250 Classical (two at 185), 300 to 400 Medieval, 500 to 625 Renaissance, 750 Industrial, 1060 Modern | Civ V | V wiki |
| Wonder cost by era | 180 to 290 Ancient, 400 Classical, 710 Medieval, 920 Renaissance, 1240 to 1450 Industrial, 1620 Modern | Civ VI | V wiki |
| Losing a race | Gold compensation | Civ V | V that it exists (Civ VI wiki); ratio U |
| Losing a race | 50% of invested production, only if another item is queued | Civ VI | V wiki, CivFanatics test |
| Losing a race | Partial production refund; construction is visible on the map and rivals can be notified | Civ VII | V wiki |
| Same-turn tie | Civ earlier in turn order wins | Civ V | V wiki |
| Natural wonders | 2 to 7 per map, at least 8 tiles apart | Civ VI | V wiki |
| Natural wonder yields | Single tile worth 5 to 10 yield (Lake Victoria 6 food, King Solomon's Mines 6 production, Krakatoa 5 science, Cerro de Potosi 10 gold) | Civ V | V wiki |
| City-states | Friend at 30 influence, ally at 60 | Civ V | V wiki |
| Tech cost per city | +5% per city after the first (3.75% Large, 2.5% Huge) | Civ V BNW | V Unciv; one wiki page says 2% |
| Tech diffusion | Cost divided by (1 + 0.3 x met civs knowing the tech / living civs) | Unciv | V source |
| Crisis | At 70% of an Age, mandatory negative policies; larger empires hit harder | Civ VII | V wiki |

## 2. Player feedback

Broad consensus (several independent threads):

- **Capital-hunting domination is a chore.** "dragging units to capitals is so incredibly tedious" (isau, CivFanatics); the same poster preferred Civ IV's land-share threshold. Steam posters cite late-game logistics.
- **The late game is a grind once the result is clear.** Posters place the decision point at turn 150 (Deadly Dog) to 250 (aieeegrunt) of 500: "The 'endgame' ... is just a slog" (EgonSpengler). Ed Beach, Game Developer interview: the share of players who completed a Civ VI game "was less than 50 percent".
- **Snowballing makes the outcome predetermined.** "too much snowballing - boring and predetermined competition" (Krajzen). Proposals: flatter yield curves, catch-up espionage, crises aimed at the leader. Counter-view: "Just let the winning team win the game" (civac), meaning end early instead of punishing the leader.
- **Civ VI culture victory is opaque.** "so incredibly confusing" (Stringer1313); counters that do not match the victory screen; a moving target. One poster asked for a fixed threshold.
- **Diplomatic victory is disliked or accidental.** Described as waiting for a vote; several players switch it off; one would "not play another" until it changed.
- **Civ VI barbarians are too aggressive early.** "Horsemen swarm my capital on turn 3" (Pietato); "8 barbarians on my screen" at turn 15 (Sherlock); camps respawning in sight of cities; the AI loses settlers to them. Defence: the scout is a fair warning, and switching barbarians off lets the AI "expand like wildfire" (MaximusPlatypus).
- **Warmonger penalties felt unfair at Civ VI launch.** -16 with everyone from one formal war ("-16 should be for if you've committed genocide", Dustbrother); penalised after defending and taking a city (mnf); reasons hidden; the AI seemed exempt.
- **Losing a wonder with one turn left and getting nothing feels bad** (Kurnn, Nick Rage on Steam). Others note Civ V's gold refund was exploitable by parking a wonder one turn from done.

Narrower or mixed:

- **Goody huts are liked.** Apolyton Civ IV poll, 55 voters: 90.9% "goody huts are fun". The complaint is variance, and Firaxis itself set free Settler and unit upgrade to 0% in Civ VI and moved to chosen rewards in Civ VII.
- **Score victory has fans as a time-boxed mode.** aieeegrunt plays score-only at 250 turns; Leyrann proposes an automatic win at double the runner-up's score; Uberfrog says 500 turns is too long. Objection: it must not pre-empt another victory a player is close to.
- **AI fairness.** Soren Johnson (interview with Frank Lantz): players hold "an unspoken ... expectation that the AIs will play 'fairly' and not suddenly backstab the human"; rushing the human "would also be a bad experience"; Old World keeps leader-bashing AI in an optional competitive mode.
- **Difficulty.** Requests for bonuses that ramp over the game (InsidiousMage) and for easy levels to help the player instead of crippling the AI (Naokaukodem). Vox Populi 3.0 removed AI yield bonuses on wonders.

## 3. Recommendations for the small game

### 3.1 Victory conditions

| Victory | Rule | 50 turns | 100 turns | 200 turns |
|---|---|---|---|---|
| Conquest | Hold your own original capital and K original capitals in total. K = N for N <= 3; K = ceil(2N/3) for N >= 4 (4 gives 3, 5 gives 4, 6 gives 4). Original capitals cannot be razed. A civ with no cities is eliminated. Setup toggle "Classic" sets K = N | on | on | on |
| Science | After the last tech, build Space Program stages one at a time in the capital. Each start and finish is announced to everyone. Losing the capital destroys progress | 1 stage | 2 stages | 3 stages |
| Culture (only if a culture yield exists) | Lifetime culture reaches fixed C, shown as x / C from turn 1, then build one World's Fair project, announced on start | off | C = 600 | C = 2000 |
| Score | Highest score at the end of turn T | T = 50 | T = 100 | T = 200 |
| Hegemony (early end) | From turn 0.4T, if the leader's score is at least m times second place for 5 consecutive turns (countdown shown to all), the leader wins. m = 3 until 0.6T, 2 until 0.8T, then 1.5 | from turn 20 | from turn 40 | from turn 80 |

Diplomatic and religious victories are excluded.

Derivations:

- Conquest K comes from Civ IV's threshold rule and Civ VII's lead-based victories, answering the capital-dragging complaint. The BNW all-capitals rule stays available as "Classic".
- Science stage costs: Civ V Apollo is 1.0x a same-era wonder and a part 1.2x; Civ VI projects are 0.5 to 1.2x. Use 1.0x, 1.2x and 1.5x the last-era wonder cost (13B, 16B, 20B). Tune so each stage takes 4 to 7 turns in the best city and the chain takes about 0.10T.
- Pacing target for the tech researcher: a science-focused civ reaches the last tech at about 0.70T and wins at 0.80 to 0.85T; an average player at 0.95T. This makes the turn limit matter, unlike the franchise's 500.
- Hegemony follows Civ VII's falling multiplier with a 5-turn countdown and the forum proposal of 2x. It is the main answer to the grind complaint. Make it a setup toggle, default on.
- C values are placeholders. Calibrate by AI-only simulation so a culture-focused AI reaches C at about 0.75T.
- Announce every milestone (Civ V behaviour; Civ VI's silence is a stated flaw). After any victory, offer "keep playing".

### 3.2 Score formula

`score = 5 x cities + 2 x population + P x techs + 15 x wonders + 20 x foreign original capitals held + 15 x science stages done`, with `P = round(120 / total techs)` (12 techs gives 10, 24 gives 5, 35 gives 3). Tie-break: techs, then population, then the human.

Derivation: city 5 and wonder 15 are Civ VI's values. Population 2 sits between Civ VI (1) and Civ V (3 to 4), so tall play counts. P fixes the full tree at about 120 points for any tree size. The capital and stage terms are new: they give partial conquest and partial science credit at the turn limit, so nobody has to finish a mop-up. Expect about 250 to 350 points for a strong civ: population and tech a third each, wonders 15%. Show all scores of met civs at all times.

### 3.3 Difficulty levels

| Level | AI production and gold | AI science | Extra per era after the first | AI extra start units | Human bonus vs barbarians | Barbarians may enter human borders from | AI may declare war on the human from |
|---|---|---|---|---|---|---|---|
| Settler | -25% | -25% | 0 | none | +50% | 0.30T | never |
| Chieftain | -10% | -10% | 0 | none | +33% | 0.12T | 0.25T |
| Prince (default) | 0 | 0 | 0 | none | +25% | any time | 0.12T |
| Emperor | +20% | +10% | +5% | 1 Warrior, 1 Worker | +10% | any time | 0.08T |
| Deity | +40% | +20% | +8% | 1 Settler, 2 Warriors, 1 Worker | 0 | any time | 0.05T |

AI bonuses never apply to wonders (Civ V rule at King and above; Vox Populi change). The percentages follow Civ VI's steps of +20% production and +8% science per level, with two hard levels instead of four. The per-era ramp follows Civ V's per-era modifier and the request for difficulty that grows. Head starts are kept small because early bonus-unit rushes draw complaints. The war grace period follows Civ V's declare-war probability and Johnson's point about rushes. If the AI turns out weak, raise Deity to +60% and +30%.

### 3.4 Barbarians

| Parameter | Rule | 50T | 100T | 200T | Derived from |
|---|---|---|---|---|---|
| First camps | Turn max(4, round(0.08T)) | 4 | 8 | 16 | Civ IV Noble onset at 7.6% of the game; Civ VI turn-3 complaints |
| Camp cap | clamp(round(land tiles / 100), 2, 12); target = min(cap, round(unseen unowned land / 60)) | | | | Unciv fog-based target; Vox Populi 1% of tiles |
| New camp | One attempt every max(2, round(T/25)) turns while under target | 2 | 4 | 8 | Civ V 50% per turn at 500 turns |
| Placement | Unseen by every civ, unowned, no resource, at least 5 tiles from any city and 6 from any camp, 4 from a camp cleared in the last max(6, round(0.1T)) turns | | | | Civ V 4, 7 and 15 turns; the city distance is raised because of border-spawn complaints |
| Unit spawn per camp | Every clamp(round(T/12), 5, 12) + random 0 to 2 turns, 1 turn shorter after each spawn (max 2). Raging halves it | 5 to 7 | 8 to 10 | 12 to 14 | Civ V 8 to 12 with the same shortening |
| Local cap | No spawn while 2 roaming barbarians are within 4 tiles (3 if units can stack) | | | | Civ V |
| Guard | 1 fortified melee unit; replaced at the next spawn if killed | | | | Civ V, Civ VI |
| Unit type | Best melee unit available from techs known by at least half the living civs; every third spawn ranged | | | | Civ VI rule; avoids "barbarians scale to the most advanced civ" |
| Targets | Nearest unit, improvement or city within 6 tiles of the camp | | | | Civ V range 5 at Prince |
| Cities | Cannot be captured. A city reduced to 0 HP is sacked: lose 25 gold, lose 1 population (minimum 1), the attacker disappears, the city returns to 50% HP | | | | Civ V pillage; Civ VI capital immunity |
| Reward | 25 gold + 10 per era after the first | | | | Civ V 25, Civ VI 50, Vox Populi era scaling |
| XP cap | No barbarian XP beyond the second promotion | | | | Civ V 30 XP |
| Warning | Notify when a barbarian comes within 3 tiles of the player's borders | | | | Stands in for Civ VI's scout |

Setup options: Off, Normal, Raging. Use the Civ V roaming model; the Civ VI scout-then-raid loop is optional extra work. Distances are step distances: hex distance on a hex map, king-move distance on a square one.

### 3.5 Goody huts

Count: round(land tiles x 0.02), with one hut 3 to 6 tiles from every start. Entering shows two different rewards drawn by weight and the player picks one; the AI picks by fixed priority. Never offer a civ the reward it took last time. Seed each hut from its tile so reloading cannot re-roll. No hostile results, no free Settler, no free tech.

| Reward | Weight | Effect | Condition | Origin |
|---|---|---|---|---|
| Gold | 25 | 40 to 70 gold | none | Civ VI 40 and 75; Civ V 50 to 100 |
| Map | 15 | Reveal radius 4 around a point 3 to 4 tiles away | none | Civ V |
| Survivors | 15 | +1 population in the nearest own city | owns a city | Civ V, Civ VI |
| Research | 15 | Science equal to 40% of the current tech's cost | researching | Replaces Civ V's free tech |
| Training | 10 | +10 XP to the entering unit | military unit, after turn 0.05T | Unciv |
| Scout | 10 | Free Scout | none | Civ VI |
| Culture | 10 | +20 culture; if there is no culture yield, the capital claims 2 tiles | none | Civ V |

Derivation: huts stay because they are liked; the two-option choice (Civ VII), the no-repeat rule (Civ V) and dropping Settler and tech (Civ VI's 0% entries) cut the variance players object to.

### 3.6 Minimal diplomacy

States per pair: War or Peace, plus an Open Borders flag. Peace on first contact. At peace, units cannot enter foreign borders without Open Borders; on peace, units are expelled (Civ V). No trading screen, no alliances, no denouncing. The only deals are open borders, gold gifts and peace.

| Timer | Rule | 50T | 100T | 200T | Franchise |
|---|---|---|---|---|---|
| Peace treaty, no new war | clamp(round(0.08T), 5, 10) | 5 | 8 | 10 | Civ V 10 turns |
| Minimum war length before peace | clamp(round(0.05T), 3, 8) | 3 | 5 | 8 | none stated |

Each AI keeps an opinion of every other civ, from -100 to +100, starting at 0. Show every modifier with its number in the diplomacy panel, since hidden reasons were a complaint. Decay figures are for T = 100; multiply by 100 / T.

| Modifier | Value | Decay per turn | Franchise basis |
|---|---|---|---|
| You declared war on them | -20 | 0.5 after peace | Unciv -20 |
| You hold a city they founded | -15 each, capital -30 | 0.25 after peace; removed if returned | Civ VI -18; Unciv 0.25 decay |
| You declared war on a third civ they are not hostile to, from era 2 on | -5 | 1 | Unciv -5; Civ VI no Ancient penalty |
| You eliminated a civ | -15 with everyone | 0.25 | Civ VI GS last-city grievance |
| Peace between you | +1 per turn up to +20 | reset by war | Unciv +0.5 up to +30 |
| Mutual open borders | +5 | while active | Civ VI +3 |
| At war with the same civ | +10 | while true | Unciv shared enemy |
| Gold gift | +1 per 10 gold, up to +10 | 0.5 | Civ VI up to +10 |
| Your city within 4 tiles of theirs | -5 each, up to -15 | while it stands | Civ VI -3 |
| Your score is 1.5x theirs (2x). Emperor and Deity, or a "competitive AI" toggle | -10 (-20) | live | Civ VI "close to winning"; Old World |

Bands (Unciv): Hostile at -40 or lower, Guarded at -15 or lower, Friendly at +15 or higher, otherwise Neutral.

AI rules:

- Declare war only after the grace turn in 3.3, outside a treaty, with at most 1 war at a time (2 on Deity), when military strength ratio is at least 1.0 if Hostile, 1.5 if Guarded, or 2.5 if Neutral and adjacent. Never when Friendly.
- A civ that was attacked takes half the city penalty with the attacker and no third-party penalty for cities it takes in that war (answers the "punished for defending" complaint).
- Accept or propose peace once the minimum war length has passed and the AI is losing, or no city has changed hands for round(0.1T) turns. Captured cities stay with the captor.
- War weariness, on for 100T and 200T: +2 per own unit lost, +1 per attack made outside own borders, +3 per city lost. Every 10 points costs 5% production in all cities, capped at 30%. Falls 1 per turn at war, 5 per turn at peace, and halves when peace is signed. This is Civ VI's shape (abroad doubles, deaths weigh most, peace clears it) with small integers.

**No-diplomacy variant (permanent free-for-all):** every civ is at war with every other from first contact; no peace, opinion, borders or war weariness. The AI picks targets by distance and relative strength only, ignoring whether the target is human, and still respects the grace turn. Hegemony should stay on in this mode, because one AI can swallow its neighbours.

### 3.7 Wonders

One of each in the world. A civ may build a given wonder in one city at a time (Civ VI). Costs are multiples of B from Civ V's era ladder (185, 250, 300 to 400, 500 to 625 against Monument 40).

| Wonder | Era | Cost | At B = 40 | Effect | Franchise effect it is cut from |
|---|---|---|---|---|---|
| Pyramids | 1 | 4.5B | 180 | Free Worker; improvements build 25% faster | Civ V: 2 Workers, +25% |
| Great Library | 1 | 4.5B | 180 | +3 science; free Library; half the current tech's cost granted at once | Civ V: +3 science, free Library, free tech |
| Hanging Gardens | 1 | 4.5B | 180 | +4 food in this city | Civ V +6 food; Civ VI growth bonus |
| Colossus | 2 | 6B | 240 | +5 gold; +1 gold on worked water tiles | Civ V |
| Great Wall | 2 | 6B | 240 | Free Walls; enemy land units pay +1 movement per tile inside your borders until an era-4 tech | Civ V |
| Statue of Zeus | 2 | 6B | 240 | Units get +15% when attacking cities | Civ V |
| Oxford University | 3 | 9B | 360 | +20% science in this city | Civ VI |
| Ruhr Valley | 4 | 13B | 520 | +20% production in this city; +1 per mine | Civ VI |

With 12 to 16 techs, drop Statue of Zeus and Ruhr Valley for a set of 6. Effects are mostly local or one-off on purpose: empire-wide percentages feed snowballing, and a free tech is 3 to 8% of a small tree against about 1% in Civ V.

Race rules:

- The loser gets 50% of invested production carried into the city's next item (Civ VI and Civ VII). Below 100%, so parking a wonder cannot profit.
- A wonder screen lists each wonder as available, in progress by n civs, or built by a named civ. Warn the player when a met rival is within 3 turns of a wonder the player is building (Civ VII visibility; answers the one-turn-loss complaint).
- On a same-turn finish the human wins, then turn order (Civ V uses turn order).
- AI difficulty bonuses do not apply. The AI builds at most one wonder at a time.
- A captured wonder keeps its ongoing effect; one-off effects do not repeat (Civ V).

### 3.8 Natural wonders and city-states

- Natural wonders: clamp(round(map tiles / 600), 1, 4) single impassable tiles, at least 8 tiles apart, workable by a city, each worth 6 of one yield (food, production or science) or 8 gold. The first civ to see one gets 30 gold. Based on Civ V's single-tile yields and Civ VI's spacing.
- City-states: leave out of the first version. Influence, quests and envoys are a large subsystem. A later option is one neutral "free city" per two civs that defends itself and can be conquered.

### 3.9 Catch-up and anti-snowball levers

| Lever | Rule | Basis |
|---|---|---|
| End decided games | Hegemony rule in 3.1 | Civ VII; forum proposals |
| Tech diffusion | Tech cost divided by (1 + 0.5 x met civs that know it / living civs) | Unciv uses 0.3; raised because games are short |
| Wide-empire research cost | +5% tech cost per city after the first | Civ V BNW |
| Conquest friction | A captured city keeps half its population and gives no yields for turns equal to its new population, at most clamp(round(0.06T), 3, 10) | Civ V |
| War weariness | 3.6 | Civ VI |
| Fair wonder races | 50% refund, no AI wonder bonus | Civ VI; Vox Populi |
| Leader-aware AI | Opinion penalty against a runaway on Emperor and Deity or by toggle | Civ VI; Old World |
| Not recommended | Events or barbarians that single out the leader | Forum pushback |

### 3.10 Values that depend on undecided options

| Option | Effect on this area |
|---|---|
| Hex or square | Distances above are step counts on either grid |
| One unit per tile or stacks | Barbarian local cap 2 or 3; with stacks a camp's units move together |
| Game length | Every T-scaled value above; culture off and 1 science stage at 50 turns; war weariness off at 50 turns |
| Number of civs | K capitals; with 2 civs skip third-party modifiers and Hegemony needs no second-place tie handling |
| Tech count | Score P; 6 or 8 wonders |
| Culture or happiness yields | Culture victory and the culture hut need a culture yield; war weariness can hit happiness instead of production if it exists |

## 4. Open questions and risks

- User decisions: diplomacy model or permanent free-for-all as the default; Conquest at K capitals or all capitals; Hegemony on by default; whether a culture victory is wanted; whether AIs may gang up on a leading human.
- Science stage costs, culture C, wonder costs and hut gold are tied to the production and gold scale set by the cities research. They are given as multiples of B and need tuning by AI-only simulation.
- Barbarian timing was scaled by T, but unit build times may not scale the same way. Check that a civ can field 2 defenders before the first roaming unit arrives.
- The Civ VI difficulty table on the wiki may be shifted by one level against commonly cited figures.
- The Civ V lost-wonder gold ratio and the Civ VI peace-treaty length were not confirmed.
- Civ VII rules are as the wiki describes them today and have changed since launch.
- Forum feedback comes from enthusiast boards (CivFanatics, Steam, Apolyton); no Reddit threads were retrieved.
- A weak scripted AI makes Hegemony fire early in the human's favour; that is acceptable, but raise m if playtests end before 0.5T.

## 5. Sources

Civilization Wiki (wikitext via https://civilization.fandom.com/api.php):

- https://civilization.fandom.com/wiki/Victory_(Civ5), /Victory_(Civ6), /Victory_(Civ4), /Victory_(Civ7), /Science_victory_(Civ5), /Domination_victory_(Civ5), /Tourism_(Civ5)
- /Speed_(Civ6), /Speed_(Civ4), /Difficulty_level_(Civ5), /Difficulty_level_(Civ6)
- /Barbarian_(Civ5), /Encampment_(Civ5), /Barbarian_(Civ6), /Barbarian_(Civ4), /Independent_Power_(Civ7)
- /Ancient_Ruins_(Civ5), /Tribal_Village_(Civ6), /Tribal_Village_(Civ4), /Discovery_(Civ7)
- /Diplomacy_(Civ5), /Diplomacy_(Civ6), /Warmongering_(Civ5), /Warmongering_(Civ6), /Grievances_(Civ6), /War_weariness_(Civ6), /Emergency_(Civ6), /Crisis_(Civ7)
- /List_of_wonders_in_Civ5, /List_of_wonders_in_Civ6, /Wonder_(Civ6), /Wonder_(Civ7), /Apollo_Program_(Civ5), /SS_Booster_(Civ5), /Utopia_Project_(Civ5), /Launch_Earth_Satellite_(Civ6), /Launch_Moon_Landing_(Civ6), /Launch_Mars_Reactor_(Civ6), /Exoplanet_Expedition_(Civ6)
- /Natural_wonder_(Civ6), /List_of_natural_wonders_in_Civ5, /City-state_(Civ5)

Open-source code (https://raw.githubusercontent.com/yairm210/Unciv/master/ and https://raw.githubusercontent.com/freeciv/freeciv/main/):

- Unciv: `android/assets/jsons/Civ V - Gods & Kings/` Ruins.json, Difficulties.json, Speeds.json, VictoryTypes.json, Buildings.json; `core/src/com/unciv/logic/automation/civilization/` BarbarianManager.kt, BarbarianEncampment.kt; `logic/civilization/Civilization.kt`; `logic/civilization/managers/` RuinsManager.kt, TechManager.kt; `logic/civilization/diplomacy/` DiplomacyManager.kt, DiplomacyTurnManager.kt, DeclareWar.kt; `logic/city/managers/CityConquestFunctions.kt`; `models/ModConstants.kt`; `logic/map/MapSize.kt`
- Freeciv: `common/game.h`, `data/default/default.lua`

Forums and articles:

- https://forums.civfanatics.com/threads/should-the-score-victory-trigger-if-a-player-massively-exceeds-all-other-players.630789/
- https://forums.civfanatics.com/threads/grinding-out-the-win.667370
- https://forums.civfanatics.com/threads/how-would-you-solve-the-snowballing-endgame-problem.672991/
- https://forums.civfanatics.com/threads/can-someone-explain-the-culture-victory-once-and-for-all.601909/
- https://forums.civfanatics.com/threads/whatever-else-happens-we-need-to-talk-about-unintentional-diplomatic-victory-udv.669737
- https://forums.civfanatics.com/threads/wake-me-up-when-they-fix-the-barbarians.613747/
- https://forums.civfanatics.com/threads/civ6-overrandomization.675261/
- https://forums.civfanatics.com/threads/a-moderate-warmonger-penalty-is-16.601012/
- https://forums.civfanatics.com/threads/wonder-50-return.626214
- https://forums.civfanatics.com/threads/what-is-your-fastest-science-victory.615653
- https://forums.civfanatics.com/threads/online-speed-victory-turn.631959
- https://forums.civfanatics.com/threads/new-version-3-0-4-november-29-2022.680599/ (Vox Populi 3.0)
- https://steamcommunity.com/app/289070/discussions/0/1621724915800759721
- https://apolyton.net/forum/civilization-iv/civilization-iv-general/215189-goody-huts
- https://gamedeveloper.com/design/firaxis-big-swing-with-civilization-vii-convincing-players-to-actually-finish-their-games
- https://franklantz.substack.com/p/ai-games-and-civilization

Not reachable: strategywiki.org (403), civ6bbg.com changelog (DNS failure), so no Better Balanced Game rationale is included.
