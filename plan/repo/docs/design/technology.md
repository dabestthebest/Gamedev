# Technology (TECH)

The 40-technology tree, its costs, unlocks and eurekas, and the rules for researching it. Content IDs are defined in `content-registry.md`. The tables of this document, the registry's tech rows and every tech home are checked against each other and against canonical-rulings.md by `plan/research/_work/spec/spine-check/check.py`, which parses both documents (section 11).

## 1. Purpose and player experience

Technology is the spine of the 200-turn game: it opens every unit, building, district and wonder, moves each civilization through the six eras, and its last tech, Rocketry, opens the science victory. The tree should:

- **Read at a glance.** 13 drawing columns in six era bands, at most two prerequisites per tech, and no crossing lines. This answers the complaint that the Civ VI tree is hard to read and full of illogical links (`tech-pacing.md`, player feedback).
- **Resist beelining.** Every tech except Rocketry leads somewhere, and Rocketry depends on all 39 others, so "the Moon without mining" cannot happen (tech-pacing.md feedback). Military, economy, culture and sea lines still give real order choices inside each era.
- **Keep production in step with research.** About 4 turns per tech for a science leader and 5 for others (decision 10), with costs calibrated on the economy check's simulation over 10 tile layouts so that eras last 22 to 30 turns after an Ancient era of 40 to 45 (canonical ruling A17). This answers the most common Civ VI pacing complaint: eras that outrun production, so units are obsolete before use.
- **Make the map matter without rote chores.** Eurekas cut 30% of a tech's cost, not 40 to 50%, and most triggers have two alternatives so that no map blocks a eureka outright ("dumb, rote tasks", "the 50% boost is so powerful", civ6-extras.md feedback).
- **Help whoever falls behind,** through a mild catch-up discount instead of tech trading ("rampant tech merry go round", tech-pacing.md).

## 2. Rules

### 2.1 The tree

- **TECH-010** The game has exactly the 40 technologies of the data table (section 3.2). Each has an ID, an era, a drawing column and row, at most two prerequisites, a base cost and an unlock list. `tech.future_tech` (TECH-700) is a repeatable extra and is not one of the 40.
- **TECH-020** A tech's era and base cost follow from its column (table 3.1): column 1 costs `TECH_COST_COL1`, column 2 `TECH_COST_COL2`, columns 3 and 4 `TECH_COST_CLASSICAL`, 5 and 6 `TECH_COST_MEDIEVAL`, 7 and 8 `TECH_COST_RENAISSANCE`, 9 and 10 `TECH_COST_INDUSTRIAL`, 11 to 13 `TECH_COST_MODERN`. Columns 1 and 2 are Ancient, 3 and 4 Classical, 5 and 6 Medieval, 7 and 8 Renaissance, 9 and 10 Industrial, 11 to 13 Modern.
- **TECH-030** Prerequisites are AND: a tech can be researched only when all its prerequisites are known. Every prerequisite lies in an earlier column. Column-1 techs have none.
- **TECH-040** A civilization knows a tech from the moment the tech completes (TECH-350) until the end of the game. Techs are never lost, traded, stolen or gifted; the only ways to gain research other than science are the eurekas, free techs and fallbacks of this document.
- **TECH-050** `tech.rocketry` depends, directly or through prerequisites, on all 39 other techs. A civilization that knows Rocketry therefore knows the whole tree ("tree complete").

### 2.2 Choosing research

- **TECH-100** A tech is **available** to a civilization when the civilization does not know it and knows all its prerequisites. When the civilization knows all 40 techs, `tech.future_tech` is available instead (TECH-700).
- **TECH-110** Each civilization has one ordered **research queue** (state field `queue`, architecture.md 3.6): techs it does not know, of which `queue[0]` is the **current research**; an empty queue means no current research. The only research command is `SetResearch {queue}` (architecture.md 3.9). It is valid when every entry is a tech the civilization does not know, no entry appears twice, and every prerequisite of every entry is known or appears earlier in the list, so that `queue[0]` is available (TECH-100). It replaces the whole queue; `SetResearch {queue: []}` empties it. While the tree is complete, the only valid queue is `[tech.future_tech]` (TECH-720).
- **TECH-120** The selector `researchPath(civ, target)` (rules/tech `selectors.ts`) returns the target and every prerequisite of the target, direct or indirect, that the civilization does not know, sorted by column and then by row; the list always satisfies TECH-110. The tech tree screen sends `SetResearch {queue: researchPath(civ, target)}` when a tech is clicked, `SetResearch {queue: queue + (researchPath(civ, target) minus the techs already queued)}` on Shift+click, and `SetResearch {queue: [queue[0]]}` for "Clear queue". The AI builds its queue with the same selector (ai.md).
- **TECH-130** Whenever a tech becomes known by any means, every queue entry the civilization now knows is removed and the order of the rest is kept. The remaining list still satisfies TECH-110, so the new `queue[0]` is available. If the queue becomes empty, there is no current research, except that a civilization whose tree is now complete gets the queue `[tech.future_tech]` at once (TECH-720).
- **TECH-140** Switching research (any `SetResearch` that changes `queue[0]`) costs nothing. Progress stays stored on each tech for the rest of the game and counts again when that tech is resumed.
- **TECH-150** A human civilization with an empty queue while any tech is available cannot end its turn normally: the `chooseResearch` end-turn blocker (architecture.md Table 3.11b, ui-ux.md). AI civilizations choose research by `ai.md`.

### 2.3 Cost

- **TECH-200** The effective cost of a tech for a civilization, in tenths of science, is

  `effectiveCost = floor(baseCost10 x (100 - e) x n / (100 x n + CATCHUP_PERCENT x k))`

  where `baseCost10` is the base cost in tenths, `e` is the eureka percentage locked on that tech for this civilization (0 without a eureka, TECH-410), `n` is the number of living major civilizations including this one, and `k` is the number of living major civilizations other than this one that this civilization has met and that know the tech. Example: Currency (900 tenths), no eureka, 4 living civilizations, 2 of them met and knowing it: `floor(900 x 100 x 4 / 460) = 782` tenths (78.2 science).
- **TECH-210** "Met" is the diplomatic contact flag of diplomacy.md. Eliminated civilizations, city-states, Free Cities and barbarians never count in `n` or `k`. The effective cost is recomputed every time it is read; it changes during a game only through `e`, `n` and `k`.
- **TECH-220** There is no per-city, map-size or difficulty multiplier on tech cost. Difficulty changes AI science yield (victory-flow.md, canonical ruling B5), not cost.

### 2.4 Science, progress and completion

- **TECH-300** A civilization's science per turn `S` (tenths) is the total of its science `Breakdown` (cities.md and the documents that add science), floored at 0. It is computed once per round, in round step 7 `research` (architecture.md Table 3.11: after `production`, before `culture`), from the round's yields after the gold step has taken any treasury shortfall from science. The state field `lastScience` stores the value for use between research steps; it is 0 before the civilization's first research step.
- **TECH-310** In the research step each civilization, in civilization-id order, does exactly this:
  1. If the queue is empty and the tree is complete, the queue becomes `[tech.future_tech]` (TECH-720). If the queue is still empty, add `S` to the civilization's **bank** (state field `overflow`, architecture.md 3.6) and stop.
  2. `gain = floor(S x (100 + researchBonus) / 100) + bank`; set the bank to 0. `researchBonus` is the sum of the percentage bonuses that apply to the current research (TECH-320).
  3. Add `gain` to the progress of the current research.
  4. If progress is at least the effective cost, the tech completes (TECH-350) with `excess = progress - effectiveCost`, and the bank becomes `min(excess, max(OVERFLOW_TURNS x S, effectiveCost))`. The new `queue[0]` (TECH-130) receives the bank in the next research step, not in this one: science completes at most one tech per civilization per turn.

  Science grants (`EffectGranted` of grant kind `science`, great-people.md table 3.6) are applied by this system when they arrive, outside the research step: without `amount`, GP-730 sizes the grant, which is added to the bank and emits `ResearchGranted {civ, amount, cause: 'greatPerson'}`; with `amount` (districts-buildings-wonders.md DIST-650's science pillage loot), `amount` is added unchanged to the bank and no `ResearchGranted` is emitted, since `Pillaged` reports the loot.
- **TECH-320** The only `researchBonus` in version 1 is alliance level 3: +10 while researching a tech that a level-3 ally knows (diplomacy.md owns the value). It applies to `S` only, never to the bank, eurekas or free techs.
- **TECH-330** Whenever a tech completes through a eureka (TECH-420) or a free tech (TECH-600), its excess goes to the bank capped at `max(OVERFLOW_TURNS x lastScience, effectiveCost)`, using the effective cost at the moment of completion.
- **TECH-340** The bank has no cap while it only accumulates; caps apply only at completion (TECH-310 step 4, TECH-330). The bank belongs to the civilization, not to a tech, and follows the current research when research is switched.
- **TECH-350** When one of the 40 techs completes: the civilization knows it; its progress record is deleted; the event `TechResearched {civ, tech, cause}` is emitted (architecture.md 3.10), where `cause` is `research` (science, TECH-310), `eureka` (TECH-420) or `free` (TECH-600); if no other tech the civilization knows belongs to the tech's era, `CivEraEntered {civ, era}` is emitted next; the unlocks of TECH-500 apply; then TECH-130 runs. If the tech is `tech.rocketry`, the event `TreeCompleted {civ}` is also emitted (victory-flow.md). Future Tech completions follow TECH-710 instead.
- **TECH-360** When several techs complete for one civilization at the same moment (for example Great Library eurekas, TECH-450), they complete one by one in column-then-row order.

### 2.5 Eurekas

- **TECH-400** Every tech except `tech.pottery`, `tech.mining` and `tech.animal_husbandry` has one eureka with the trigger given in table 3.4. `tech.future_tech` has none.
- **TECH-410** When a eureka triggers for a civilization and a tech, and the civilization neither knows the tech nor already has a eureka on it, the tech becomes **boosted** with percentage `e = min(EUREKA_PERCENT + bonus, EUREKA_PERCENT_MAX)`, where `bonus` is the sum of the `pct` parameters of the civilization's active `eureka.pct` effects at that moment, collected with `collectEffects` for the civilization (architecture.md ARCH-460; scope `civ`). The tech system never tests for a dedication, age or policy by ID. In version 1 the sources are exactly: Free Inquiry's golden effect, `+FREE_INQUIRY_EUREKA_BONUS` while the civilization is in a Golden age with Free Inquiry as its dedication or in a Heroic age with Free Inquiry as one of its two dedications (eras-ages.md ERA-410, ERA-560; supplied by the `eras` effect provider, source kind `dedication`, ERA-420); and the Rationalism policy Scientific Revolution, `+10` once adopted (culture-policies.md table 3.3, kind defined in its table 3.6). `e` is locked at that moment and never changes; it is stored per tech in the state field `boosted` (tech to percentage). The event `EurekaTriggered {civ, tech, cause}` is emitted (architecture.md 3.10), with `cause` `trigger` for a table 3.4 predicate and the cause TECH-450 names for the other sources; notifications read the percentage from `boosted`. A eureka for a tech the civilization knows or has already boosted has no effect and emits nothing.
- **TECH-420** A eureka can trigger for any tech the civilization does not know, whether or not its prerequisites are known and whether or not it is the current research. If, after the boost, the tech's stored progress is at least its effective cost, the tech completes at once with cause `eureka` (TECH-330).
- **TECH-430** Trigger predicates (table 3.5) are evaluated for a civilization immediately after each event in the "Evaluated after" column of table 3.4 that concerns that civilization, and after every `CityTransferred` event (capture, liberation, a Free City joining) for its new owner `to`, in column-then-row order of the techs. Counting rules:
  - **"Own N X"** counts the X the civilization owns at that moment. Pillaged improvements, pillaged districts and damaged units count. Units count wherever they stand, embarked included.
  - Unique items count as the item they replace: `dist.seowon` as a Campus, `dist.acropolis` as a Theater Square, `dist.royal_navy_dockyard` as a Harbor, `bld.madrasa` as a University, `unit.legion` as a melee unit, `unit.eagle_warrior` as a melee unit.
  - **Kill counters** are cumulative from turn 1 and stored per civilization as `state.stats` counters (architecture.md ARCH-330), written by the combat system and documented in units-combat.md: `combat.kills_total` (`kills{any}`), `combat.kills_barbarian` (`kills{victim=barbarian}`), `combat.kills_by_melee` (`kills{killer=uclass.melee}`), `combat.kills_by_heavy_cavalry` (`kills{killer=uclass.heavy_cavalry}`) and `combat.kills_of_cavalry_by_anti_cavalry` (`kills{killer=uclass.anti_cavalry,victim=cavalry}`). A kill is an enemy unit destroyed in combat in which one of the civilization's units was the attacker or the defender. City and Encampment strikes, captured civilians and disbanded units do not count. Barbarian units are owned by `faction.barbarian`; Free City units count as enemy units but not as barbarians.
  - "Light or heavy cavalry" means `uclass.light_cavalry` or `uclass.heavy_cavalry`; "naval units" means `uclass.naval_melee` or `uclass.naval_ranged`.
- **TECH-440** For the Navigation eureka, a **continent** is a landmass of map generation (map.md) with at least `EUREKA_CONTINENT_MIN_TILES` land tiles. "Reveal a tile of a second continent" is true when the civilization has revealed at least one land tile on each of two different continents.
- **TECH-450** Eurekas also come from these sources, each emitting `EurekaTriggered` with the cause given in brackets:
  - **Tribal village** (`village`) "research" reward (world.md, canonical ruling B7): one random eureka (TECH-460) with pool era span `RANDOM_EUREKA_ERA_SPAN`.
  - **Great Scientist** (`greatPerson`) activations (great-people.md): the named tech, or a random eureka from the pool great-people.md names. If the named tech is known or already boosted, or the pool is empty, the fallback of TECH-470 applies instead.
  - **Alliance level 2** (`alliance`; diplomacy.md owns the 20-turn timing): one random eureka from the techs the ally knows. If that pool is empty, nothing happens.
  - **Great Library** (`wonder`; `won.great_library`, on completion): a eureka on every Ancient and Classical tech with a eureka that its owner does not know and has not boosted, applied in column-then-row order (TECH-360).
- **TECH-460** A random eureka draws from the pool of techs that have a eureka, that the civilization does not know and has not boosted, and whose era is the civilization's era (eras-ages.md) or up to `RANDOM_EUREKA_ERA_SPAN` eras later (or the pool the source names). The pool is sorted by column, then row, and the tech at index `rng.int(0, poolSize - 1)` is boosted. The generator comes from the source (architecture.md ARCH-610, Table 3.12), one draw per random eureka and none when the pool is empty:
  - **Tribal village:** a fresh keyed generator `rngFor(seed, 'village', tile, 'eureka')`, `tile` being the village's tile (world.md WORLD-550); it is never stored.
  - **Great Scientist:** the stored `greatPeople` stream (great-people.md GP-770).
  - **Alliance level 2:** the stored `general` stream (diplomacy.md DIP-570), one draw per ally that receives a eureka, in the order DIP-570 gives them.

  An empty pool gives the source's fallback.
- **TECH-470** The eureka fallback adds `floor(baseCost10 x EUREKA_FALLBACK_PERCENT / 100)` to the bank, where `baseCost10` is the lowest base cost among the techs the civilization does not know (the next Future Tech cost when the tree is complete). The event `ResearchGranted {civ, amount, cause}` is emitted, with `cause` `greatPerson`, `free` or the source that fell back.

### 2.6 Unlocks

- **TECH-500** When a tech completes, every item in its unlock list (table 3.2) becomes available to the civilization at once. Availability still obeys the item's own rules in its owning document (required district or building, strategic resource slots, placement, the unique-item rule REG-110).
- **TECH-510** A strategic resource in an unlock list (`res.*`) becomes visible to the civilization on every tile, and its yield and supply count for that civilization only from then on. Before that, the tile behaves for that civilization as if it had no resource.
- **TECH-520** An improvement upgrade (`abl.*_upgrade`) applies to every improvement of that type the civilization owns, now and later, from the next yield computation.
- **TECH-530** A movement or terrain ability (`abl.embark_*`, `abl.ocean`) applies to every unit of the civilization, including units already embarked, from their next move. Diplomatic permissions (`abl.open_borders`, `abl.joint_war`, `abl.defensive_pact`, `abl.alliance`) apply as diplomacy.md specifies; when diplomacy.md requires both parties to have the permission, each must know the tech.
- **TECH-540** Unit obsolescence (a unit cannot be built once its successor is buildable) is owned by units-combat.md (canonical ruling B10).
- **TECH-550** Content that unlocks by era instead of by tech is listed in table 3.7. Its era test is the civilization's era, read through `civEra` (eras-ages.md ERA-020, ERA-040; TECH-800); the owning documents specify the effects.
- **TECH-560** The space-launch components (`proj.launch_booster`, `proj.launch_guidance`, `proj.launch_capsule`) are unlocked by `tech.rocketry`, which implies the whole tree (TECH-050). The rest of the science victory is owned by victory-flow.md (canonical ruling A13).

### 2.7 Free technologies

- **TECH-600** A free tech (a `freeTech` grant gives as many as its count, culture-policies.md table 3.6; in version 1 the only source is the Rationalism finisher, one on adoption, culture-policies.md table 3.2; no wonder grants one, districts-buildings-wonders.md section 6) completes the civilization's current research; if the queue is empty, it completes the available tech with the lowest base cost, ties broken by column and then row. The tech completes with cause `free`. Any progress already stored on it counts as excess and goes to the bank under TECH-330. A free tech never targets `tech.future_tech`; if the tree is complete, it gives the TECH-470 fallback instead.

### 2.8 Future Tech

- **TECH-700** Once a civilization knows all 40 techs, `tech.future_tech` is available and repeatable. Its cost in tenths is `floor(FUTURE_TECH_BASE_COST x 10 x (100 + FUTURE_TECH_STEP_PERCENT x r) / 100)`, where `r` is the number of Future Techs the civilization has completed: 1,110, 1,221, 1,332, 1,443 science and so on.
- **TECH-710** Future Tech has no eureka and no catch-up discount and unlocks nothing. Each completion adds 1 to the civilization's `futureTechs` count, which victory-flow.md uses for the score display only, and emits `FutureTechResearched {civ, count}` (count = the new `futureTechs`) instead of `TechResearched`. The progress record restarts at 0 and the next repeat costs the next TECH-700 value.
- **TECH-720** While the tree is complete, the queue is always `[tech.future_tech]`; it cannot be cleared or changed.

### 2.9 Eras

- **TECH-800** Each tech belongs to the era of its column (TECH-020); table 3.2 lists it. The civilization's era is owned by the tech system and read through the `civEra` selector (eras-ages.md ERA-020, architecture.md Table 3.1b; section 2.10); eras-ages.md defines how it follows from the known techs. The world era and everything that depends on either era are owned by eras-ages.md. TECH supplies the techs' eras, the `civEra` selector and the `CivEraEntered` event (TECH-350).

### 2.10 Majority-known techs (shared selectors)

The tech system's `src/rules/tech/selectors.ts` exports `researchPath` (TECH-120), `civEra` (eras-ages.md ERA-020) and the two selectors below. The world (barbarians), loyalty (Free Cities), city-states and units systems read them, because architecture.md ARCH-100 forbids those systems importing each other. None of them recomputes the test.

- **TECH-900** `isHalfKnown(state, tech)` is true when `2 x k >= n`, where `n` is the number of living major civilizations and `k` the number of them that know `tech`. Eliminated civilizations, city-states, Free Cities and barbarians never count in `n` or `k`. It is recomputed whenever it is read. `2 x k >= n` is the same test as `k >= ceil(n / 2)`. Readers: world.md WORLD-030 (barbarian-known techs) and units-combat.md UNIT-320 (barbarian ships enter Ocean while `tech.navigation` is half-known), city-states.md CS-020 (what a city-state knows), loyalty.md LOY-520 and units-combat.md UNIT-640 (Free City and city-state unit types and city strength), and units-combat.md UNIT-650 and UNIT-730 (Urban Defenses of city-state and Free City cities: their owner knows Steel while `isHalfKnown(state, tech.steel)` is true).
- **TECH-910** `bestUnitKnownByHalf(state, role)` returns the best unit type of a role whose unlocking tech satisfies TECH-900, or `null` when no type of the role qualifies. It works as follows:
  - **Roles:** `melee` covers `uclass.melee` and `uclass.anti_cavalry`; `ranged` covers `uclass.ranged`; `naval` covers `uclass.naval_melee`.
  - **Candidates:** every unit type of the role's classes in the registry (content-registry.md) whose unlock is a tech in table 3.2 for which `isHalfKnown` is true, plus every type whose unlock is `start`. Unique units (REG-110) are excluded, so `unit.legion` and `unit.eagle_warrior` are never returned. Strategic resources, resource slots and obsolescence (TECH-540) are ignored.
  - **Order:** highest base combat strength, except that the `ranged` role uses ranged strength. Ties go to `uclass.melee` before `uclass.anti_cavalry`, then to the type listed first in the registry.
  - **Result:** the first candidate in that order. `melee` is never `null` because `unit.warrior` is a `start` type. `ranged` and `naval` are `null` until Archery or Sailing respectively is half-known.

  Readers: world.md WORLD-240 (barbarian unit type, all three roles; world.md table 3.1 lists each role's types in this order), loyalty.md LOY-520 (the Free City defender is the `melee` result), units-combat.md UNIT-640 (the `B` term of a city-state or Free City City Center is the base combat strength of the `melee` result) and units-combat.md UNIT-670 (a city-state or Free City strike uses the RS of the `ranged` result, at least `CITY_STRIKE_MIN_RS`; `CITY_STRIKE_MIN_RS` alone while it is null).

## 3. Data tables

### 3.1 Columns and eras

| Column | Era | Techs | Base cost (science) | Science in column |
|---|---|---|---|---|
| 1 | Ancient | 5 | 16 | 80 |
| 2 | Ancient | 5 | 40 | 200 |
| 3 | Classical | 5 | 90 | 450 |
| 4 | Classical | 1 | 90 | 90 |
| 5 | Medieval | 4 | 190 | 760 |
| 6 | Medieval | 2 | 190 | 380 |
| 7 | Renaissance | 4 | 355 | 1,420 |
| 8 | Renaissance | 2 | 355 | 710 |
| 9 | Industrial | 4 | 675 | 2,700 |
| 10 | Industrial | 2 | 675 | 1,350 |
| 11 | Modern | 3 | 925 | 2,775 |
| 12 | Modern | 2 | 925 | 1,850 |
| 13 | Modern | 1 | 925 | 925 |

Per era: Ancient 280, Classical 540, Medieval 1,140, Renaissance 2,130, Industrial 4,050, Modern 5,550; total 13,690 science nominal (canonical ruling A11's tree shape, with the Classical to Industrial costs recalibrated over 10 tile layouts: section 11). An era's techs all cost the same. Its first column holds the techs whose prerequisites all belong to earlier eras; its later column or columns hold the techs with at least one prerequisite of the same era (canonical rulings section C: Industrialization before Steam Power, Steel before Combustion; TECH-510's reveal order adds Industrialization before Rifling, so that Coal is visible before Steel unlocks the Battleship).

### 3.2 The 40 technologies

Rows run from 1 (top) to 7 (bottom). "Unlocks" lists content IDs from `content-registry.md`.

| ID | Name | Era | Col | Row | Prerequisites | Cost | Unlocks |
|---|---|---|---|---|---|---|---|
| `tech.sailing` | Sailing | Ancient | 1 | 1 | none | 16 | `unit.galley`, `imp.fishing_boats`, `abl.embark_civilian` |
| `tech.astrology` | Astrology | Ancient | 1 | 2 | none | 16 | `dist.holy_site`, `bld.shrine`, `won.stonehenge` |
| `tech.pottery` | Pottery | Ancient | 1 | 3 | none | 16 | `bld.granary`, `imp.plantation`, `won.hanging_gardens`, `abl.remove_marsh` |
| `tech.mining` | Mining | Ancient | 1 | 4 | none | 16 | `imp.mine`, `imp.quarry`, `abl.remove_woods` |
| `tech.animal_husbandry` | Animal Husbandry | Ancient | 1 | 6 | none | 16 | `imp.pasture`, `imp.camp`, `res.horses` |
| `tech.writing` | Writing | Ancient | 2 | 3 | `tech.pottery`, `tech.astrology` | 40 | `dist.campus`, `bld.library`, `dist.seowon`, `abl.open_borders` |
| `tech.masonry` | Masonry | Ancient | 2 | 4 | `tech.mining` | 40 | `bld.ancient_walls`, `won.pyramids` |
| `tech.bronze_working` | Bronze Working | Ancient | 2 | 5 | `tech.mining` | 40 | `unit.spearman`, `dist.encampment`, `bld.barracks`, `res.iron`, `abl.remove_rainforest` |
| `tech.archery` | Archery | Ancient | 2 | 6 | `tech.animal_husbandry` | 40 | `unit.archer` |
| `tech.the_wheel` | The Wheel | Ancient | 2 | 7 | `tech.animal_husbandry` | 40 | `unit.heavy_chariot`, `unit.trader`, `abl.trade_capacity`, `abl.build_road` |
| `tech.currency` | Currency | Classical | 3 | 1 | `tech.writing`, `tech.sailing` | 90 | `dist.commercial_hub`, `bld.market`, `won.machu_picchu`, `abl.joint_war` |
| `tech.drama_poetry` | Drama and Poetry | Classical | 3 | 2 | `tech.writing` | 90 | `dist.theater_square`, `bld.amphitheater`, `dist.acropolis`, `bld.temple`, `won.oracle` |
| `tech.mathematics` | Mathematics | Classical | 3 | 3 | `tech.writing`, `tech.masonry` | 90 | `unit.catapult`, `dist.aqueduct`, `won.great_library` |
| `tech.iron_working` | Iron Working | Classical | 3 | 5 | `tech.bronze_working` | 90 | `unit.swordsman`, `unit.legion`, `imp.lumber_mill`, `won.terracotta_army` |
| `tech.horseback_riding` | Horseback Riding | Classical | 3 | 7 | `tech.the_wheel`, `tech.archery` | 90 | `unit.horseman`, `dist.entertainment_complex`, `bld.arena`, `won.colosseum` |
| `tech.shipbuilding` | Shipbuilding | Classical | 4 | 1 | `tech.currency` | 90 | `unit.quadrireme`, `dist.harbor`, `bld.lighthouse`, `dist.royal_navy_dockyard`, `won.colossus`, `abl.embark_land`, `abl.sea_trade` |
| `tech.theology` | Theology | Medieval | 5 | 2 | `tech.drama_poetry` | 190 | `won.angkor_wat` |
| `tech.apprenticeship` | Apprenticeship | Medieval | 5 | 3 | `tech.mathematics`, `tech.iron_working` | 190 | `unit.man_at_arms`, `dist.industrial_zone`, `bld.workshop`, `abl.mine_upgrade_1` |
| `tech.machinery` | Machinery | Medieval | 5 | 4 | `tech.iron_working` | 190 | `unit.crossbowman`, `unit.trebuchet`, `bld.armory`, `imp.fort`, `res.niter` |
| `tech.chivalry` | Chivalry | Medieval | 5 | 5 | `tech.horseback_riding`, `tech.iron_working` | 190 | `unit.knight`, `unit.courser`, `abl.defensive_pact`, `abl.pasture_upgrade` |
| `tech.education` | Education | Medieval | 6 | 3 | `tech.theology`, `tech.apprenticeship` | 190 | `bld.university`, `bld.madrasa`, `abl.alliance`, `abl.farm_upgrade` |
| `tech.castles` | Castles | Medieval | 6 | 5 | `tech.machinery`, `tech.chivalry` | 190 | `unit.pikeman`, `bld.medieval_walls`, `won.alhambra` |
| `tech.printing_press` | Printing Press | Renaissance | 7 | 2 | `tech.theology`, `tech.education` | 355 | `bld.art_museum`, `won.forbidden_city` |
| `tech.banking` | Banking | Renaissance | 7 | 4 | `tech.education`, `tech.apprenticeship` | 355 | `bld.bank` |
| `tech.gunpowder` | Gunpowder | Renaissance | 7 | 5 | `tech.machinery`, `tech.castles` | 355 | `unit.musketman`, `abl.quarry_upgrade` |
| `tech.metallurgy` | Metallurgy | Renaissance | 7 | 6 | `tech.castles`, `tech.chivalry` | 355 | `unit.pike_and_shot`, `unit.bombard`, `bld.renaissance_walls` |
| `tech.navigation` | Navigation | Renaissance | 8 | 1 | `tech.shipbuilding`, `tech.printing_press` | 355 | `unit.caravel`, `unit.frigate`, `abl.ocean`, `abl.embark_move_3`, `abl.fishing_boats_upgrade` |
| `tech.mass_production` | Mass Production | Renaissance | 8 | 3 | `tech.banking`, `tech.printing_press` | 355 | `bld.shipyard`, `won.venetian_arsenal` |
| `tech.scientific_theory` | Scientific Theory | Industrial | 9 | 2 | `tech.printing_press`, `tech.navigation` | 675 | `won.oxford_university`, `bld.zoo`, `abl.plantation_upgrade` |
| `tech.industrialization` | Industrialization | Industrial | 9 | 3 | `tech.mass_production`, `tech.banking` | 675 | `bld.factory`, `bld.sewer`, `won.ruhr_valley`, `res.coal`, `abl.mine_upgrade_2` |
| `tech.ballistics` | Ballistics | Industrial | 9 | 5 | `tech.gunpowder`, `tech.metallurgy` | 675 | `unit.field_cannon`, `unit.artillery` |
| `tech.military_science` | Military Science | Industrial | 9 | 6 | `tech.metallurgy` | 675 | `unit.cavalry`, `unit.cuirassier`, `bld.military_academy` |
| `tech.steam_power` | Steam Power | Industrial | 10 | 2 | `tech.industrialization`, `tech.scientific_theory` | 675 | `unit.ironclad`, `bld.stock_exchange`, `won.big_ben`, `abl.embark_move_4` |
| `tech.rifling` | Rifling | Industrial | 10 | 4 | `tech.gunpowder`, `tech.industrialization` | 675 | `unit.line_infantry` |
| `tech.electricity` | Electricity | Modern | 11 | 1 | `tech.steam_power`, `tech.scientific_theory` | 925 | `bld.power_plant`, `bld.broadcast_center`, `bld.seaport`, `won.broadway` |
| `tech.steel` | Steel | Modern | 11 | 5 | `tech.rifling`, `tech.ballistics` | 925 | `unit.battleship`, `res.oil`, `imp.oil_well`, `abl.urban_defenses`, `abl.lumber_mill_upgrade`, `bld.stadium`, `won.estadio_do_maracana` |
| `tech.replaceable_parts` | Replaceable Parts | Modern | 11 | 6 | `tech.military_science` | 925 | `unit.infantry`, `unit.machine_gun` |
| `tech.chemistry` | Chemistry | Modern | 12 | 2 | `tech.electricity`, `tech.industrialization` | 925 | `unit.at_crew`, `bld.research_lab` |
| `tech.combustion` | Combustion | Modern | 12 | 5 | `tech.steel`, `tech.replaceable_parts` | 925 | `unit.tank`, `unit.destroyer`, `imp.offshore_platform` |
| `tech.rocketry` | Rocketry | Modern | 13 | 3 | `tech.combustion`, `tech.chemistry` | 925 | `proj.launch_booster`, `proj.launch_guidance`, `proj.launch_capsule` |

### 3.3 The tree drawn by column

Grid (each cell is a tech at its column and row; costs in the header):

```text
Row |   c1 Ancient 16   |   c2 Ancient 40   |  c3 Classical 90  |  c4 Classical 90  |  c5 Medieval 190  |  c6 Medieval 190  |c7 Renaissance 355 |c8 Renaissance 355 | c9 Industrial 675 |c10 Industrial 675 |  c11 Modern 925   |  c12 Modern 925   |  c13 Modern 925   |
-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------
 1  |      Sailing      |                   |     Currency      |   Shipbuilding    |                   |                   |                   |    Navigation     |                   |                   |    Electricity    |                   |                   |
 2  |     Astrology     |                   | Drama and Poetry  |                   |     Theology      |                   |  Printing Press   |                   | Scientific Theory |    Steam Power    |                   |     Chemistry     |                   |
 3  |      Pottery      |      Writing      |    Mathematics    |                   |  Apprenticeship   |     Education     |                   |  Mass Production  | Industrialization |                   |                   |                   |     Rocketry      |
 4  |      Mining       |      Masonry      |                   |                   |     Machinery     |                   |      Banking      |                   |                   |      Rifling      |                   |                   |                   |
 5  |                   |  Bronze Working   |   Iron Working    |                   |     Chivalry      |      Castles      |     Gunpowder     |                   |    Ballistics     |                   |       Steel       |    Combustion     |                   |
 6  | Animal Husbandry  |      Archery      |                   |                   |                   |                   |    Metallurgy     |                   | Military Science  |                   | Replaceable Parts |                   |                   |
 7  |                   |     The Wheel     | Horseback Riding  |                   |                   |                   |                   |                   |                   |                   |                   |                   |                   |
```

Prerequisite lines (straight segments between cell centres; the verification script confirms that no two lines cross and no line passes through another tech's cell):

```mermaid
flowchart LR
  subgraph col1["Column 1: Ancient, 16"]
    direction TB
    sailing["Sailing"]
    astrology["Astrology"]
    pottery["Pottery"]
    mining["Mining"]
    animal_husbandry["Animal Husbandry"]
  end
  subgraph col2["Column 2: Ancient, 40"]
    direction TB
    writing["Writing"]
    masonry["Masonry"]
    bronze_working["Bronze Working"]
    archery["Archery"]
    the_wheel["The Wheel"]
  end
  subgraph col3["Column 3: Classical, 90"]
    direction TB
    currency["Currency"]
    drama_poetry["Drama and Poetry"]
    mathematics["Mathematics"]
    iron_working["Iron Working"]
    horseback_riding["Horseback Riding"]
  end
  subgraph col4["Column 4: Classical, 90"]
    direction TB
    shipbuilding["Shipbuilding"]
  end
  subgraph col5["Column 5: Medieval, 190"]
    direction TB
    theology["Theology"]
    apprenticeship["Apprenticeship"]
    machinery["Machinery"]
    chivalry["Chivalry"]
  end
  subgraph col6["Column 6: Medieval, 190"]
    direction TB
    education["Education"]
    castles["Castles"]
  end
  subgraph col7["Column 7: Renaissance, 355"]
    direction TB
    printing_press["Printing Press"]
    banking["Banking"]
    gunpowder["Gunpowder"]
    metallurgy["Metallurgy"]
  end
  subgraph col8["Column 8: Renaissance, 355"]
    direction TB
    navigation["Navigation"]
    mass_production["Mass Production"]
  end
  subgraph col9["Column 9: Industrial, 675"]
    direction TB
    scientific_theory["Scientific Theory"]
    industrialization["Industrialization"]
    ballistics["Ballistics"]
    military_science["Military Science"]
  end
  subgraph col10["Column 10: Industrial, 675"]
    direction TB
    steam_power["Steam Power"]
    rifling["Rifling"]
  end
  subgraph col11["Column 11: Modern, 925"]
    direction TB
    electricity["Electricity"]
    steel["Steel"]
    replaceable_parts["Replaceable Parts"]
  end
  subgraph col12["Column 12: Modern, 925"]
    direction TB
    chemistry["Chemistry"]
    combustion["Combustion"]
  end
  subgraph col13["Column 13: Modern, 925"]
    direction TB
    rocketry["Rocketry"]
  end
  pottery --> writing
  astrology --> writing
  mining --> masonry
  mining --> bronze_working
  animal_husbandry --> archery
  animal_husbandry --> the_wheel
  writing --> currency
  sailing --> currency
  writing --> drama_poetry
  writing --> mathematics
  masonry --> mathematics
  bronze_working --> iron_working
  the_wheel --> horseback_riding
  archery --> horseback_riding
  currency --> shipbuilding
  drama_poetry --> theology
  mathematics --> apprenticeship
  iron_working --> apprenticeship
  iron_working --> machinery
  horseback_riding --> chivalry
  iron_working --> chivalry
  theology --> education
  apprenticeship --> education
  machinery --> castles
  chivalry --> castles
  theology --> printing_press
  education --> printing_press
  education --> banking
  apprenticeship --> banking
  machinery --> gunpowder
  castles --> gunpowder
  castles --> metallurgy
  chivalry --> metallurgy
  shipbuilding --> navigation
  printing_press --> navigation
  banking --> mass_production
  printing_press --> mass_production
  printing_press --> scientific_theory
  navigation --> scientific_theory
  mass_production --> industrialization
  banking --> industrialization
  gunpowder --> ballistics
  metallurgy --> ballistics
  metallurgy --> military_science
  industrialization --> steam_power
  scientific_theory --> steam_power
  gunpowder --> rifling
  industrialization --> rifling
  steam_power --> electricity
  scientific_theory --> electricity
  rifling --> steel
  ballistics --> steel
  military_science --> replaceable_parts
  electricity --> chemistry
  industrialization --> chemistry
  steel --> combustion
  replaceable_parts --> combustion
  combustion --> rocketry
  chemistry --> rocketry
```

### 3.4 Eureka triggers

| Tech | Eureka trigger (TECH-430 counting rules apply) | Hook | Evaluated after |
|---|---|---|---|
| `tech.sailing` | Found a city whose City Center is adjacent to a Coast or Ocean tile (the capital counts). | `found_coastal_city` | CityFounded |
| `tech.astrology` | Discover a natural wonder (any tile of it becomes revealed to you). | `discover_natural_wonder` | NaturalWonderDiscovered |
| `tech.pottery` | none (first-column tech without a eureka, as Civ VI) | none | none |
| `tech.mining` | none (first-column tech without a eureka, as Civ VI) | none | none |
| `tech.animal_husbandry` | none (first-column tech without a eureka, as Civ VI) | none | none |
| `tech.writing` | Meet another major civilization or a city-state. | `meet_civ` | CivsMet, CityStateMet |
| `tech.masonry` | Own a Quarry. | `own_improvement{imp.quarry,1}` | ImprovementBuilt |
| `tech.bronze_working` | Your units have killed 3 barbarian units (cumulative). | `kills{victim=barbarian,3}` | CombatResolved |
| `tech.archery` | One of your units kills an enemy unit (barbarians count). | `kills{any,1}` | CombatResolved |
| `tech.the_wheel` | Own a Mine on a resource tile. | `own_improvement{imp.mine,on_resource,1}` | ImprovementBuilt, TechResearched |
| `tech.currency` | Have an active trade route. | `trade_route_active` | TradeRouteStarted |
| `tech.drama_poetry` | Complete a world wonder, or own 3 Monuments. | `wonder_completed \| own_building{bld.monument,3}` | WonderCompleted, BuildingCompleted |
| `tech.mathematics` | Own completed specialty districts of 3 different types, or own Ancient Walls. | `own_district_types{3} \| own_building{bld.ancient_walls,1}` | DistrictCompleted, BuildingCompleted |
| `tech.iron_working` | Own a Mine on Iron, or your melee-class units have killed 2 units (cumulative). | `own_improvement{imp.mine,res.iron,1} \| kills{killer=uclass.melee,2}` | ImprovementBuilt, CombatResolved, TechResearched |
| `tech.horseback_riding` | Own a Pasture. | `own_improvement{imp.pasture,1}` | ImprovementBuilt |
| `tech.shipbuilding` | Own 2 naval units, or own 2 Fishing Boats. | `own_units{naval,2} \| own_improvement{imp.fishing_boats,2}` | UnitCreated, ImprovementBuilt |
| `tech.theology` | Found a religion, or own 3 Shrines. | `religion_founded \| own_building{bld.shrine,3}` | ReligionFounded, BuildingCompleted |
| `tech.apprenticeship` | Own 3 Mines. | `own_improvement{imp.mine,3}` | ImprovementBuilt |
| `tech.machinery` | Own 3 ranged-class units, or own an Aqueduct. | `own_units{uclass.ranged,3} \| own_district{dist.aqueduct,1}` | UnitCreated, DistrictCompleted |
| `tech.chivalry` | Own 3 light or heavy cavalry units. | `own_units{cavalry,3}` | UnitCreated |
| `tech.education` | Recruit a Great Scientist, or own 3 Libraries. | `great_person{gp.great_scientist} \| own_building{bld.library,3}` | GreatPersonRecruited, BuildingCompleted |
| `tech.castles` | Have adopted 6 social policies, or one of your anti-cavalry units kills a light or heavy cavalry unit. | `policies_adopted{6} \| kills{killer=uclass.anti_cavalry,victim=cavalry,1}` | PolicyAdopted, CombatResolved |
| `tech.printing_press` | Own 2 Universities. | `own_building{bld.university,2}` | BuildingCompleted |
| `tech.banking` | Own 2 Markets. | `own_building{bld.market,2}` | BuildingCompleted |
| `tech.gunpowder` | Own an Armory, or own 2 Encampments. | `own_building{bld.armory,1} \| own_district{dist.encampment,2}` | BuildingCompleted, DistrictCompleted |
| `tech.metallurgy` | Own 2 siege-class units, or have walls of any tier in 3 cities. | `own_units{uclass.siege,2} \| walled_cities{3}` | UnitCreated, BuildingCompleted |
| `tech.navigation` | Reveal a tile of a second continent, or own 2 Harbors. | `continents_revealed{2} \| own_district{dist.harbor,2}` | TilesRevealed, DistrictCompleted |
| `tech.mass_production` | Own a Lumber Mill. | `own_improvement{imp.lumber_mill,1}` | ImprovementBuilt |
| `tech.scientific_theory` | Own 3 Universities. | `own_building{bld.university,3}` | BuildingCompleted |
| `tech.industrialization` | Own 2 Workshops. | `own_building{bld.workshop,2}` | BuildingCompleted |
| `tech.ballistics` | Own 2 Bombards. | `own_units{unit.bombard,2}` | UnitCreated |
| `tech.military_science` | One of your heavy cavalry units kills a unit. | `kills{killer=uclass.heavy_cavalry,1}` | CombatResolved |
| `tech.steam_power` | Own 2 Shipyards. | `own_building{bld.shipyard,2}` | BuildingCompleted |
| `tech.rifling` | Own a Mine on Niter, or own 3 Musketmen. | `own_improvement{imp.mine,res.niter,1} \| own_units{unit.musketman,3}` | ImprovementBuilt, UnitCreated, TechResearched |
| `tech.electricity` | Own 3 Theater Squares, or own 2 Caravels or Frigates (in any mix). | `own_district{dist.theater_square,3} \| own_units{unit.caravel+unit.frigate,2}` | DistrictCompleted, UnitCreated |
| `tech.steel` | Own a Mine on Coal and own an Ironclad. | `own_improvement{imp.mine,res.coal,1} & own_units{unit.ironclad,1}` | ImprovementBuilt, UnitCreated, TechResearched |
| `tech.replaceable_parts` | Own 3 Line Infantry. | `own_units{unit.line_infantry,3}` | UnitCreated |
| `tech.chemistry` | Be in an alliance or a defensive pact with another major civilization. | `pact_or_alliance` | TreatySigned |
| `tech.combustion` | Own an Oil Well, or own 2 Battleships. | `own_improvement{imp.oil_well,1} \| own_units{unit.battleship,2}` | ImprovementBuilt, UnitCreated |
| `tech.rocketry` | Recruit a Modern-era Great Scientist, or own 2 Research Labs. | `great_person{gp.great_scientist,era=modern} \| own_building{bld.research_lab,2}` | GreatPersonRecruited, BuildingCompleted |

`TechResearched` (the evaluated civilization's own, any cause) is listed for the four `own_improvement` predicates with a resource filter: a strategic resource under a Mine the civilization already owns (built while the resource was hidden, or gained with a captured city) becomes visible when its reveal tech completes (TECH-510; tiles-improvements.md section 5), and the Mine then counts with no `ImprovementBuilt`. The reveal techs are Bronze Working (Iron), Machinery (Niter) and Industrialization (Coal).

### 3.5 Trigger predicates (hooks)

A hook is evaluated for one civilization (TECH-430). `|` means either condition; `&` means both.

| Hook | True when |
|---|---|
| `found_coastal_city` | The civilization founds a city whose City Center tile is adjacent to a `ter.coast` or `ter.ocean` tile (a lake does not count). |
| `discover_natural_wonder` | A tile of any natural wonder becomes revealed to the civilization for the first time. |
| `meet_civ` | The civilization meets another major civilization or a city-state. |
| `own_improvement{imp, filter, N}` | The civilization owns at least N improvements of type `imp` on its tiles; filter `on_resource` requires a resource on the tile (visible to the civilization), a `res.*` filter requires that resource; `a+b` means either type. |
| `own_building{bld, N}` | The civilization's cities hold at least N buildings of type `bld`. |
| `own_district{dist, N}` | The civilization owns at least N completed districts of type `dist`. |
| `own_district_types{N}` | The civilization owns completed specialty districts of at least N different types (City Center and Aqueduct are not specialty districts). |
| `own_units{set, N}` | The civilization owns at least N units in the set: a `uclass.*` class, a unit ID, `naval` (both naval classes), `cavalry` (both cavalry classes), or `a+b` (either unit). |
| `kills{filters, N}` | The civilization's kill counter (TECH-430) matching the filters is at least N: `any`, `victim=barbarian`, `killer=<class>`, `victim=cavalry`. |
| `trade_route_active` | The civilization has at least one trade route running (trade.md). |
| `wonder_completed` | The civilization completes a world wonder. |
| `religion_founded` | The civilization founds a religion (religion.md), including Arabia's automatic founding. |
| `great_person{class, era}` | The civilization recruits a great person of the class (any method: points, patronage or a policy), of the given era if one is named. |
| `policies_adopted{N}` | The civilization has adopted at least N social policies, free ones included (culture-policies.md counting). |
| `walled_cities{N}` | At least N of the civilization's cities have walls of any tier standing (`bld.ancient_walls` or later). |
| `continents_revealed{N}` | TECH-440 with N continents. |
| `pact_or_alliance` | The civilization is in a defensive pact or an alliance with another major civilization (diplomacy.md). |

The events in table 3.4 that the predicates listen to are those of architecture.md 3.10: `CityFounded`, `NaturalWonderDiscovered`, `CivsMet` and `CityStateMet` (meeting a major civilization or a city-state), `ImprovementBuilt`, `CombatResolved`, `TradeRouteStarted`, `WonderCompleted`, `BuildingCompleted`, `DistrictCompleted`, `UnitCreated` (every cause of architecture.md Table 3.10, `levy` and `upgraded` included; city-states.md CS-730), `ReligionFounded`, `GreatPersonRecruited`, `PolicyAdopted`, `TilesRevealed`, `TreatySigned` (kind `defensivePact` or `alliance`), `TechResearched` (the civilization's own; this system's own event, for the resource reveal under an existing Mine, table 3.4) and `CityTransferred` (TECH-430).

### 3.6 Merged and dropped franchise techs

The 40 slots hold every unlock the research and rulings name. Techs that the research reports name but that are not in the tree, and where their unlocks went:

| Tech | Absorbs (franchise tech or civic) |
|---|---|
| `tech.pottery` | Irrigation |
| `tech.drama_poetry` | Mysticism (Oracle); Philosophy (Temple) |
| `tech.mathematics` | Engineering; Recorded History (Great Library) |
| `tech.iron_working` | Construction (Terracotta Army; Civ V's Lumber Mill) |
| `tech.horseback_riding` | Games and Recreation |
| `tech.shipbuilding` | Celestial Navigation; Optics; Compass |
| `tech.theology` | Medieval Faires (Angkor Wat) |
| `tech.machinery` | Military Engineering |
| `tech.chivalry` | Stirrups; Feudalism |
| `tech.education` | Civil Service |
| `tech.castles` | Military Tactics |
| `tech.printing_press` | Humanism; Divine Right (Forbidden City) |
| `tech.metallurgy` | Metal Casting; Siege Tactics |
| `tech.navigation` | Cartography; Square Rigging |
| `tech.scientific_theory` | Natural History (Zoo) |
| `tech.industrialization` | Sanitation (Sewer) |
| `tech.steam_power` | Economics (Stock Exchange, Big Ben) |
| `tech.electricity` | Radio; Mass Media |
| `tech.steel` | Refining (Oil); Professional Sports |
| `tech.combustion` | Plastics (Offshore Platform) |

Further homes and drops:

| Research item | Decision | Reason |
|---|---|---|
| Lumber Mill (Civ V Construction, Civ VI Machinery) | `tech.iron_working` | `_check-economy-pacing.md` canonical value "+2P (Classical tech)", which ranks above G7's Machinery (canonical rulings, precedence 3) and is the position the economy simulation was calibrated with; Construction is merged into Iron Working |
| Temple (Civ VI Theology civic and Civ V Philosophy, both Classical) | `tech.drama_poetry` | districts.md 3.4 and the economy simulation put it in the Classical era; Theology is a Medieval tech here because ruling C's units and the Classical districts fill the six Classical slots. A religion founded near T35 to T40 (ruling B3) can then be enhanced in the Classical era, and the Classical Piety tree's Temple discount has a Temple to apply to |
| Stock Exchange (Civ VI Economics civic, Industrial) | `tech.steam_power` | districts.md 3.4 and the economy simulation put it in the Industrial era; Economics also gives Big Ben, which needs a Bank |
| Seaport (Civ VI Electricity) | `tech.electricity` | districts.md 3.4 |
| Strategic reveal order: Iron before Man-at-Arms, Coal before Battleship | `tech.iron_working` is a prerequisite of `tech.apprenticeship`; `tech.industrialization` is a prerequisite of `tech.rifling`, which is a prerequisite of `tech.steel` | TECH-510 and canonical ruling B10: a unit that needs a strategic resource unlocks only after the resource is visible. Civ VI's Rifling also needs Industrialization |
| Fort (Military Engineering) | `tech.machinery` | Military Engineering merged into Machinery (ruling C) |
| Niter reveal (Military Engineering, "the medieval tech before Gunpowder") | `tech.machinery` | late-units-naval.md 3.7; Machinery is a prerequisite of Gunpowder |
| Oil reveal and Urban Defenses | `tech.steel` | ruling C |
| Embarking: civilians at Sailing, land units at Shipbuilding, Ocean and embarked move 3 at Cartography, move 4 at Steam Power | `tech.sailing`, `tech.shipbuilding`, `tech.navigation`, `tech.steam_power` | late-units-naval.md 3.8 with Cartography merged into Navigation |
| Trader and first trade route capacity | `tech.the_wheel` | trade-citystates-wonders.md 3.1 suggestion; it also makes Currency's eureka (start a trade route) reachable |
| Builder road action | `tech.the_wheel` | trade-citystates-wonders.md 3.2 ("the trade technology") |
| Sea trade legs (Celestial Navigation) | `tech.shipbuilding` | Celestial Navigation merged into Shipbuilding |
| Open borders (Writing), joint war (Currency), defensive pact (Chivalry) | as named | diplomacy.md 3.5 |
| Alliance (Medieval; Civ VI Civil Service) | `tech.education` | Civil Service merged into Education |
| Farm +1 food ("the medieval farm tech", Civ V Civil Service) | `tech.education` | economy.md 3.2, G7 |
| Mine +1 (Apprenticeship, Industrialization), Quarry +1 (Gunpowder), Pasture +1 food (Stirrups), Plantation +1 food (Scientific Theory), Fishing Boats +2 gold (Cartography), Lumber Mill +1 (Steel) | as named, Stirrups in `tech.chivalry`, Cartography in `tech.navigation` | G7 |
| Woods, Rainforest and Marsh removal | `tech.mining`, `tech.bronze_working`, `tech.pottery` (Irrigation merged) | Civ VI removal techs; districts.md 1.1 |
| Harvesting a bonus resource | the tech that unlocks the improvement used on that resource (Farm resources: no tech) | districts.md 3.8 gives the yields; tiles-improvements.md applies this permission |
| Utopia (any Industrial-era tech plus 20 policies) | era-based (table 3.7) | policies-civs.md 3.5, canonical ruling A12 |
| Policy trees by era | era-based (table 3.7) | policies-civs.md 3.1 |
| Road tiers by era | era-based (table 3.7) | trade-citystates-wonders.md 3.2 |
| Ranger (Rifling) | dropped | canonical ruling B10 |
| Privateer (Mercantilism), Submarine (Electricity) | dropped | late-units-naval.md 3.4; the Electricity eureka uses Caravels and Frigates instead of Privateers |
| Corps and fleets (Military Science, Nationalism) | dropped | canonical ruling B9 |
| Spaceport, Aerodrome and air units (Flight, Radio) | dropped | canonical ruling A13; decisions.md defaults |
| Aluminium reveal (Radio) | dropped | late-units-naval.md 3.4 |
| Railroads and the "first railroad connection" era moment | dropped | no railroad improvement in version 1; roads have era tiers instead |
| Eureka-only franchise names: Fertilizer, Refining, Flight, Electronics, Computers, Advanced Ballistics, Combined Arms, Astronomy | not in the tree | no unlock needs them; Turing's "eureka Computers" target must be remapped by great-people.md |
| Engineering's eureka (Ancient Walls), Irrigation's (farm a resource), Philosophy's (found a pantheon) | Engineering's joins Mathematics; the other two are dropped | a pantheon arrives for every civilization near turn 19, so it would make the eureka automatic; Pottery keeps Civ VI's rule of no eureka in the first column |

### 3.7 Era-based unlocks (owned elsewhere)

| Era reached (civilization's era) | Unlock | Owner |
|---|---|---|
| Ancient (start) | Policy trees Tradition, Liberty, Honor (`ptree.tradition`, `ptree.liberty`, `ptree.honor`); road tier 1 (track) | culture-policies.md (trees); tiles-improvements.md (road tier: TILE-320, TILE-330, table 3.8) |
| Classical | Policy tree Piety (`ptree.piety`); road tier 2 (bridges); Greece's free policy | culture-policies.md (tree); tiles-improvements.md (road tier, `ROAD_TIER2_ERA`); civilizations.md (Greece) |
| Medieval | Policy tree Commerce (`ptree.commerce`) | culture-policies.md |
| Renaissance | Policy tree Rationalism (`ptree.rationalism`); road tier 3 (0.5 movement); domestic route +1 food and +1 production | culture-policies.md (tree); tiles-improvements.md (road tier, `ROAD_TIER3_ERA`); trade.md (domestic route, TRADE-510) |
| Industrial | `proj.utopia` once 20 policies are adopted | culture-policies.md |
| Modern | road tier 4 (0.25 movement) | tiles-improvements.md (road tier, `ROAD_TIER4_ERA`) |
| Every era | Embarked defence, missionary price, city-state influence rate, era envoy and quest, camp-clearing and sack gold, era-scaled village rewards and first-finder gold (world.md WORLD-330, WORLD-410, WORLD-550, WORLD-680) | units-combat.md, religion.md, city-states.md, world.md |

## 4. Constants

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `TECH_COST_COL1` | 16 | science | 12 to 20 | canonical ruling A11 |
| `TECH_COST_COL2` | 40 | science | 30 to 50 | canonical ruling A11 |
| `TECH_COST_CLASSICAL` | 90 | science | 60 to 110 | canonical ruling A11, recalibrated over 10 tile layouts (section 11); the range keeps A11's first value (75) and leaves room above 90 for TEST-640 |
| `TECH_COST_MEDIEVAL` | 190 | science | 150 to 220 | canonical ruling A11, recalibrated over 10 tile layouts (section 11) |
| `TECH_COST_RENAISSANCE` | 355 | science | 280 to 400 | canonical ruling A11, recalibrated over 10 tile layouts (section 11) |
| `TECH_COST_INDUSTRIAL` | 675 | science | 500 to 810 | canonical ruling A11, recalibrated over 10 tile layouts (section 11); the range keeps A11's first value (600) and leaves room above 675 for TEST-640 |
| `TECH_COST_MODERN` | 925 | science | 780 to 1,080 | canonical ruling A11 |
| `EUREKA_PERCENT` | 30 | % of cost | 25 to 40 | canonical ruling A11 |
| `EUREKA_PERCENT_MAX` | 50 | % of cost | 40 to 50 | design: `EUREKA_PERCENT` plus both version-1 `eureka.pct` sources (TECH-410) |
| `CATCHUP_PERCENT` | 30 | % | 0 to 50 | canonical ruling A11 (Civ V) |
| `OVERFLOW_TURNS` | 5 | turns of science | 3 to 10 | tech-pacing.md 8 (Civ V, Unciv) |
| `FUTURE_TECH_BASE_COST` | 1,110 | science | 925 to 1,400 | tech-pacing.md 8: 1.2 x the last column |
| `FUTURE_TECH_STEP_PERCENT` | 10 | % per repeat | 0 to 20 | tech-pacing.md 8 |
| `EUREKA_FALLBACK_PERCENT` | 30 | % of the cheapest unknown tech | 20 to 40 | civ6-extras.md 3 |
| `RANDOM_EUREKA_ERA_SPAN` | 1 | eras after the current era | 0 to 2 | civ6-extras.md 3 ("current or next era") |
| `EUREKA_CONTINENT_MIN_TILES` | 30 | land tiles | 20 to 60 | design: larger than any island mapgen.md keeps outside the main landmasses on Small maps |

Values owned by other documents and read here: the `eureka.pct` effects that TECH-410 sums, which are `FREE_INQUIRY_EUREKA_BONUS` = 10 (eras-ages.md ERA-560, in a Golden or Heroic age with Free Inquiry) and Scientific Revolution's `pct` 10 (culture-policies.md table 3.3); the alliance level-3 research bonus +10 and the level-2 eureka interval (diplomacy.md); the village reward weight (world.md).

## 5. Edge cases

- **Eureka before its prerequisites.** A civilization triggers the Navigation eureka while it knows no Renaissance tech: Navigation is boosted (e = 30) and keeps that state until researched.
- **Eureka on the current research with progress already past the reduced cost.** It completes at once (TECH-420); the excess is banked (TECH-330). The turn's science is still applied normally in the research step to the next research.
- **Eureka while a dedication choice is pending.** No golden effect applies until `ChooseDedication` resolves (eras-ages.md ERA-530), so a eureka in that window locks without Free Inquiry's +10 (TECH-410), and the percentage stays locked after the choice.
- **Two eurekas in one event.** One event can satisfy two techs' predicates (for example a city capture giving 3 Libraries and 2 Universities). Both trigger, in column-then-row order.
- **Catch-up drops the cost below stored progress.** The tech completes in the civilization's next research step even if `S` is 0 (TECH-310 step 4).
- **Met civilization eliminated.** It leaves `n` and `k` at once; costs can rise again. Stored progress is never reduced.
- **Single living civilization.** `n = 1`, `k = 0`: effective cost is base cost minus eureka.
- **No science.** `S = 0` (for example a gold deficit taking all science, cities.md): no progress; the turn is otherwise normal.
- **Nothing to research.** A human who force-ends the turn with no research (Shift+Enter, ui-ux.md) banks `S` (TECH-310 step 1). The bank is applied, uncapped, to the next research and is capped only on completion.
- **Free tech with the tree complete.** Fallback science instead (TECH-600).
- **Queue entry becomes known through a eureka or free tech.** It is removed from the queue at once (TECH-130); the rest of the queue keeps its order.
- **Invalid queue.** `SetResearch {queue: [tech.writing]}` from a civilization that knows Pottery but not Astrology is refused with a reason naming Astrology; the queue is unchanged.
- **Eureka for a tech without a eureka.** Random pools exclude the three first-column techs without eurekas; Great Scientist named eurekas never name them (great-people.md must not).
- **Predicate true at game start.** A capital founded on the coast triggers the Sailing eureka on turn 1 (`CityFounded`).
- **Kill credited to two civilizations.** Only the owner of the unit that took part in the combat counts the kill; an allied unit adjacent to the fight gets nothing.
- **Captured city.** "Own N" predicates are evaluated for the new owner after `CityTransferred` (TECH-430): capturing two Universities can trigger Printing Press.
- **Strategic resource revealed under a Mine.** A Mine built on hills with hidden Iron is a plain Mine until Bronze Working completes; then it is a Mine on Iron with no `ImprovementBuilt`, and the reaction to the owner's `TechResearched` triggers the eurekas of The Wheel and Iron Working (table 3.4, test 24).
- **Tech completed by two civilizations on the same turn.** Both know it; `k` for others counts both from that moment.
- **Rocketry completed while another civilization is building space components.** Each civilization's victory progress is independent (victory-flow.md).

## 6. Interactions

- **content-registry.md (REG):** every unlock ID; REG-120 requires parity between table 3.2 and the registry's "Unlocked by" column.
- **cities.md (CITY):** sources of science and the science `Breakdown`; the gold-deficit science penalty; production availability of unlocked items.
- **districts-buildings-wonders.md (DIST):** district, building and wonder availability after unlock; the Great Library eureka effect (TECH-450) is triggered there and resolved here; no wonder grants a free tech (Oxford University keeps only +20% science in its city), so TECH-600's only source is the Rationalism finisher; the `science {amount}` grant of science pillage loot (DIST-650) is added unchanged to the bank, with no `ResearchGranted`, by this system's reaction (TECH-310, architecture.md ARCH-450); district cost uses the civilization's era (eras-ages.md), not tech count.
- **units-combat.md (UNIT):** unit availability, obsolescence (TECH-540), embarkation and ocean abilities, Urban Defenses, strategic slots from revealed resources, city strength from the best unlocked melee or anti-cavalry unit; for city-states and Free Cities that unit is `bestUnitKnownByHalf(state, melee)` (UNIT-640, TECH-910), their city strike uses the RS of `bestUnitKnownByHalf(state, ranged)` (UNIT-670, TECH-910) and their owner knows Steel for Urban Defenses while `isHalfKnown(state, tech.steel)` is true (UNIT-650, UNIT-730, TECH-900); barbarian ships enter Ocean while `isHalfKnown(state, tech.navigation)` is true (UNIT-320, WORLD-030, TECH-900).
- **tiles-improvements.md (TILE):** improvement availability and upgrades, feature removal permissions, resource visibility (TECH-510); road tiers by era (table 3.7; TILE-320, TILE-330, table 3.8, `ROAD_TIER2_ERA` to `ROAD_TIER4_ERA`) and the Builder road action (`abl.build_road` at The Wheel, TILE-830).
- **eras-ages.md (ERA):** civilization and world era from known techs, read through the `civEra` selector this system exports (ERA-020, TECH-460's pool era); era score for eurekas (Free Inquiry) and "first tech of a new era"; Free Inquiry's golden `eureka.pct` effect (ERA-560), present in a Golden age with Free Inquiry or a Heroic age with Free Inquiry as one of its two dedications (ERA-410), delivered by the `eras` effect provider (ERA-420, ARCH-460) and summed by TECH-410. eras-ages.md has no railroad moment (table 3.6).
- **culture-policies.md (POL):** policy trees by era (table 3.7); Rationalism's Scientific Revolution (`eureka.pct {pct: 10}`, summed by TECH-410; the kind is defined in its table 3.6) and finisher (free tech); Utopia eligibility; the Castles eureka counts policies.
- **great-people.md (GP):** Great Scientist eurekas and their fallback (TECH-450, TECH-470), random draws from the stored `greatPeople` stream (GP-770, TECH-460); science grants to the bank, sized from table 3.2's base costs (GP-730) and applied by TECH-310; great-person recruitment events for the Education and Rocketry eurekas; remap of eurekas for techs not in the tree (table 3.6).
- **diplomacy.md (DIP):** "met" status, permissions by tech (TECH-530), alliance level 2 eurekas (DIP-570; random draw from the stored `general` stream, TECH-460) and level 3 research bonus, the Chemistry eureka.
- **trade.md (TRADE):** Trader and capacity, sea legs, the Renaissance domestic bonus (table 3.7, TRADE-510), the Currency eureka.
- **religion.md (REL):** the Theology eureka (religion founded); faith purchase of the Missionary (not tech-gated).
- **world.md (WORLD):** village random eureka (WORLD-550; keyed generator `rngFor(seed, 'village', tile, 'eureka')`, TECH-460); barbarian unit choice by techs known by at least half of living majors (canonical ruling B6) through `isHalfKnown` and `bestUnitKnownByHalf` (WORLD-030, WORLD-240; TECH-900, TECH-910).
- **loyalty.md (LOY):** the Free City defender is `bestUnitKnownByHalf(state, melee)` (LOY-520, TECH-910).
- **city-states.md (CS):** a city-state knows a tech when `isHalfKnown` is true (CS-020, TECH-900).
- **victory-flow.md (VIC):** `TreeCompleted` event, space components, difficulty multipliers on AI science, score from techs and Future Techs.
- **map.md (MAP):** landmass IDs for continents (TECH-440); natural wonder discovery events.
- **architecture.md (ARCH):** command `SetResearch {queue}` and the selector `researchPath` (TECH-110, TECH-120); events `TechResearched`, `CivEraEntered`, `EurekaTriggered`, `FutureTechResearched`, `ResearchGranted` and `TreeCompleted`, plus the listener events of table 3.5; `CivTech` state fields `known`, `queue`, `progress`, `boosted` (tech to locked percentage), `overflow` (the bank), `futureTechs` and `lastScience`; the kill counters in `state.stats` (ARCH-330); the `chooseResearch` blocker; round step 7 `research`; the selectors `researchPath`, `civEra`, `isHalfKnown` and `bestUnitKnownByHalf` in `src/rules/tech/selectors.ts` (TECH-120, section 2.10); the `eureka.pct` effects collected for TECH-410 (ARCH-460); TECH-460's generators from Table 3.12: the keyed village generator, the `greatPeople` stream and the `general` stream. Draws of this document from the `general` stream, for Table 3.12's `general` row: exactly one, the alliance level-2 random eureka (TECH-460, diplomacy.md DIP-570).
- **ai.md (AI):** research choice and queue (section 8).

## 7. Player-facing information

- **Tech tree screen** (ui-ux.md): 13 columns in six labelled era bands, rows as in table 3.2, prerequisite lines as in 3.3. Each tech card shows name, effective cost and turns to complete `ceil((effectiveCost - progress) / S)` (or "-" when `S` is 0), unlock icons with tooltips, the eureka condition text and a hollow bar marking the eureka share. States are distinct by colour and by icon or outline (never colour alone): known, current, queued (with queue number), available, locked, boosted. Clicking an unavailable tech queues its path (TECH-120). Search by tech or unlock name.
- **Research chip** in the HUD: current research, progress bar, turns left, eureka state; click opens the tree.
- **Effective cost breakdown** (tooltip on cost): "Base cost 355", "Eureka -30% (-106.5)" when boosted (the locked percentage of TECH-410), "Known by k of n civilizations: -x" when `k > 0`, "Effective cost". The lines show one decimal where fractional (canonical ruling D3).
- **Science breakdown** (tooltip on the science yield): the sources from cities.md; and when present "Alliance level 3 (+10%)" and "Banked science +x".
- **Notifications** (ui-ux.md): tech researched (info), eureka triggered with tech and percent (info), "Choose research" (blocker), Future Tech completed (info); tree completed: for the player's own civilization, a line on its `tech.rocketry` tech-researched card (info, ui-ux.md table 3.7), and for another civilization no card of its own, only victory-flow.md's `VictoryWarning` stage `tree` (alert; ruling E13).
- **Civilopedia:** each tech page lists era, cost, prerequisites, unlocks, the eureka and the techs it leads to.

## 8. AI hooks

The decisions below are made in ai.md; this document supplies the data.

- **Research target:** pick a weighted target tech (canonical rulings section C, "a weighted research target and the dedication rule") from victory focus, threats, wonders in reach, strategic resources owned, and unlocked eurekas; then `SetResearch {queue: researchPath(civ, target)}`.
- **Eureka awareness:** prefer techs already boosted (value per science), and value actions that satisfy cheap eureka predicates (for example building a Quarry, a second Market) when choosing builds.
- **Free tech timing:** before adopting the Rationalism finisher, set the current research to the most expensive available tech the AI wants (TECH-600 completes the current research).
- **Future Tech:** automatic (TECH-720).
- **Victory denial:** watch other civilizations' known-tech counts and `TreeCompleted` events (victory-flow.md warnings).

## 9. Test scenarios

All costs are in tenths of science unless stated.

1. **Static tree.** Given the tech data, when it is loaded, then there are 40 techs; Ancient has 5 at 160 and 5 at 400; per-era totals are 2,800 / 5,400 / 11,400 / 21,300 / 40,500 / 55,500 tenths (13,690 science in all); every tech has at most two prerequisites, all in earlier columns; the graph is acyclic; and `tech.rocketry` has all 39 other techs as ancestors.
2. **Catch-up.** Given 4 living major civilizations, civilization A has met B and C, and B, C and D know Currency, when A's effective cost for Currency is read, then it is `floor(900 x 100 x 4 / (400 + 30 x 2)) = 782`.
3. **Eureka before research, with catch-up.** Given 2 living civilizations that have met, the other knows Writing, and A meets a city-state, when the `meet_civ` hook fires, then Writing is boosted with e = 30 and its effective cost for A is `floor(400 x 70 x 2 / 230) = 243`; A's current research (Pottery) is unchanged.
4. **Completion and overflow.** Given 2 living civilizations, A researching Masonry with progress 330, no eureka, no catch-up, and `S = 125`, when the research step runs, then progress reaches 455, Masonry completes (`TechResearched`, cause `research`), and the bank becomes `min(55, max(625, 400)) = 55`; in the next step, with `S = 125` and current research Bronze Working, the gain is 180.
5. **Overflow cap binds.** Given A banked 2,000 after force-ending turns without research, `S = 200`, and A sets Archery (effective cost 400), when the research step runs, then progress is 2,200, Archery completes, and the bank becomes `min(1,800, max(1,000, 400)) = 1,000`.
6. **Eureka completes the current research.** Given 3 living civilizations, none met, A researching Mathematics with progress 700, an empty bank and `lastScience = 120`, when A completes Ancient Walls, then Mathematics is boosted (e = 30), its effective cost becomes `floor(900 x 70 x 3 / 300) = 630`, it completes at once with cause `eureka`, and the bank becomes `min(70, max(600, 630)) = 70`.
7. **Golden Free Inquiry.** Given A is in a Golden Age with Free Inquiry (one `eureka.pct` effect of 10 from the `eras` provider), 2 living civilizations, none knowing Shipbuilding, when A owns its second naval unit, then Shipbuilding is boosted with e = 40 and its effective cost is `floor(900 x 60 x 2 / 200) = 540`.
8. **Eureka on a known tech.** Given A knows Archery, when one of A's units kills a barbarian, then no `EurekaTriggered` is emitted and no state changes.
9. **Switching keeps progress.** Given A has 300 progress on Education and switches to Castles, when A later sets Education again, then its progress is 300.
10. **Queue path.** Given A knows no tech, when A sends `SetResearch {queue: researchPath(A, tech.education)}`, then the queue is Astrology, Pottery, Mining, Writing, Masonry, Bronze Working, Drama and Poetry, Mathematics, Iron Working, Theology, Apprenticeship, Education (1,008 science of base cost in all) and Astrology is the current research.
11. **Village random eureka.** Given A is in the Ancient era, knows Pottery and Mining, has Sailing boosted, and the keyed generator `rngFor(seed, 'village', t, 'eureka')` for the village tile `t` returns 2 for `rng.int(0, 11)`, when A's unit takes the village research reward, then the pool is Astrology, Writing, Masonry, Bronze Working, Archery, The Wheel, Currency, Drama and Poetry, Mathematics, Iron Working, Horseback Riding, Shipbuilding (12 techs, column-then-row order; Animal Husbandry has no eureka) and Masonry (index 2) is boosted; no stored stream in `state.meta.rng` changes.
12. **Great Scientist fallback.** Given A's cheapest unknown tech is a Medieval tech (1,900) and A activates a Great Scientist whose named eureka tech A already knows, when the activation resolves, then `floor(1,900 x 30 / 100) = 570` is added to A's bank and `ResearchGranted {amount: 570}` is emitted.
13. **Great Library.** Given A knows every Ancient tech except The Wheel, knows Currency and Mathematics, and has Drama and Poetry boosted, when A completes `won.great_library`, then eurekas trigger, in this order, for The Wheel, Iron Working, Horseback Riding and Shipbuilding, and for no other tech.
14. **Free tech with no research.** Given A has an empty queue and its available techs are Electricity and Replaceable Parts (both 9,250), when A adopts the Rationalism finisher, then Electricity (column 11, row 1, first in column-then-row order) completes with cause `free` and Replaceable Parts stays unknown.
15. **Future Tech.** Given A knows all 40 techs, when it completes Future Techs one after another, then their costs are 11,100, 12,210 and 13,320 and `futureTechs` becomes 3.
16. **Alliance research bonus.** Given A has a level-3 ally that knows A's current research and `S = 100`, when the research step runs, then progress increases by 110.
17. **Era event.** Given A knows only Ancient techs, when A completes Currency, then `TechResearched {civ: A, tech: tech.currency, cause: research}` is followed by `CivEraEntered {civ: A, era: era.classical}`; when A next completes Mathematics, no `CivEraEntered` is emitted.
18. **Space components gate.** Given A knows 39 techs (all but Rocketry), when A opens a Factory city's production list, then no `proj.launch_*` item is offered; after Rocketry completes, all three are offered and `TreeCompleted` was emitted once.
19. **Kill counting.** Given A knows only Mining and Bronze Working, and A's Spearman is attacked by a Horseman of major civilization B, at war with A, and destroys it, when `CombatResolved` is applied, then A's counters `kills{any}` and `kills{killer=uclass.anti_cavalry, victim=cavalry}` each rise from 0 to 1 and `kills{victim=barbarian}` stays 0; Archery is boosted (`kills{any,1}`) and Castles is boosted (an anti-cavalry unit killed a cavalry unit); Iron Working is not (it needs 2 melee-class kills or a Mine on Iron). When the same Spearman later destroys an attacking barbarian Warrior, `kills{victim=barbarian}` rises from 0 to 1 and `kills{any}` to 2, and Iron Working is still not boosted (the Spearman is anti-cavalry class, not melee class, so `kills{killer=uclass.melee}` stays 0).
20. **Strategic reveal before use.** Given the tech data and the registry, when every unit whose registry description says "needs X" is checked, then the tech that reveals X is the unit's tech or one of its prerequisites: Man-at-Arms (`tech.apprenticeship`) has `tech.bronze_working` among its prerequisites through `tech.iron_working`, and Battleship (`tech.steel`) has `tech.industrialization` through `tech.rifling`.
21. **Queue validation.** Given A knows Pottery only, when A sends `SetResearch {queue: [tech.writing]}`, then it is refused and the queue is unchanged; when A sends `SetResearch {queue: [tech.astrology, tech.writing]}`, then the current research is Astrology and Writing follows.
22. **Heroic Free Inquiry (TECH-410).** Given A is in a Heroic age with the dedications Free Inquiry and To Arms! (`dedicationChoice = 0`), A has not adopted Scientific Revolution, and there are 2 living civilizations, none knowing Shipbuilding, when A owns its second naval unit, then `collectEffects` for A returns one `eureka.pct` effect of 10 (source kind `dedication`), and Shipbuilding is boosted with e = 40 and effective cost 540. Had A also adopted Scientific Revolution, e would be `min(30 + 10 + 10, 50) = 50`. In a Normal age with Free Inquiry chosen, e is 30, because a Normal age applies no golden effects (ERA-410).
23. **Majority-known selectors (TECH-900, TECH-910).** Given 4 living majors, exactly 2 of which know Castles, exactly 2 others know Apprenticeship, exactly 1 knows Sailing, and none knows a Renaissance tech, when the selectors are read, then:
    - `isHalfKnown(state, tech.castles)` is true (`2 x 2 >= 4`).
    - `bestUnitKnownByHalf(state, melee)` is `unit.man_at_arms`. Man-at-Arms and Pikeman both have CS 45, and `uclass.melee` wins the tie although the registry lists the Pikeman first.
    - `bestUnitKnownByHalf(state, ranged)` is `unit.crossbowman`, because the 2 majors that know Castles know Machinery.
    - `isHalfKnown(state, tech.sailing)` is false (`2 x 1 < 4`), and `bestUnitKnownByHalf(state, naval)` is `null`.

    When one of the 2 majors that know Castles is eliminated, `n` becomes 3 and `isHalfKnown(state, tech.castles)` becomes false (`2 x 1 < 3`). The `melee` result is still `unit.man_at_arms`, because Apprenticeship is still half-known (`2 x 2 >= 3`).
24. **Resource revealed under an existing Mine (table 3.4, TECH-510).** Given A knows Mining but not Bronze Working, Animal Husbandry or Iron Working, has no eureka, no stored progress and no `eureka.pct` effect for The Wheel or Iron Working, and owns one Mine, on grassland hills with Iron (tiles-improvements.md test 4), and no other improvement, when A's research completes Bronze Working, then `TechResearched {civ: A, tech: tech.bronze_working, cause: research}` is followed in its reaction by `EurekaTriggered {civ: A, tech: tech.the_wheel, cause: trigger}` and then `EurekaTriggered {civ: A, tech: tech.iron_working, cause: trigger}` (column-then-row order), each locking e = 30, with no `ImprovementBuilt` emitted. Before Bronze Working completed, neither predicate held, because the Iron was hidden from A (table 3.5, `on_resource` counts visible resources only).

## 10. Out of scope

- A civics tree, governments and policy cards (decisions.md defaults); everything Civ VI unlocks by civic is unlocked here by tech or by era.
- Tech trading, tech brokering, research agreements as a deal item (folded into alliance level 2), espionage tech theft.
- A per-city or map-size tech cost multiplier, and Civ VI's world-era cost modifier.
- Randomised eureka triggers (the "A or B" triggers replace them) and inspirations.
- Techs beyond the Modern era, the Information era, and every unit, building and system the decisions cut (table 3.6 lists the drops).
- Future Tech effects other than score.

## 11. Derivation

- **Costs.** `_check-economy-pacing.md` chose 16 / 40 / 75 / 180 / 340 / 600 / 925 science per tech (13,000 in all; the first version of canonical ruling A11), with about 60% of techs boosted before research. Its era ends of T43 / 66 / 87 / 110 / 133 / 156 come from one tile layout (seed 7).

  Over the simulation's 10 seeds (`_work/checks/scripts/pacesim.py` with `_work/checks/final_params.json`), the same costs give the science-focused civilization these median era lengths, measured as testing-balance.md N12 measures them: 44.5 / 19.5 / 23.0 / 22.5 / 21.0 / 25.0, with the tree done at T155.5. Every seed reaches every era, so the KM median equals the plain median. A Classical era of 19.5 turns is outside ruling A17's 22 to 30 and below N12's fail floor of 20.

  The cross-document consistency check ran a fuller model with the rules the documents then specified:
  - 3 x 500-science components built in parallel;
  - the Research Lab at Chemistry;
  - one free tech from Oxford University, and the free-policy wonders;
  - great-people.md table 3.4's science.

  On that model the old costs give 44.5 / 19.5 / 22.5 / 22.5 / 20.0 / 22.0, with the tree done at T151 (earliest seed T147).

  Two changes in districts-buildings-wonders.md came with this recalibration (its section 11): Oxford University no longer grants a free tech, and `DIST_BASE_COST` rose from 60 to 75. The Classical, Medieval, Renaissance and Industrial costs are therefore 90 / 190 / 355 / 675, each inside its tuning range. 16, 40 and 925 are kept. Per-era totals are 280 / 540 / 1,140 / 2,130 / 4,050 / 5,550, which is 13,690 in all. The results with these costs:

  | Model (10 seeds, science-focused) | Era lengths | Tree done | Science victory |
  |---|---|---|---|
  | Unmodified simulation | 44.5 / 22.5 / 22.5 / 22.5 / 21.0 / 24.0 | T157 (earliest T154) | T175 |
  | Consistency check's fuller model, without Oxford's free tech and with `DIST_BASE_COST` 75 | 45 / 22.5 / 23.5 / 21.5 / 23.5 / 24.5 | T160.5 (earliest T156) | T176.5 |

  The total is 0.54x Civ VI's standard cost through the Modern era (25,325). Era ratios 1.9, 2.1, 1.9, 1.9 and 1.4 resemble Civ VI's.
- **Tree shape.** tech-pacing.md 2 (AND prerequisites, at most two, first column tied to terrain, every tech unlocks something, no line crossings) adapted to the 40-tech count of decision 10. The second column inside an era holds techs that need a same-era tech, which canonical rulings section C forces for Steam Power and Combustion. Two prerequisites exist for the strategic reveal order (TECH-510, canonical ruling B10): Iron Working before Apprenticeship (Man-at-Arms needs Iron) and Industrialization before Rifling, which leads to Steel (the Battleship needs Coal); Rifling therefore sits in the second Industrial column, as Civ VI's Rifling also needs Industrialization. Unit homes are ruling C's roster; district, building and wonder homes follow `districts.md` 3.2 to 3.9 and the unlock positions of the economy check's simulation (`_work/checks/scripts/pacesim.py`): Holy Site and Stonehenge in column 1, Campus in column 2, Commercial Hub, Theater Square, Aqueduct and the Entertainment Complex in the first Classical column, Big Ben late in the Industrial era.
- **Merges.** Every Civ VI technology or civic the research names but the tree lacks is merged into the tech of the closest theme or era (table 3.6): for example Engineering into Mathematics (tech-pacing.md's 12-tech tree already puts the Aqueduct at Mathematics), Celestial Navigation into Shipbuilding, Games and Recreation into Horseback Riding (chariot racing; the Byzantine Hippodrome is Civ VI's own horse-themed Entertainment Complex), Civil Service into Education, Economics into Steam Power (the Stock Exchange and Big Ben, both Industrial-era as in Civ VI and the economy simulation), Philosophy into Drama and Poetry (the Temple stays Classical, as in Civ V and Civ VI), Mass Media into Electricity (Broadway, "the Great White Way", is named for its electric lights), Professional Sports into Steel (steel-framed stadiums).
- **Eurekas.** Size 30% (canonical ruling A11; players suggested 25 to 30%). Triggers come from `civ6-extras.md` 3 ("Ours" column); a merged tech combines the triggers of the techs it absorbed as "A or B", which is civ6-extras.md's own remedy against rote triggers. Drama and Poetry and Theology use Civ VI's inspirations (build a wonder; found a religion) with a second condition so that the wonder race or the religion limit cannot block them. Timing (eureka before research and before prerequisites, immediate completion with overflow) is Civ VI's.
- **Catch-up, overflow, Future Tech.** tech-pacing.md 8: Civ V's `1 + 0.3 x known/living` divisor (at most -13% with 2 civilizations, -18% with 4), overflow capped at the larger of 5 turns of science and the tech's cost (Unciv), Future Tech at 1.2x the last column plus 10% per repeat. The economy check's simulation used the same overflow cap.
- **Verification.** `plan/research/_work/spec/spine-check/check.py` (run with `python3 -I check.py`) parses this document, `content-registry.md` and canonical-rulings.md. It checks the per-era counts against ruling A11 and the costs and totals against table 3.1 (13,690 science, the 5 + 5 Ancient split; the script's column-cost constants and expected total must equal table 3.1's values), column eras and costs, at most two earlier-column prerequisites, the first-column rule of table 3.1, acyclicity, that Rocketry is the only tech without a dependant and has all 39 others as ancestors, zero line crossings in the drawing, that the mermaid chart and the ASCII grid match table 3.2, eureka coverage, registry parity (REG-120: every unlock has one tech home, matching era, matching tech rows), ruling C's units, eras, techs and tech consequences, that every strategic resource is revealed by the unit's tech or one of its prerequisites, the victory-project gates, that every content ID cited in the two documents exists, and the tree-dependent numbers of tests 10, 11 and 13. Its last report, with its column costs set to 90 / 190 / 355 / 675 and its total to 13,690:

```text
Spine check (technology.md + content-registry.md + canonical-rulings.md)
techs: 40; per era: Ancient 10, Classical 6, Medieval 6, Renaissance 6, Industrial 6, Modern 6
science per era: Ancient 280, Classical 540, Medieval 1140, Renaissance 2130, Industrial 4050, Modern 5550; total 13690
ancient split: 5 at 16, 5 at 40
column sizes: c1=5, c2=5, c3=5, c4=1, c5=4, c6=2, c7=4, c8=2, c9=4, c10=2, c11=3, c12=2, c13=1
acyclic: True; leaves: ['tech.rocketry']; Rocketry ancestors: 39
layout violations (crossings, lines through cells, shared cells): 0
techs without eureka: ['animal_husbandry', 'mining', 'pottery']
ruling C units checked: 33; base military 33, unique 2
strategic reveal before use: Horses animal_husbandry, Iron bronze_working, Niter machinery, Coal industrialization, Oil steel
registry rows: Terrains 10, Features 6, Resources 31, Improvements, roads and map objects 14, Units 45, Unit classes 12, Districts 13, Buildings 35, World wonders 18, Projects 9, Technologies 41, Eras 6, Policy trees 6, Great-person classes 7, Civilizations and leaders 6, City-states 8, Abilities and permissions 24, Natural wonders 7, Pantheons and beliefs 25, Age dedications 4, Factions 2, Difficulty levels 4, Map sizes and map types 5
registry ids: 350 (12 in Opener ID and Leader ID columns); tech-unlocked ids: 134
test 10 queue: 12 techs, 1008 science; test 11 pool: 12 techs; test 13: 4 eurekas
ERRORS: none
```

## 12. Tuning notes

- **Watch:** era end turns of the science-focused, balanced and culture-focused AI profiles against canonical ruling A17 (Ancient 40 to 45 turns, later eras 22 to 30; tree finished T150 to T175 by a science-focused civilization); the share of techs boosted before research (calibration assumes about 60%); the turn of the first Campus and the first Industrial Zone; how often each eureka fires per game. Measure era lengths over many seeds, never one: the first calibration fitted a single seed, and over 10 seeds its Classical era was 19.5 turns, below A17's 22 and N12's fail floor of 20 (section 11). Both of section 11's models leave one era at 21 to 21.5 turns, inside N12's WARN band: the Industrial era in the unmodified simulation and the Renaissance era in the fuller model. TEST-640 corrects such an era once AI play is measured.
- **Golden-age eurekas:** the pacing simulation had no Free Inquiry. A civilization with Golden or Heroic Free Inquiry ages locks 40% eurekas (TECH-410), so watch its tree-completion turn against A17 before moving `FREE_INQUIRY_EUREKA_BONUS` (eras-ages.md).
- **Move first:** the per-era cost constants, one era at a time, to fix a single era's length; `EUREKA_PERCENT` only if the boosted share leaves 40 to 80% (the economy check found tree completion moves 3 turns or less across that band); `CATCHUP_PERCENT` if trailing AIs fall more than one era behind by T120.
- **Known shifts from the economy check's model:** its simulation researched the 40 techs in a fixed order with Research Labs at the first Modern tech. Here the Research Lab needs Electricity and Chemistry (two Modern techs). Its other unlock eras are kept: Temple and Lumber Mill Classical, Stock Exchange Industrial, Seaport in the first Modern column. If the science-focused AI finishes the tree after T175, lower `TECH_COST_MODERN` before touching the tree.
- **Do not move:** the tree structure and unlock homes during tuning; they are content decisions (REG-300).
- **Eureka triggers** that fire in under 15% or over 95% of AI games are candidates for a changed trigger (a content change in this document and the registry, not a tuning value).
