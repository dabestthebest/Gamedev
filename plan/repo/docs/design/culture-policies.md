# Culture, social policies, great works and the culture victory (POL)

How a civilization's culture is pooled and spent on Civ V-style social policies; the six policy trees, their 30 policies and 6 finishers; the policy cost formula and free policies; Great Works and their slots; the culture victory and the Utopia Project. Content IDs come from `content-registry.md` (trees and openers in 3.13; the other 24 policies are REG-070 kinds created in table 3.3 here). Culture *sources* are owned by the documents listed in table 3.1; border growth from culture is cities.md 2.3 (CITY-160 to CITY-200) and is not restated here.

## 1. Purpose and player experience

Culture is the third long race, next to science and conquest. Each turn a civilization banks culture into one empire pool; when the pool covers the next policy's price, the player picks a permanent bonus from one of six trees. Twenty policies plus an Industrial-era tech open the Utopia Project, which wins the game. It should feel like a role-playing progression: permanent picks that give the empire an identity, one every 6 to 10 turns for a culture-focused civilization, with the finish line visible from turn 1.

| Player feedback (source) | Answer in this design |
|---|---|
| Tradition and Rationalism are mandatory, Honor and Piety lag ("you *must* take it", poll averages 7.28 vs 5.47; `policies-civs.md` 2) | Flat yields instead of compounding percentages (Rationalism opener +1 science per Campus, not +15%); Tradition opener cut to +2 culture; Honor earns culture from every kill and from garrisons; every Piety effect works without founding a religion (table 3.3) |
| The per-city cost made culture victory "simply impossible" for wide empires; the four-city meta (CFC 386875) | +5% cost per city instead of Civ V's 10 to 30% (POL-200); the report's model finishes tall and wide culture civs within 8 turns of each other (`policies-civs.md` 3.3) |
| "I wasn't warned!"; surprise endings (`player-feedback.md` 2.1) | Every known civilization's policy count, era and Utopia progress is on the victory screen from turn 1; warnings at 18 policies and at Utopia start (POL-740) |
| Civ VI policy cards "all look alike", "always the same cards"; permanent trees give "an RPG sense of progression" (CFC 673406) | Civ V permanent trees, two branches per tree, no swapping (POL-140) |
| The old culture victory ended flat: a long project that "can't be hurried" (Civ V Utopia 1,500) | Utopia costs 450 (about 10 to 11 turns in the culture civ's best city, section 11) and is a defended race: capturing its city deletes the progress (POL-720) |
| Micromanagement: great-work theming is a named offender (`player-feedback.md` 2.1) | Great Works fill the first free slot automatically, never move and have no theming (POL-630, POL-650) |
| Opaque numbers (`player-feedback.md` 3.1) | The policy cost is a `Breakdown` with base, policies, cities and rounding lines; turns to the next policy are always shown (section 7) |
| Free-policy streams are overpowered (Civ V Poland, "god tier") | Three one-off free policies in the whole game, and they raise later costs like any other policy (POL-420) |
| Slog: nothing happens for many turns (`player-feedback.md` 2.1) | A policy pick every 6 to 10 turns; tree completions and Great Works add milestones (canonical ruling B12) |

## 2. Rules

### 2.1 Culture and the culture pool

- **POL-010** Culture is a yield in tenths. Each city's culture `Breakdown` is built by cities.md (CITY-530, CITY-540) from the sources in table 3.1, which their owning documents specify. This document adds two kinds of parts: policy and finisher effects (table 3.3, source kinds `policy` and `policyTree`) and Great Works (POL-640, source kind `greatWork`). There is no culture per citizen (CITY-560).
- **POL-020** A living major civilization's culture per turn `C` is the total of its empire culture `Breakdown` (`CivYieldSnapshot.culture`, CITY-550): the sum of its cities' culture totals plus every civ-scope culture part (POL-530), ending with a `clamp` part to a minimum of 0. Civ-scope parts are added after the city totals and are not multiplied by any city's percentage step.
- **POL-030** Round step 8 `culture` (architecture.md Table 3.11): for each living major in ascending `CivId`, `canBefore = canAdopt(civ)` (POL-350); `culture += C`; `lifetime += C`; if `canAdopt(civ)` is now true and `canBefore` was false, emit `PolicyAffordable {civ}`.
- **POL-040** Only living majors have a culture pool, policies and a culture victory. City-states, Free Cities and barbarians compute city culture only for border growth (CITY-170).
- **POL-050** `culture` falls only by adoption (POL-310); `lifetime` never falls. Culture is never lost when cities are lost, cannot be traded in deals and is never converted into another yield.
- **POL-060** A one-shot grant `culture {amount}` (`amount` in tenths at run time; written in whole culture in JSON, ARCH-730) adds `amount` to the target civilization's `culture` and `lifetime` at once (the culture system's reaction to `EffectGranted`), then POL-350's `PolicyAffordable` check runs with the value before the grant. Sources in version 1: the Honor opener's kill culture (POL-540), the village reward `reward.culture` (world.md WORLD-550) and Great Artists' one-time culture (great-people.md table 3.4, GP-920).

### 2.2 Policy trees and unlocking

- **POL-100** There are exactly six trees (table 3.2). Each holds exactly `POLICIES_PER_TREE` policies in five slots: the opener and policies A, B, C and D (table 3.3), 30 policies in all. Each tree also has a **finisher**, a set of effects that belongs to the tree (source kind `policyTree`) and is not a policy.
- **POL-110** Prerequisites: the opener has none; A and B need the opener; C needs A; D needs B (column "Requires" of table 3.3).
- **POL-120** A tree is **unlocked** for a civilization while its civ era (ERA-020) has an `eraIndex` at least the tree's era in table 3.2: Tradition, Liberty and Honor from turn 1 (Ancient, 0), Piety from Classical (1), Commerce from Medieval (2), Rationalism from Renaissance (3). Because civ eras never decrease, a tree never locks again.
- **POL-130** Trees are not exclusive. A civilization may adopt policies in any number of trees in any order that POL-110 and POL-120 allow, and may hold all 30.
- **POL-140** Adopted policies are permanent: they are never removed, swapped or lost, including when cities are lost or the capital moves. Effects with scope `capital` apply to the civilization's current capital (CITY-120, CITY-130).
- **POL-150** A tree is **completed** the moment all five of its policies are adopted. Then, in order: its ID is appended to `treesCompleted`; its finisher's static effects become active for the rest of the game; `PolicyTreeCompleted {civ, tree}` is emitted (eras-ages.md row 18 earns era score); its finisher's grants are applied once (POL-520), each as an `EffectGranted`.

### 2.3 Policy cost

- **POL-200** The cost of a civilization's next policy, in tenths, is

  `base = POLICY_BASE_COST x 10000 + POLICY_COST_MULT x 10 x POW15_X1000[k]`
  `cost = POLICY_COST_ROUND x 10 x roundHalfUp(base x (1000 + m x (n - 1)), POLICY_COST_ROUND x 10 x 1000000)`

  where `k` is the number of policies the civilization has adopted (`policies.length`; POL-420), `n = max(1, cities it owns now)` (founded, captured, joined or received in a deal), `m = max(0, POLICY_CITY_PERMILLE + the sum of its policy.cityPermille effects)` (Representation, table 3.3), `POW15_X1000` is the integer table of ARCH-590 and `roundHalfUp` is the helper of ARCH-220. This is canonical ruling A12's formula, its multiplier amended from 10 to 11 by the cross-document economy check (section 11): `round5((20 + 11 x k^1.5) x (1 + 0.05 x (n - 1)))` with halves rounded up, computed exactly in integers. The integer formula is authoritative: because `POW15_X1000` holds `k^1.5` rounded to thousandths, it can differ from real-number arithmetic by one rounding step where the real value lies within a few thousandths of a half; at the values of section 4 this happens once for `k` and `n` up to 30 (`k = 6`, `n = 11`: 275 culture, where real arithmetic gives 272.4995 and 270). Reference values are in table 3.7.
- **POL-210** The cost is not locked: it is recomputed whenever it is read, so founding, capturing or losing a city changes it at once.
- **POL-220** No difficulty, map-size, speed or `cost.pct` modifier applies to the policy cost. Difficulty changes AI culture yield only (victory-flow.md, canonical ruling B5).
- **POL-230** The selector `policyCost(civ)` returns a `Breakdown` (ARCH-250) whose parts sum exactly to `cost`: `BD_POL_BASE` = `POLICY_BASE_COST x 10`; `BD_POL_ADOPTED` = `floor(POLICY_COST_MULT x POW15_X1000[k] / 100)` with parameter `k`; `BD_POL_CITIES` = `floor((BD_POL_BASE + BD_POL_ADOPTED) x m x (n - 1) / 1000)` with parameters `n` and `m`, labelled with each `policy.cityPermille` source; `BD_POL_ROUNDING` = `cost` minus the three previous parts (may be negative).

### 2.4 Adoption

- **POL-300** `AdoptPolicy {policy}` (owner `culture`; not out of turn) is valid when, checked in this order: (1) the acting civilization is a living major and it is its turn; (2) `policy` is an ID of table 3.3 (`ERR_POL_UNKNOWN`); (3) it is not adopted (`ERR_POL_ADOPTED`); (4) its tree is unlocked (`ERR_POL_TREE_LOCKED`, parameter: the tree's era); (5) every prerequisite is adopted (`ERR_POL_REQUIRES`, parameter: the first missing policy in slot order); (6) `freePolicies > 0` or `culture >= policyCost` (`ERR_POL_CULTURE`, parameters: cost and culture).
- **POL-310** Applying it: if `freePolicies > 0`, then `freePolicies -= 1` and `free = true`; otherwise `culture -= policyCost` (the cost before adoption) and `free = false`. The policy is appended to `policies` and `PolicyAdopted {civ, policy, free}` is emitted. Its grants are applied in table order (POL-520), then POL-150 runs if its tree is now complete.
- **POL-320** One adoption therefore emits, in order: `PolicyAdopted`; one `EffectGranted` per grant of the policy; if the tree completes, `PolicyTreeCompleted` and one `EffectGranted` per finisher grant. Events of the systems that resolve those grants (for example `TechResearched` for the Rationalism finisher) and of handlers reacting to `PolicyAdopted` (POL-570) follow as reactions (ARCH-440).
- **POL-330** A civilization may adopt any number of policies in one turn; each `AdoptPolicy` is validated against the state left by the previous one, so each pays the cost for the new `k`.
- **POL-340** Banking is always allowed: there is no end-turn blocker for policies, and the pool carries over with no cap and no decay.
- **POL-350** `canAdopt(civ)` is true when at least one policy passes POL-300 conditions (2) to (5) and (`freePolicies > 0` or `culture >= policyCost`). `PolicyAffordable {civ}` is emitted only when `canAdopt` changes from false to true, which can happen only at these points, each comparing the value before the change with the value after it: (a) round step 8 (POL-030); (b) a `culture` or `freePolicy` grant (POL-060, POL-400): before = the value before the grant is applied; (c) `CivEraEntered` for an era whose index is a tree's era in table 3.2: before = `canAdopt` counting only trees whose era is below that index; (d) the civilization loses a city (`CityTransferred` with `from` = the civilization, or `CityRemoved` of a city it owned): before = `canAdopt` with `n + 1` in POL-200. Adopting a policy, founding a city and gaining a city never turn `canAdopt` from false to true and emit nothing.

### 2.5 Free policies

- **POL-400** A free policy is granted by a one-shot `grant` effect with parameter `freePolicy: x` (the `grant` parameter of districts-buildings-wonders.md table 3.10): `freePolicies += x`, then POL-350's `PolicyAffordable` check with the value before the grant. The sources in version 1 are table 3.5: Alhambra and Forbidden City on completion, and Greece on entering the Classical era.
- **POL-410** A free policy is spent only by `AdoptPolicy` (POL-310), on any policy that passes POL-300 (2) to (5). It is never spent automatically for a human; the AI spends it under ai.md.
- **POL-420** A policy adopted with a free policy counts like any other: it raises `k` (POL-200), counts toward `UTOPIA_POLICIES` (POL-710), toward `CULTURE_WARNING_POLICIES` and toward the `policies_adopted{N}` eureka predicate (technology.md table 3.5). An unspent free policy counts toward none of them.
- **POL-430** Unspent free policies never expire. They stay when no policy is adoptable (for example every unlocked tree is complete) and through city losses.

### 2.6 Policy effects

- **POL-500** Each policy's and finisher's effects are content effects (ARCH-460). Static effects are active from adoption (or tree completion) for the rest of the game, for the adopting civilization, in every city it owns at any later time; a city it loses stops receiving them at once.
- **POL-510** The effect, grant and condition kinds used, their parameters and the system that applies each are table 3.6; every effect in tables 3.2 and 3.3 states its scope (architecture.md 3.8 `EffectScope`). Amounts in policies.json are in design units (ARCH-730): yield, culture, gold, faith and housing amounts convert to tenths at load; loyalty converts as loyalty.md says (whole loyalty in JSON, tenths after conversion); combat strength, amenities, era score, counts, permille and percentages stay whole; `moves.flat` converts to Q4 (ARCH-210). Percentages join ARCH-470's single percentage step of the number they modify. A condition is evaluated whenever the number is computed (for example `city.garrisoned` in the yields step).
- **POL-520** One-shot grants (`grant`) apply exactly once, at adoption (or completion), to the state at that moment, as `EffectGranted` events resolved by the system that owns the data (table 3.6). They never repeat: not for cities founded or captured later, not on recapture. (Legalism's Monuments in later-founded cities come from its static handler, POL-570, not from a grant.)
- **POL-530** `yield.fromYield` (Mandate of Heaven) adds to the civilization's empire culture `Breakdown` the part `pctOf(F, pct)`, where `F` is the total of the same civilization's empire faith `Breakdown` of the same yields step. The yields step completes the faith `Breakdown` before the culture `Breakdown`.
- **POL-540** `honorKillCulture` (Honor opener; `special` handler in the abilities system, ARCH-470): on each `CombatResolved` whose `kind` is `melee`, `ranged` or `bombard` and whose two combatants are both units, for each combatant with `killed: true`, the opposing combatant's owner, if the handler's effect is active for it, receives `grant culture {amount: pctOf(10 x s, HONOR_KILL_CULTURE_PCT)}` (POL-060), `s` being the base combat strength (units-combat.md data, unmodified) of the killed combatant's `unitType` (the `Combatant` field this document's contract work package adds, section 6). Victims of every owner count. City and Encampment strikes (`cityStrike`, `encampmentStrike`), combats against cities and Encampments, and civilian captures never count. At most one combatant dies in one combat (UNIT-570, UNIT-590), so at most one grant follows each `CombatResolved`.
- **POL-550** `honorKillGold` (Honor finisher; abilities system): on the same trigger and with the same `unitType` as POL-540, if the killed unit is not owned by `faction.barbarian`, the opposing owner receives `grant gold {amount: pctOf(c, HONOR_KILL_GOLD_PCT)}` (tenths; cities.md treasury), where `c` is the killed unit type's base production cost in tenths (content-registry.md 3.5; a unique unit's own cost).
- **POL-560** `honorCampAlert` (Honor opener; `special` handler in the abilities system, ARCH-470): on each `CampCreated {tile}` (world.md WORLD-130), every civilization for which the handler's effect is active and that has explored the tile, in ascending `CivId`, has its view of the tile refreshed through visibility's `refreshSeenTile(state, ctx, civ, tile)` (map.md MAP-985), so that it shows the camp at once. For each civilization it updates, right after that civilization's refresh, the handler emits `CampAlerted {civ, tile}` (owner abilities; scope `{ tiles: [], civs: [civ], global: false }`, so `seenBy` is that civilization only, ARCH-390; not logged; consumer N), which ui-ux.md UI-730 shows as `campSpotted`. `CampCreated` itself cannot carry the alert: a camp is created only on a tile no major sees (map.md MAP-870), so that civilization is never in its `seenBy`, and `VisibilityChanged {civ}` names no tile. world.md does nothing more (WORLD-130).
- **POL-570** `legalismMonuments` (Legalism; `special {handler: legalismMonuments, building: bld.monument}`, abilities system, ARCH-470) grants at most `LEGALISM_MONUMENTS` Monuments to a civilization in the whole game, counted in `state.stats[civ]['abilities.legalism_monuments']` (ARCH-330; 0 until the first grant, never decreasing): (1) on the `PolicyAdopted` that adopts the policy carrying the handler, each city of the civilization without the building, in ascending `CityId`, receives one until the counter reaches `LEGALISM_MONUMENTS` or no city lacks it; (2) on each later `CityFounded` by the civilization while the counter is below `LEGALISM_MONUMENTS`, the new city receives one. Each Monument is an `EffectGranted` with the city as target and `grant building {buildings: [bld.monument], cities: {kind: target}, goldFallback: false}` (the `building` grant schema of great-people.md table 3.6), applied by the districts system (DIST-495: completed, `BuildingCompleted`, no production or purchase); the handler adds 1 to the counter for each grant it emits. Cities acquired in any other way (capture, cession, joining) receive none.
- **POL-580** A unit grant is emitted as `EffectGranted` grant `unit {type}` (great-people.md table 3.6's schema; `promotionLevels: 0`) with target the capital (city target; a civilization that has not founded a city has no capital, so the target is `{kind: 'civ', civ}`, no tile is found and the gold fallback applies); the units system applies it under great-people.md GP-750 (placement at the target city by UNIT-080, and GP-750's gold fallback when no tile is found). A granted Settler costs no population and does not raise `settlersTrained` (CITY-050); a granted Builder does not raise `buildersTrained` and has the normal charges (tiles-improvements.md).
- **POL-590** A grant `greatPerson {class}` is resolved by great-people.md GP-500 at once (`GreatPersonRecruited`, method `free`), including its fallbacks: an empty named offer falls back to `highestPoints`, and if every non-prophet offer is empty the civilization gains `GP_BASE_COST_MODERN` faith instead. Warrior Code names `gp.great_general`; the Liberty finisher names `highestPoints`. Nothing is stored for later.

### 2.7 Great Works

- **POL-600** A Great Work is a runtime entity (`GreatWork`, architecture.md 3.6), not content. It is created only by a Great Artist's activation (`unit.great_artist`), whose grant `greatWork` (great-people.md GP-900) creates exactly one Great Work, named after the person who made it.
- **POL-610** Great-work slots come only from completed buildings with `greatWorkSlots > 0` (districts-buildings-wonders.md table 3.4: `bld.amphitheater` 2, `bld.art_museum` 3, `bld.broadcast_center` 1). A city has a **free slot** when one of these buildings is completed and active (DIST-470, DIST-680) and fewer Great Works reference that building in that city than its slot count.
- **POL-620** Where a Great Artist may activate, and the refusal, are great-people.md's: site `greatWorkSlot` (a tile owned by one of the owner's cities whose city has a free slot; GP-910, great-people.md table 3.3), refusal `ERR_GP_SITE`. The selector `greatWorkSlotFor(city)` (POL-820) serves that check.
- **POL-630** On the `EffectGranted` of grant `greatWork` (GP-900; its target is the city owning the unit's tile, GP-710; its source is the person), the culture system creates `GreatWork {id: allocateId(), person: the source person, owner: that city's owner, city: that city, tile: that city's Theater Square or Acropolis tile, building: greatWorkSlotFor(city), created: turn}`, which is the city's first free slot with buildings taken in tier order Amphitheater, Art Museum, Broadcast Center (GP-910), and emits `GreatWorkCreated {work, civ, city}`.
- **POL-640** Each Great Work adds `GreatPersonDef.greatWorkCulture` of its `person` (great-people.md table 3.4, the only source of these numbers; tenths after load) to its city's culture `Breakdown` as a part labelled with the work, through the culture system's effect provider (ARCH-460; source kind `greatWork`, ID the work), while its building is active (DIST-470). In an inactive building it gives nothing. An artist's one-time culture is a separate `culture` grant (POL-060).
- **POL-650** Great Works never move. No command moves, swaps, sells, trades or deletes them; there is no theming bonus.
- **POL-660** When a city changes owner (`CityTransferred`), each Great Work in it takes the new owner; city, tile and building stay. A Great Work keeps adding culture to its city whoever owns it (for a non-major owner that culture only grows borders).
- **POL-670** When a city is removed (`CityRemoved`, after a raze), its Great Works are deleted.

### 2.8 Culture victory and the Utopia Project

- **POL-700** A civilization wins a **culture victory** when its `proj.utopia` completes. On `ProjectCompleted {city, project: proj.utopia, civ}`, victory-flow.md records the victory (`VictoryAchieved {civ, type: 'culture'}`) and the game ends under ARCH-560.
- **POL-710** `proj.utopia` is buildable (CITY-590) in city `c` of civilization `X` only when all hold, each with its refusal reason for the production list and the `ProjectDef` field it reads (table 3.8): (1) culture victory is enabled in the game setup (`victory: 'culture'`, victory-flow.md `victories.culture`; `ERR_POL_UTOPIA_DISABLED`); (2) `X` has adopted at least `UTOPIA_POLICIES` policies (`requiresPolicies`; `ERR_POL_UTOPIA_POLICIES`, parameters: adopted and required); (3) `X` knows at least one tech of era `UTOPIA_ERA`, which is the same as a civ era index of at least `UTOPIA_ERA` (`requiresEraIndex`; `ERR_POL_UTOPIA_ERA`); (4) `c` has a completed `dist.theater_square` or its unique `dist.acropolis`, in any state (`requiresDistrict`; `ERR_POL_UTOPIA_DISTRICT`); (5) `X` has not completed `proj.utopia` (`stats[X]['victory.utopia']` is 0, VIC-580; `oncePerCiv`; `ERR_VICTORY_UTOPIA_DONE`); (6) no other city of `X` holds `proj.utopia` in its queue (`onePerCivQueued`; `ERR_POL_UTOPIA_QUEUED`). The conditions are victory-flow.md table 3.7b's rows 1 and 3 to 7 in that order, and the first that fails gives the reason; (5) can fail only while the game goes on after a completed Utopia (`ContinueAfterVictory`, victory-flow.md VIC-720, or the test flag `noVictory`, VIC-600), and stops a second Utopia.
- **POL-720** `proj.utopia` costs `UTOPIA_COST` production (its `baseCost`), item class `project` (cities.md table 3.16). It cannot be bought (CITY-690) and is not repeatable. Its progress is stored in its city (CITY-680): if that city changes owner by any means its progress is deleted (CITY-810). It is **blocked** (CITY-670 (e), DIST-310 (2)) while the city has no active Theater Square or Acropolis (DIST-030: pillaged, or a military unit of a civilization at war with the owner on its tile): a blocked Utopia keeps receiving production up to its cost, the excess going to overflow (CITY-620 steps 3 to 5), and completes only once the district is repaired or freed. Lump-sum production (chops, harvests) enters it under CITY-680 like any other item.
- **POL-730** Conditions (2) and (3) of POL-710 never become false once true (policies and techs are never lost).
- **POL-740** Culture victory warnings (canonical ruling A16; victory-flow.md issues them as `VictoryWarning {civ, kind: 'culture', detail}` to every major, VIC-620 to VIC-640): stage `policies` when the civilization's adopted count first reaches `CULTURE_WARNING_POLICIES` (detail: `policies`); it is never re-armed, since policies are never lost. Stage `utopia` while a city of the civilization has `proj.utopia` progress above 0, checked on `ProjectStarted` and `CityTransferred` (detail: `progress`, `cost`, `turnsLeft` from `cultureVictoryProgress`); it is re-armed when no such city remains (VIC-640), so a Utopia restarted after its city was lost warns again. No warning is issued while culture victory is disabled.
- **POL-750** Policies remain adoptable after the 20th, up to all 30; Utopia consumes no policies.
- **POL-760** If two cities complete `proj.utopia`, or one completes Utopia and another the third space component, in the same production step, the first completion in production-step order (ascending `CivId`, then city ID; architecture.md Table 3.11 step 6) wins and the step stops (ARCH-560).

### 2.9 State, events and selectors

- **POL-800** The `culture` slice is architecture.md 3.6's `CultureSlice`: per living major `CivCulture {culture, lifetime, policies, freePolicies, treesCompleted}`, and `greatWorks` keyed by `GreatWorkId`. `init` creates every major with `culture = 0`, `lifetime = 0`, `policies = []`, `freePolicies = 0`, `treesCompleted = []`; `greatWorks` starts empty. The only other state is the counter `state.stats[civ]['abilities.legalism_monuments']` (POL-570, ARCH-330), written only by the `legalismMonuments` handler.
- **POL-810** Events and `seenBy`: `PolicyAffordable` (the civilization); `PolicyAdopted` (the civilization); `PolicyTreeCompleted` and `GreatWorkCreated` (the civilization and every major that has met it). The abilities system's `CampAlerted` (POL-560) is seen by the alerted civilization only.
- **POL-820** Selectors (`rules/culture/selectors.ts`), used by the UI and the AI alike:
  - `policyCost(civ)` (POL-230); `canAdopt(civ)` (POL-350); `policyStates(civ)`: every policy with `adopted`, `adoptable` or the first failing reason key of POL-300.
  - `turnsToNextPolicy(civ)`: `C` is the current empire culture total from the yields selector (CITY-550; it is not stored). Returns `0` if `canAdopt`; `null` if no policy passes POL-300 (2) to (5) or `C = 0`; otherwise `ceil((policyCost - culture) / C)`.
  - `cultureVictoryProgress(civ)`: `{policies, required, eraMet, utopia}`. `utopia` names the city with `proj.utopia` in its queue; else the city with the most stored Utopia progress (ties: lowest `CityId`); else it is `null`. For that city it gives `{city, progress (stored progress, 0 if none), cost, turnsLeft}`, where `turnsLeft = ceil((cost - progress) / P)`, `P` being the CITY-610 production toward Utopia in that city from the yields selector, or `null` if Utopia is not that city's `queue[0]` or `P = 0`.
  - `greatWorkSlotFor(city)`: the building that would receive a new Great Work (POL-630), or `null`; `greatWorksIn(city)`; `slotsIn(city)` (per building: slots and works).
- **POL-830** Invariants (ARCH-310): `policies` has no duplicates, prerequisites before dependants, and only unlocked trees; `treesCompleted` holds exactly the fully adopted trees in completion order; `culture`, `lifetime`, `freePolicies` >= 0; every Great Work's building exists in its city, holding at most its slot count; `abilities.legalism_monuments` is at most `LEGALISM_MONUMENTS`.

## 3. Data tables

### 3.1 Culture sources (by reference; numbers owned by the document named)

| Source | Culture | Owner |
|---|---|---|
| `bld.palace` | +1 in the capital | cities.md CITY-100 (ruling A10) |
| `bld.monument` | +2 | districts-buildings-wonders.md 3.4 |
| `bld.amphitheater`, `bld.art_museum`, `bld.broadcast_center` | +3, +2, +4; Broadcast Center: Theater Square specialists +1 culture | districts-buildings-wonders.md 3.4 |
| `bld.arena` | +1 | districts-buildings-wonders.md 3.4 |
| `dist.theater_square` adjacency | +2 per wonder, +2 per Entertainment Complex, +0.5 per district; `dist.acropolis` per civilizations.md | districts-buildings-wonders.md 3.2 |
| Theater Square (Acropolis) specialist | +2 culture each | cities.md table 3.9 |
| `proj.theater_festival` | 25% of the city's production as culture while it runs | districts-buildings-wonders.md DIST-600 |
| Wonders | `won.pyramids` +2, `won.oracle` +1, `won.colosseum` +2, `won.forbidden_city` +5, `won.broadway` +20% in its city, `won.estadio_do_maracana` +6 | districts-buildings-wonders.md 3.5 |
| Worked tiles | `res.silk`, `res.marble` +1; tiles next to `nw.matterhorn` +1 and `nw.uluru` +2 | tiles-improvements.md, world.md |
| Beliefs | `bel.world_church`, `bel.choral_music`, `bld.dar_e_mehr` | religion.md |
| City-states | cultural type bonuses; `cs.antananarivo` suzerain percentage | city-states.md |
| Trade routes | culture from destination Theater Squares | trade.md |
| Civilization abilities | `civ.greece` +5% per suzerain city-state; `civ.arabia` +1 per foreign city following its religion | civilizations.md |
| Policies and finishers | table 3.3 | this document |
| Great Works | each work's `greatWorkCulture` per turn; some artists' one-time culture (a `culture` grant) | great-people.md table 3.4; placed and applied here (POL-630, POL-640, POL-060) |
| Tribal villages | `reward.culture` (one-time grant) | world.md WORLD-550 |
| Amenities and loyalty | level percentages on city culture | cities.md table 3.6, loyalty.md |
| Difficulty | AI culture yield multiplier | victory-flow.md (ruling B5) |

### 3.2 Policy trees

Finisher effects are written as in table 3.3.

| ID | Era (eraIndex) | Policies in slot order (opener, A, B, C, D) | Finisher (source kind `policyTree`) | AI focus match (`aiFocus`) |
|---|---|---|---|---|
| `ptree.tradition` | Ancient (0) | `pol.tradition_opener`, `pol.tradition_legalism`, `pol.tradition_landed_elite`, `pol.tradition_monarchy`, `pol.tradition_aristocracy` | `housing.flat {amount: 2}` (`allCities`); `gpp.pct {class: gp.great_artist, pct: 25}` (`civ`) | [culture, science] |
| `ptree.liberty` | Ancient (0) | `pol.liberty_opener`, `pol.liberty_collective_rule`, `pol.liberty_citizenship`, `pol.liberty_republic`, `pol.liberty_representation` | On completion: `grant greatPerson {class: highestPoints}` (POL-590) | [domination, science] |
| `ptree.honor` | Ancient (0) | `pol.honor_opener`, `pol.honor_warrior_code`, `pol.honor_discipline`, `pol.honor_military_caste`, `pol.honor_professional_army` | `loyalty.occupationImmune` (`allCities`); `loyalty.flat {amount: 3}` (`allCities`; `city.acquired {in: [captured]}`); `special {handler: honorKillGold}` (`civ`; POL-550) | [domination] |
| `ptree.piety` | Classical (1) | `pol.piety_opener`, `pol.piety_organized_religion`, `pol.piety_mandate_of_heaven`, `pol.piety_theocracy`, `pol.piety_reformation` | `cost.pct {currency: faith, pct: -20}`, one effect per class: `building` and `unitCivilian` (`allCities`), `unitReligious`, `inquisition` and `patronage` (`civ`); `yield.flat {yield: gold, amount: 2}` (`allCities`; `hasDistrict {district: dist.holy_site}`) | [culture] |
| `ptree.commerce` | Medieval (2) | `pol.commerce_opener`, `pol.commerce_mercantilism`, `pol.commerce_merchant_navy`, `pol.commerce_consulates`, `pol.commerce_caravan_guilds` | `tradeRoute.capacity {amount: 1}` (`civ`); `gpp.pct {class: gp.great_merchant, pct: 50}` (`civ`) | [] |
| `ptree.rationalism` | Renaissance (3) | `pol.rationalism_opener`, `pol.rationalism_secularism`, `pol.rationalism_humanism`, `pol.rationalism_free_thought`, `pol.rationalism_scientific_revolution` | On completion: `grant {freeTech: 1}` (TECH-600) | [science] |

### 3.3 Policies

Each effect is written `kind {params}` (scope; conditions), with the kinds of table 3.6. "On adoption" marks one-shot grants (POL-520); everything else is static. A policy that names several item classes has one effect per class. Scopes follow the number the effect changes: `capital` or `allCities` for numbers computed per city (yields, housing, amenities, loyalty, growth, production, city purchase prices, adjacency, specialists); `units` for unit numbers; `civ` for civilization-level numbers (policy cost, Missionary and Inquisition prices, patronage, upgrades, religious pressure, influence, trade capacity, route yields and Trader immunity, eurekas, great-person points, handlers). Each tree's personality order per civilization is civilizations.md's.

| ID | Name | Slot | Requires | Effects |
|---|---|---|---|---|
| `pol.tradition_opener` | Tradition | opener | — | `yield.flat {yield: culture, amount: 2}` (`capital`); `border.pct {pct: 33}` (`allCities`; CITY-560) |
| `pol.tradition_legalism` | Legalism | A | opener | `special {handler: legalismMonuments, building: bld.monument}` (`civ`; POL-570: up to `LEGALISM_MONUMENTS` free Monuments, at adoption and then in newly founded cities); `cost.pct {class: building, currency: production, pct: -50, item: [bld.monument]}` (`allCities`) |
| `pol.tradition_landed_elite` | Landed Elite | B | opener | `yield.flat {yield: food, amount: 2}` (`capital`); `growth.pct {pct: 10}` (`allCities`) |
| `pol.tradition_monarchy` | Monarchy | C | Legalism | `housing.flat {amount: 2}`, `amenity.flat {amount: 1}` (`capital`); `yield.perPopulation {yield: gold, amount: 1, per: 2}` (`capital`) |
| `pol.tradition_aristocracy` | Aristocracy | D | Landed Elite | `production.pct {class: wonder, pct: 15}` (`allCities`); `production.pct {class: building, pct: 15, district: [dist.theater_square]}` (`allCities`; Acropolis buildings count); `yield.perWonder {yield: culture, amount: 1}` (`allCities`) |
| `pol.liberty_opener` | Liberty | opener | — | `yield.flat {yield: culture, amount: 1}` (`allCities`) |
| `pol.liberty_collective_rule` | Collective Rule | A | opener | On adoption: `grant unit {type: unit.settler, promotionLevels: 0}` (POL-580). `production.pct {class: unitCivilian, pct: 50, item: [unit.settler]}` (`capital`) |
| `pol.liberty_citizenship` | Citizenship | B | opener | On adoption: `grant unit {type: unit.builder, promotionLevels: 0}` (POL-580). `production.pct {class: unitCivilian, pct: 25, item: [unit.builder]}` (`allCities`) |
| `pol.liberty_republic` | Republic | C | Collective Rule | `yield.flat {yield: production, amount: 1}`, `yield.flat {yield: gold, amount: 1}` (`allCities`) |
| `pol.liberty_representation` | Representation | D | Citizenship | `policy.cityPermille {permille: -25}` (`civ`; POL-200); `loyalty.flat {amount: 2}` (`allCities`). On adoption: `grant {eraScore: 3}` (ERA-260) |
| `pol.honor_opener` | Honor | opener | — | `combat.strength {amount: 5}` (`units`; `combat.opponentOwner {is: barbarian}`; attacking or defending); `special {handler: honorKillCulture}` (`civ`; POL-540); `special {handler: honorCampAlert}` (`civ`; POL-560) |
| `pol.honor_warrior_code` | Warrior Code | A | opener | On adoption: `grant greatPerson {class: gp.great_general}` (POL-590). `production.pct {class: unitLand, pct: 15}` (`allCities`) |
| `pol.honor_discipline` | Discipline | B | opener | `combat.strength {amount: 3}` (`units`; `self.class {in: [uclass.melee, uclass.anti_cavalry]}`, `self.adjacentMilitary {min: 1}`; attacking or defending); `xp.pct {domain: land, pct: 50}` (`units`) |
| `pol.honor_military_caste` | Military Caste | C | Warrior Code | `yield.flat {yield: culture, amount: 2}`, `amenity.flat {amount: 1}`, `loyalty.flat {amount: 2}` (`allCities`; `city.garrisoned`) |
| `pol.honor_professional_army` | Professional Army | D | Discipline | `cost.pct {class: upgrade, currency: gold, pct: -33}` (`civ`; units-combat.md UNIT-900); `cost.pct {class: district, currency: production, pct: -50, district: [dist.encampment]}` and `cost.pct {class: building, currency: production, pct: -50, district: [dist.encampment]}` (`allCities`) |
| `pol.piety_opener` | Piety | opener | — | `cost.pct {class: district, currency: production, pct: -50, district: [dist.holy_site]}` and `cost.pct {class: building, currency: production, pct: -50, item: [bld.shrine, bld.temple]}` (`allCities`); `yield.flat {yield: faith, amount: 1}` (`capital`) |
| `pol.piety_organized_religion` | Organized Religion | A | opener | `yield.flat {yield: faith, amount: 1}`, `yield.flat {yield: culture, amount: 1}` (`allCities`; `cityHasBuilding {building: bld.shrine}`); the same two again (`allCities`; `cityHasBuilding {building: bld.temple}`) |
| `pol.piety_mandate_of_heaven` | Mandate of Heaven | B | opener | `yield.fromYield {from: faith, to: culture, pct: 25}` (`civ`; POL-530) |
| `pol.piety_theocracy` | Theocracy | C | Organized Religion | `religionPressure.pct {pct: 25, from: ownStateReligionCities}` (`civ`): passive and trade-route pressure of the civilization's state religion from its cities (religion.md REL-570, REL-580, REL-590); `cost.pct {class: unitReligious, currency: faith, pct: -25}` and `cost.pct {class: inquisition, currency: faith, pct: -25}` (`civ`; REL-610, REL-700) |
| `pol.piety_reformation` | Reformation | D | Mandate of Heaven | `yield.flat {yield: culture, amount: 2}` (`allCities`; `hasDistrict {district: dist.holy_site}`). On adoption: `grant {eraScore: 3}` (ERA-260) |
| `pol.commerce_opener` | Commerce | opener | — | `tradeRoute.capacity {amount: 1}` (`civ`); `yield.flat {yield: gold, amount: 2}` (`capital`) |
| `pol.commerce_mercantilism` | Mercantilism | A | opener | `cost.pct {currency: gold, pct: -20}` for classes `unitLand`, `unitNaval`, `unitCivilian` and `building` (`allCities`); `yield.flat {yield: science, amount: 1}` (`allCities`; `cityHasBuilding {building: bld.market}`); again (`allCities`; `cityHasBuilding {building: bld.bank}`) |
| `pol.commerce_merchant_navy` | Merchant Navy | B | opener | `moves.flat {amount: 1}` and `sight.flat {amount: 1}` (`units`; `self.class {in: [uclass.naval_melee, uclass.naval_ranged]}`); `yield.flat {yield: production, amount: 2}` (`allCities`; `coastal`) |
| `pol.commerce_consulates` | Consulates | C | Mercantilism | `influence.pct {pct: 50}` (`civ`; city-states.md CS-300); `yield.perCityState {yield: culture, amount: 1, minEnvoys: 3}` and `yield.perCityState {yield: gold, amount: 1, minEnvoys: 3}` (`capital`) |
| `pol.commerce_caravan_guilds` | Caravan Guilds | D | Merchant Navy | `tradeRoute.yield {routeKind: international, yield: gold, amount: 2}` and `tradeRoute.yield {routeKind: domestic, yield: production, amount: 1}` (`civ`; to the origin city, TRADE-560); `tradeRoute.plunderImmune {where: ownTerritory}` (`civ`; trade.md TRADE-730: the civilization's Traders cannot be plundered on tiles it owns) |
| `pol.rationalism_opener` | Rationalism | opener | — | `yield.flat {yield: science, amount: 1}` (`allCities`; `hasDistrict {district: dist.campus}`, Seowon included) |
| `pol.rationalism_secularism` | Secularism | A | opener | `specialist.yield {district: any, yield: science, amount: 1}` (`allCities`) |
| `pol.rationalism_humanism` | Humanism | B | opener | `gpp.pct {class: gp.great_scientist, pct: 25}` and `gpp.pct {class: gp.great_engineer, pct: 25}` (`civ`) |
| `pol.rationalism_free_thought` | Free Thought | C | Secularism | `adjacency.flat {district: dist.campus, amount: 1}` (`allCities`; DIST-350; a Seowon counts as a Campus, DIST-020); `tradeRoute.yield {routeKind: international, yield: science, amount: 1}` (`civ`) |
| `pol.rationalism_scientific_revolution` | Scientific Revolution | D | Humanism | `eureka.pct {pct: 10}` (`civ`; TECH-410: eurekas locked after adoption are 40%, 50% with golden Free Inquiry) |

### 3.4 Great Work culture (withdrawn)

Withdrawn: Great Work culture per turn and one-time culture are owned only by great-people.md table 3.4 (`GreatPersonDef.greatWorkCulture`, GP-920); POL-640 reads them. The table number is kept so that later table references stay valid.

### 3.5 Free policy sources

| Source | Trigger | Grant | Owner of the trigger |
|---|---|---|---|
| `won.alhambra` | completion | `freePolicy` 1 | districts-buildings-wonders.md 3.5 |
| `won.forbidden_city` | completion | `freePolicy` 1 | districts-buildings-wonders.md 3.5 |
| `civ.greece` | `CivEraEntered` for `era.classical` | `freePolicy` 1 | civilizations.md |

### 3.6 Effect, grant and condition kinds used by this document

ARCH-470 allows one schema per kind; a kind marked "defined here" is added by this document's rules work package, every other kind is used with the owner's schema.

| Kind | Parameters | Applied by (owner of the schema) |
|---|---|---|
| `yield.flat` | `yield`, `amount` | cities.md CITY-540 (city `Breakdown`s); CITY-550 (scope `civ`, empire totals) |
| `yield.perPopulation` | `yield`, `amount`, `per`: adds the flat part `floor(population / per) x amount` | cities.md CITY-540 (defined here) |
| `yield.perWonder` | `yield`, `amount`: adds the flat part `amount x` the number of completed world wonders in the city | cities.md CITY-540 (defined here) |
| `yield.perCityState` | `yield`, `amount`, `minEnvoys` | cities.md via `countCityStates` (city-states.md table 3.6 names it) |
| `yield.fromYield` | `from`, `to`, `pct`; scope `civ` only: adds to the `to` empire total the civ part `pctOf(F, pct)`, `F` being the civilization's completed `from` empire total of the same yields step | cities.md CITY-550 (POL-530; defined here) |
| `border.pct` | `pct` | cities.md CITY-560 |
| `growth.pct` | `pct` | cities.md CITY-350 |
| `housing.flat`, `amenity.flat` | `amount` | cities.md (CITY-400; amenities CITY-440 to CITY-450) |
| `production.pct` | `class` (cities.md table 3.16), `pct`, optional `item` (list of item IDs), optional `district` (list of district IDs) | cities.md CITY-610; DIST-600 (class `project`) |
| `cost.pct` | `class` (cities.md table 3.16), `currency`, `pct`, optional `item` (list of item IDs), optional `district` (list of district IDs) | cities.md CITY-600 to CITY-710; DIST-120 (class `district`); units-combat.md UNIT-900 (class `upgrade`); religion.md REL-610, REL-700 (`unitReligious`, `inquisition`); great-people.md GP-420 (`patronage`) |
| `specialist.yield` | `district` (type or `any`), `yield`, `amount` | districts-buildings-wonders.md DIST-410, cities.md CITY-310 |
| `adjacency.flat` | `district`, `amount` | districts-buildings-wonders.md DIST-350 |
| `gpp.pct` | `class`, `pct` | great-people.md GP-110 |
| `eureka.pct` | `pct` | technology.md TECH-410 (defined here) |
| `combat.strength` | `amount` | units-combat.md UNIT-530 (table 3.14) |
| `xp.pct` | `pct`; unit filter `domain` (`land`, `naval`) | units-combat.md UNIT-830 (unit filters of table 3.14) |
| `moves.flat`, `sight.flat` | `amount` (movement points, Q4 after load; tiles) | units-combat.md (table 3.14) |
| `loyalty.flat`, `loyalty.occupationImmune` | `amount`; none | loyalty.md table 3.4 |
| `religionPressure.pct` | `pct`, `from` (`religionCities`, `ownStateReligionCities`); scope `civ` | religion.md REL-580 (religion.md table 3.9; distinct from loyalty.md's `loyalty.pressurePct`, LOY-120) |
| `influence.pct` | `pct` | city-states.md CS-300 |
| `tradeRoute.capacity`, `tradeRoute.yield`, `tradeRoute.plunderImmune` | `amount`; `routeKind`, `yield`, `amount` (other parameters at trade.md defaults); `where` (`ownTerritory` here) | trade.md table 3.6 (TRADE-200, TRADE-560, TRADE-730) |
| `policy.cityPermille` | `permille` | culture POL-200 (defined here) |
| `grant` | see the grant table below | as listed there |
| `special` | `handler` (and the handler's parameters): `honorKillCulture`, `honorKillGold`, `legalismMonuments`, `honorCampAlert` (abilities system, ARCH-470; POL-540, POL-550, POL-570, POL-560) | abilities system |

**Item and district filters** of `production.pct` and `cost.pct`: an effect applies to a queue item, purchase or district placement only when its `class` is the item's class and each filter present matches. `item` matches when it contains the item's ID or the ID of the item it uniquely replaces (REG-110). `district` matches: for class `district`, when it contains the placed district type or the type that district replaces (DIST-020, DIST-120); for class `building`, when it contains the district in which the building stands, a unique district counting as the type it replaces (so `dist.theater_square` covers Acropolis buildings). An absent filter matches everything in the class.

| Grant (`grant` effect, ARCH-450) | Parameters | Applied by |
|---|---|---|
| `freePolicy` | `freePolicy: x` (count) | culture (POL-400) |
| `culture` | `amount` (tenths at run time) | culture (POL-060) |
| `gold` | `amount` (tenths at run time) | cities (treasury; POL-550) |
| `eraScore` | `eraScore: n` | eras (ERA-260) |
| `unit` | type or line, `promotionLevels` (great-people.md table 3.6) | units (GP-750; POL-580) |
| `building` | great-people.md table 3.6's schema: `buildings` (ordered list), `cities` (`{kind: target}` here: the `EffectGranted` target city), `goldFallback` | districts (DIST-495; POL-570) |
| `greatPerson` | `class` (a non-prophet class or `highestPoints`) | greatpeople (GP-500; POL-590) |
| `greatWork` | none | culture (GP-900; POL-630) |
| `freeTech` | `freeTech: x` (count) | tech (TECH-600) |

Tables 3.2 and 3.3 write a single-value grant as `grant {name: value}` (the parameter style of POL-400, ERA-260 and TECH-600) and a grant with a parameter object as `grant name {params}` (the style of great-people.md table 3.6, used here for `unit`, `building` and `greatPerson`); both are the one `grant` kind.

| Condition | Parameters | True when | Owner of the schema |
|---|---|---|---|
| `hasDistrict` | `district` | the city has that district (or its unique replacement) completed and active (DIST-030) | defined here |
| `cityHasBuilding` | `building` | the city has that building (a unique counting as the building it replaces) completed and active | great-people.md GP-810 |
| `coastal` | — | the city is coastal (CITY-090) | defined here (districts-buildings-wonders.md uses it too) |
| `city.garrisoned` | — | LOY-210's garrison test holds for the city | loyalty.md table 3.4 |
| `city.acquired` | `in` (list of `CityAcquisition['how']`) | the city's `acquired.how` is in the list | loyalty.md table 3.4 |
| `combat.opponentOwner` | `is: barbarian` | the opposing combatant belongs to `faction.barbarian` | units-combat.md table 3.14 |
| `self.adjacentMilitary` | `min` | at least `min` other military units of the unit's owner stand on adjacent tiles | units-combat.md table 3.14 |
| `self.class` | `in` (list of `uclass` IDs) | the unit's type has one of the listed classes | units-combat.md table 3.14 (listed here with the same meaning; it is an add-only kind file, ARCH-470, and whichever rules work package lands first adds its evaluator, units-combat.md section 6) |

### 3.7 Policy cost reference (POL-200), culture

| k (adopted) | 0 | 1 | 2 | 4 | 9 | 14 | 19 | 24 | 29 | Policies 1 to 20 |
|---|---|---|---|---|---|---|---|---|---|---|
| n = 1 | 20 | 30 | 50 | 110 | 315 | 595 | 930 | 1,315 | 1,740 | 7,780 |
| n = 4 | 25 | 35 | 60 | 125 | 365 | 685 | 1,070 | 1,510 | 2,000 | 8,965 |
| n = 6 | 25 | 40 | 65 | 135 | 395 | 745 | 1,165 | 1,640 | 2,170 | 9,730 |
| n = 8 | 25 | 40 | 70 | 145 | 430 | 805 | 1,255 | 1,775 | 2,345 | 10,510 |
| n = 12 | 30 | 50 | 80 | 165 | 490 | 925 | 1,445 | 2,035 | 2,695 | 12,060 |

Values at `POLICY_COST_MULT` 11 (section 4). If Representation (`m = 25`) applied from the first policy, policies 1 to 20 would cost 8,755 (6 cities), 9,145 (8) and 9,930 (12). In play it applies only after at least three Liberty policies, so these are lower bounds. Free policies (table 3.5) are paid for by none of these sums but still raise `k` (POL-420).

### 3.8 Ruleset fields (`policies.json`, `projects.json`)

| Definition | Fields |
|---|---|
| `PolicyTreeDef` | `id`; `era` (eraIndex); `policies` (5 IDs in slot order); `finisher` (`effects`, `grants`); `aiFocus` (list of `domination`, `science`, `culture`; may be empty) |
| `PolicyDef` | `id`; `tree`; `slot` (`opener`, `A`, `B`, `C`, `D`); `requires` (policy IDs); `effects` (static); `grants` (one-shot) |
| `ProjectDef` for `proj.utopia` (kind `'victory'`, the field names of victory-flow.md 3.7) | `id`; `kind: 'victory'`; `victory: 'culture'`; `tech: null`; `baseCost: 450` (production in JSON, 4,500 tenths after load; `UTOPIA_COST`); `requiresDistrict: 'dist.theater_square'` (its unique `dist.acropolis` counts, DIST-020); `requiresBuilding: null`; `requiresPolicies: 20` (`UTOPIA_POLICIES`); `requiresEraIndex: 4` (`UTOPIA_ERA`); `oncePerCiv: true` (completes at most once per civilization, POL-710 (5)); `onePerCivQueued: true` (at most one city of the civilization holds it in its queue, POL-710 (6)); `onePerCityGroup: null`; `repeats: false`; `purchasable: false` |

## 4. Constants

Policy effect amounts (tables 3.2 and 3.3) are content data in `policies.json` and are tuned there (canonical ruling D4); the constants below are the system values and handler parameters.

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `POLICY_BASE_COST` | 20 | culture | 15 to 30 | canonical ruling A12 |
| `POLICY_COST_MULT` | 11 | culture per k^1.5 | 6 to 14 | canonical ruling A12 (10, from `_check-economy-pacing.md`), amended to 11 by the cross-document economy check to offset the free policies of table 3.5 (section 11) |
| `POLICY_CITY_PERMILLE` | 50 | ‰ of base per city beyond the first | 25 to 100 | canonical ruling A12 |
| `POLICY_COST_ROUND` | 5 | culture | fixed | canonical ruling A12 (`round5`) |
| `POLICIES_PER_TREE` | 5 | policies | fixed | `policies-civs.md` 3.1 |
| `UTOPIA_POLICIES` | 20 | policies | 18 to 24 | canonical ruling A12 |
| `UTOPIA_ERA` | 4 (Industrial) | eraIndex | 3 to 5 | canonical ruling A12; `policies-civs.md` 3.5 |
| `UTOPIA_COST` | 450 | production | 350 to 600 | canonical ruling A12 |
| `CULTURE_WARNING_POLICIES` | 18 | policies | 15 to 19 | canonical ruling A16 |
| `LEGALISM_MONUMENTS` | 3 | Monuments per civilization | 2 to 4 | `policies-civs.md` 3.4 (Civ V: 4) |
| `HONOR_KILL_CULTURE_PCT` | 50 | % of base combat strength | 25 to 100 | `policies-civs.md` 3.4 |
| `HONOR_KILL_GOLD_PCT` | 25 | % of base production cost | 10 to 50 | `policies-civs.md` 3.4 |

`UTOPIA_COST`, `UTOPIA_POLICIES` and `UTOPIA_ERA` are stored once, as `proj.utopia`'s `baseCost`, `requiresPolicies` and `requiresEraIndex` in projects.json (table 3.8), and are not repeated in `data/rules/constants/pol.json` (read as `ctx.rules.constants.POL.<NAME>`, ARCH-760), so each has one tuning point; rules that name them read those fields.

Values owned by other documents and read here: `POW15_X1000` (architecture.md ARCH-590), great-work slots per building (DIST 3.4), each Great Artist's `greatWorkCulture` and one-time culture (great-people.md table 3.4), `GP_BASE_COST_MODERN` (great-people.md, GP-500 fallback), the eureka cap `EUREKA_PERCENT_MAX` (technology.md), era-score moment values (eras-ages.md), the AI culture multipliers (victory-flow.md).

## 5. Edge cases

- **City count changes while culture is banked.** The cost moves with `n` (POL-210): dearer on the turn of a capture, cheaper after a loss (which can emit `PolicyAffordable`, POL-350 (d)). Nothing adopted changes.
- **No adoptable policy** (all 15 Ancient policies held before the Classical era, or all 30): culture keeps banking and free policies wait (POL-430); entering the Classical era then emits `PolicyAffordable` if the pool covers the cost (POL-350 (c)).
- **Greece entering the Classical era.** At most one `PolicyAffordable`: the era check (POL-350 (c)) is the culture system's reaction to `CivEraEntered`, while the free policy arrives as an `EffectGranted` that Greece's handler emits in reaction to the same event (CIV-410), which is processed after every reaction to `CivEraEntered` (breadth-first, ARCH-440); so the era check runs first, and if it emitted, the grant's check (POL-350 (b)) finds `canAdopt` already true and emits nothing.
- **Legalism with Rome.** Rome's founded cities get Rome's own Monument (CIV-700); Legalism's grant to them is skipped by DIST-495 but still counts toward `LEGALISM_MONUMENTS` (POL-570), so for Rome Legalism adds Monuments only in cities that lack one at adoption (captured cities); the discount still helps captured cities.
- **Legalism adopted with more than 3 cities lacking a Monument.** The 3 lowest `CityId`s get one; no later city gets one.
- **Free unit with no room.** When no tile near the capital can take the unit (UNIT-080, searched to `GRANT_PLACE_RADIUS`), GP-750's gold fallback applies: the unit type's cost x `GP_FALLBACK_GOLD_PER_PRODUCTION` gold instead (POL-580). The adoption stands either way.
- **Free great person with nothing on offer.** Warrior Code with every General claimed gives the first offered person of the leading class (GP-500 `highestPoints`); with every non-prophet offer empty, `GP_BASE_COST_MODERN` faith.
- **Discounts and locked costs.** Piety's Holy Site and Honor's Encampment discounts apply to district sites placed after adoption, because a district's cost is locked at placement (DIST-120). Building discounts apply whenever the cost is read (CITY-600), including to an item already in progress.
- **Theocracy without a state religion.** Its pressure bonus does nothing (REL-580 needs a state religion); its price discounts still apply.
- **Scientific Revolution and old eurekas.** A eureka locked at 30% before adoption stays 30% (TECH-410).
- **Rationalism finisher with an empty queue or a complete tree.** TECH-600 applies: cheapest available tech, or the fallback science.
- **Representation with one city.** It changes nothing until `n >= 2`.
- **Honor kill by a unit garrisoned in a city.** Counts (POL-540); only the city's own strike does not.
- **Great Artist with no free slot anywhere.** It cannot be activated (`ERR_GP_SITE`) and waits until a slot exists.
- **Great Works in a pillaged Theater Square.** They stay and give nothing until repaired (POL-640); a new work cannot be placed there (POL-610).
- **Acropolis captured.** It reverts to a Theater Square (content-registry.md section 5) and keeps its Great Works with the new owner (POL-660).
- **Utopia moved between cities.** Removing it from the first city's queue keeps that city's progress (CITY-680) and lets another city queue it from 0; re-queuing it in the first city resumes the stored progress. `cultureVictoryProgress` reports the city that holds it in its queue (POL-820).
- **Utopia blocked at its cost.** A blocked Utopia stops at `UTOPIA_COST`; further production goes to overflow (CITY-620 step 3) and enters Utopia, completing it, in the first production step after the district is active again.
- **Utopia city lost by revolt or ceded in a peace deal.** Progress deleted (CITY-890, CITY-810); the new owner cannot continue it; the `utopia` warning re-arms (POL-740).
- **Utopia while culture victory is disabled.** Not buildable; policies, Great Works and their bonuses work normally.
- **Eliminated civilization.** Its culture state stays in the save but it adopts nothing more; its Great Works went with its cities.

## 6. Interactions

Every kind of table 3.6 is applied by the document named there; beyond that:

- **cities.md (CITY):** culture `Breakdown`s (CITY-530 to CITY-560); applies `yield.perPopulation` and `yield.perWonder` (CITY-540) and `yield.fromYield` (CITY-550, empire faith total completed before the empire culture total, POL-530), defined in table 3.6; applies the item and district filters of `production.pct` and `cost.pct` (CITY-600, CITY-610; table 3.6); city count `n`; Utopia's buildability from its `ProjectDef`, blocking, progress and transfer reset (CITY-590, CITY-670 (e), CITY-680, CITY-810); `settlersTrained` and population, which a granted Settler leaves unchanged (CITY-050, POL-580); the treasury for `gold` grants (POL-550).
- **districts-buildings-wonders.md (DIST):** great-work slots and active state (3.4, DIST-470, DIST-510, DIST-680); the Alhambra and Forbidden City `freePolicy` grants (3.5, 3.10); the district filter of `cost.pct` (DIST-120); Monument creation for Legalism through the `building` grant (DIST-495, POL-570); Utopia blocked while its district is inactive (DIST-310 (2)).
- **technology.md (TECH):** tree unlocks by era (table 3.7); Scientific Revolution (`eureka.pct`) and the Rationalism free tech (TECH-600, `TechResearched {cause: free}`); the Castles eureka counts adopted policies (POL-420).
- **eras-ages.md (ERA):** civ era and `CivEraEntered` (ERA-020); moment row 18 on `PolicyTreeCompleted`; the `eraScore` grant (ERA-260).
- **great-people.md (GP):** Great Work culture and one-time culture (table 3.4, GP-920); the Great Artist's site `greatWorkSlot` and refusal `ERR_GP_SITE` (POL-620); the `greatWork` grant (GP-900, POL-630); free great people (GP-500, POL-590); the `building` grant schema (table 3.6, POL-570); the `unit` grant schema and its application by the units system, with placement and gold fallback (table 3.6, GP-750; POL-580); `cityHasBuilding` (GP-810); patronage prices read `cost.pct` class `patronage` (GP-420).
- **units-combat.md (UNIT):** base strength and cost (POL-540, POL-550); placement of granted units, searched to `GRANT_PLACE_RADIUS` (UNIT-080; POL-580 through GP-750); the `upgrade` cost class (UNIT-900); `combat.strength`, `xp.pct`, `moves.flat`, `sight.flat`, `combat.opponentOwner`, `self.adjacentMilitary`, `self.class` and the unit filter `domain` (table 3.14; POL-540's single-death case, UNIT-570, UNIT-590).
- **loyalty.md (LOY):** `loyalty.flat`, `loyalty.occupationImmune`, `city.garrisoned` and `city.acquired` (table 3.4, which lists the same Honor and Representation effects).
- **religion.md (REL):** `religionPressure.pct {from: ownStateReligionCities}` (REL-580, religion.md table 3.9), the Missionary and Inquisition prices (REL-610, REL-700), class `inquisition`.
- **trade.md (TRADE):** capacity, route yields and Caravan Guilds' `tradeRoute.plunderImmune {where: ownTerritory}` (table 3.6, TRADE-730).
- **city-states.md (CS):** `influence.pct` (CS-300) and `yield.perCityState`.
- **world.md (WORLD):** the `reward.culture` grant (WORLD-550, POL-060); `CampCreated` for `honorCampAlert` (WORLD-130, POL-560).
- **civilizations.md (CIV):** Greece's free policy; Rome's free Monument (CIV-700) beside Legalism; each leader's tree order for the AI.
- **victory-flow.md (VIC):** records the culture victory (POL-700) and issues its warnings with re-arming (POL-740, VIC-640); the setup flag; the `ProjectDef` field names of 3.7 shared with Utopia (table 3.8); score from policies and `lifetime` culture.
- **architecture.md (ARCH):** `culture` system (order 130), round step 8, `CultureSlice`, `AdoptPolicy`, the four culture events, `POW15_X1000`, effect source kinds `policy`, `policyTree`, `greatWork`, the `stats` counters (ARCH-330).
- **Contract additions** (this document's contract work package, ARCH-170): `unitType: UnitTypeId | null` on architecture.md 3.10's `Combatant` (the unit's type for `kind: 'unit'`, null for cities and districts; read by POL-540 and POL-550, because the killed unit is already removed when `CombatResolved` is handled); the `ProjectDef` fields `requiresPolicies`, `requiresEraIndex` and `onePerCivQueued` for kind `'victory'` (table 3.8); the stats key `abilities.legalism_monuments` (POL-570); the event `CampAlerted {civ: CivId, tile: TileIndex}` (owner abilities, Log no, consumers N) in Table 3.10 (POL-560).

## 7. Player-facing information

- **Policy screen** (ui-ux.md): six tree cards in era order. Each shows the opener, the two branches (A then C, B then D) and the finisher, with states distinguished by icon and outline, never colour alone: adopted, adoptable now, affordable later, locked by prerequisite, locked by era ("Unlocks in the Medieval era"). Each policy's tooltip gives its exact effect and, where it can be computed, its current value ("Republic: +6 production, +6 gold now"; "Legalism: 1 free Monument left").
- **Header of the policy screen and HUD culture chip:** culture pool, culture per turn, next policy cost, turns to next policy (`turnsToNextPolicy`, shown as "now" or "-"), unspent free policies, adopted count "x / 30" and the victory counter "x / 20". The chip is highlighted while `canAdopt` is true; it is a reminder, not a blocker (POL-340).
- **Cost tooltip** (`policyCost` `Breakdown`): "Base 20", "Policies adopted (k = 9) +297", "Cities (6, +5% each beyond the first) +79.2", "Rounded to 5 -1.2", "Next policy 395". The policy cost `Breakdown` shows one decimal, an exception to canonical ruling D3's whole-number display, so that its parts visibly sum. Representation appears as its own label on the cities line.
- **Culture tooltip:** the empire culture `Breakdown` with one line per city (expandable to its parts: buildings, adjacency, specialists, wonders, Great Works by name, policies by name, amenity and loyalty percentages) and the civ-scope lines (Mandate of Heaven).
- **City screen:** Great Works panel per building: slots filled and empty, each work's name, artist, era and culture; "Inactive: pillaged" when its building is inactive.
- **Victory screen** (victory-flow.md, ruling A16): for every known major, policies "x / 20", Industrial era reached, and Utopia status (not started; or city, progress / 450 and turns left, "-" while blocked or not first in its queue).
- **Notifications:** policy available (info, `PolicyAffordable`); tree completed (info, own and met civilizations); Great Work created (info); barbarian camp spotted for Honor civilizations (`CampAlerted`, ui-ux.md `campSpotted`, POL-560); culture warnings at 18 policies and Utopia started (alerts, victory-flow.md).
- **Production list:** Utopia shows its POL-710 refusal reason while not buildable, and "Blocked: Theater Square pillaged" (or occupied) while blocked. **Civilopedia:** one entry per tree and per policy, and a concept article on culture, the cost formula and the culture victory.

## 8. AI hooks

The logic lives in ai.md (`ai/policy`); this document supplies the data and selectors.

- **Choose a policy:** score each tree with an adoptable policy: personality rank (4, 3, 2, 1 for the leader's four listed trees in civilizations.md, 0 otherwise) + 3 if the tree's `aiFocus` contains the AI's victory focus + 2 if the next policy completes the tree; stay in an opened tree until it is complete unless a newly unlocked tree scores at least 3 more; within a tree adopt in slot order opener, A, B, C, D (`policies-civs.md` 3.7). An empty `aiFocus` (Commerce) never earns the +3.
- **When:** adopt as soon as `canAdopt` is true, before `EndTurn`; spend free policies at once. The AI never banks.
- **Free great people:** no decision; GP-500 picks the person.
- **Utopia:** a culture-focus AI queues `proj.utopia` on the first turn it is buildable, in its highest-production city that has a Theater Square or Acropolis; other AIs queue it when eligible and no war is planned.
- **Great Artists:** move to the nearest tile owned by an own city with a free slot (site `greatWorkSlot`) and activate at once.
- **Victory denial:** treat a civilization with `CULTURE_WARNING_POLICIES` or more policies, or with Utopia in progress, as close to winning (canonical ruling B11); the city named by `cultureVictoryProgress` is the war target, since capturing it deletes the progress.

## 9. Test scenarios

All amounts in tenths unless stated.

1. **First policy.** Given a civilization with 1 city and `k = 0`, when `policyCost` is read, then it is 200 (20 culture) with parts base 200, adopted 0, cities 0, rounding 0.
2. **Cost with cities.** Given `k = 4` and 6 cities, then the cost is 1,350 (135 culture): base 200, adopted `floor(11 x 8000 / 100) = 880`, cities `floor(1080 x 50 x 5 / 1000) = 270`, rounding 0.
3. **Halves round up; the integer table.** Given `k = 25` and 11 cities, then the cost is 20,950 (2,095 culture): parts 200, 13,750, 6,975 and rounding +25 (2,092.5 rounds up to 2,095). Given `k = 9` and 6 cities, then it is 3,950 (395 culture): parts 200, 2,970, 792 and rounding -12 (396.25 rounds to 395). Given `k = 6` and 11 cities, then it is 2,750 (275 culture): parts 200, `floor(11 x 14697 / 100) = 1616`, 908 and rounding +26, because `POW15_X1000[6]` is 14,697 (real arithmetic would give 272.4995 and 270; POL-200).
4. **Representation.** Given `k = 9`, 8 cities and `pol.liberty_representation` adopted, then `m = 25` and the cost is 3,700 (370 culture; parts 200, 2,970, 554, rounding -24); without Representation it is 4,300.
5. **Culture step and notification.** Given `culture = 300`, `C = 55`, `k = 1`, 2 cities (cost 350) and an adoptable policy, when step 8 runs, then `culture = 355`, `lifetime` rises by 55 and `PolicyAffordable` is emitted; when the next step runs with no adoption, `culture = 410` and no event is emitted.
6. **Adoption.** Given scenario 5's state after its first step (`culture = 355`), when the civilization sends `AdoptPolicy {policy: pol.tradition_opener}`, then `culture = 5`, `policies` ends with `pol.tradition_opener`, `PolicyAdopted {free: false}` is emitted, the capital's culture `Breakdown` gains the part "Tradition +20" (2 culture) and the next cost is 550 (`k = 2`, 2 cities).
7. **Free policy first.** Given `freePolicies = 1` and `culture = 4000`, when `AdoptPolicy` succeeds, then `freePolicies = 0`, `culture = 4000` and `PolicyAdopted {free: true}`; the next cost uses `k` + 1.
8. **Refusals.** Given a Classical-era civilization with 1 city and `pol.tradition_opener` only, when it sends `AdoptPolicy {pol.commerce_opener}`, then `ERR_POL_TREE_LOCKED` (Medieval); when it sends `AdoptPolicy {pol.tradition_monarchy}`, then `ERR_POL_REQUIRES` naming `pol.tradition_legalism`; with `culture = 100` against a cost of 300, `AdoptPolicy {pol.tradition_legalism}` gives `ERR_POL_CULTURE`.
9. **Legalism.** Given cities with IDs 5, 9, 12 and 20 where only city 9 has a Monument, when Legalism is adopted, then cities 5, 12 and 20 get Monuments (three `BuildingCompleted`), `abilities.legalism_monuments = 3`, a city founded later gets none and its Monument costs 250 (25 production, 50% of 50). Given instead cities 5 and 9 where only city 9 has a Monument, when Legalism is adopted, then city 5 gets one (counter 1); the next two cities the civilization founds each get one when founded (counter 2, then 3); a city it captures meanwhile gets none; the third city founded after adoption gets none.
10. **Tree completion.** Given a civilization with four Tradition policies, when it adopts `pol.tradition_aristocracy`, then the events are `PolicyAdopted`, then `PolicyTreeCompleted {tree: ptree.tradition}`; `treesCompleted = [ptree.tradition]`; the capital's housing rises by 2 (finisher) on top of Monarchy's 2; Great Artist points get +25%; and eras-ages.md moment row 18 gives 2 era score if the civilization is among the first 3 civilizations to complete Tradition. Given four Rationalism policies and a current research, when it adopts the fifth, then the events include, in this order, `PolicyAdopted`, `PolicyTreeCompleted {tree: ptree.rationalism}`, `EffectGranted` (`freeTech`) and `TechResearched {cause: free}` for the current research.
11. **Honor kill culture.** Given Honor's opener, when the civilization's Archer kills a barbarian Swordsman (base strength 35) with a ranged attack, then `culture` and `lifetime` rise by 175; when its city strike kills a Warrior, nothing is gained.
12. **Mandate of Heaven.** Given an empire faith total of 230, then the empire culture `Breakdown` has the part "Mandate of Heaven +57" (5.7 culture).
13. **Great Work placement and yield.** Given a city with an Amphitheater and an Art Museum, both empty and active, when `person.homer` is activated on a tile the city owns, then a Great Work fills the Amphitheater's first slot, city culture rises by 20 and `culture` and `lifetime` rise by 400 (Homer's one-time 40, POL-060); when `person.michelangelo` is activated there, the work takes the Amphitheater's second slot and city culture rises by 40. When an enemy then pillages the Theater Square district, both works give 0 and a new Great Artist in that city is refused with `ERR_GP_SITE`.
14. **Great Works change hands.** Given that city is captured, then both works belong to the captor; if the captor razes it instead, both are deleted.
15. **Utopia eligibility.** Given 20 adopted policies, `tech.scientific_theory` known, city A with a Theater Square and city B without, then Utopia is buildable in A and refused in B with `ERR_POL_UTOPIA_DISTRICT`; with 19 policies it is refused everywhere with `ERR_POL_UTOPIA_POLICIES (19, 20)`; with A's queue holding Utopia, a city C with a Theater Square is refused with `ERR_POL_UTOPIA_QUEUED`.
16. **Utopia win.** Given Utopia at 4,300 of 4,500 in city A and A's production toward it 250, when the production step runs, then Utopia completes, `ProjectCompleted` is emitted, `stats[owner]['victory.utopia'] = 1` and victory-flow.md records a culture victory for A's owner on this turn. After `ContinueAfterVictory`, Utopia is refused in every city of that owner, a city with a Theater Square included, with `ERR_VICTORY_UTOPIA_DONE` (POL-710 (5)).
17. **Utopia captured.** Given Utopia at 3,000 of 4,500 in city A, when A is captured and later recaptured, then A's progress record for Utopia is gone and the owner starts again from 0.
18. **Warnings.** Given a met rival with 17 policies, when it adopts its 18th, then every major receives `VictoryWarning {kind: 'culture'}` stage `policies` once; when the rival's city first puts production into Utopia, every major receives stage `utopia` with progress, cost and turns left. After that city is captured and the rival restarts Utopia in another city, stage `utopia` is issued again.
19. **Scientific Revolution.** Given `pol.rationalism_scientific_revolution`, when a eureka triggers outside a golden Free Inquiry age, then the tech's locked percentage is 40.
20. **Discipline adjacency.** Given Discipline, a full-HP own Swordsman S at axial `(0,0)`, own Archer A at `(-1,0)` (adjacent to S, distance 2 from W), and a full-HP Warrior W of a civilization at war with it at `(0,1)`, all on flat land with no river, when S attacks W, then S's strength `Breakdown` has "Discipline +3" and no flanking part (A is not adjacent to W); total 38. Given the same full-HP S and W with A at `(-3,0)` instead, when S attacks W, then there is no Discipline line; total 35.

    ```
     A(-1,0)   S(0,0)    .(1,0)
          .(-1,1)   W(0,1)
    ```

21. **Honor kill gold.** Given the Honor finisher (and so the opener), when the civilization's Swordsman kills an enemy civilization's Swordsman (cost 70) in melee, then its gold rises by 175 (`pctOf(700, 25)`) and its culture by 175 (POL-540); when it kills a barbarian Swordsman, its gold rises by 0 and its culture by 175.
22. **Free policy from a wonder.** Given 1 city, `k = 1` (cost 300), `culture = 100`, `freePolicies = 0` and an adoptable policy, when the civilization completes `won.alhambra`, then `freePolicies = 1` and `PolicyAffordable {civ}` is emitted; the next adoption is free and the cost after it is 500.
23. **Granted unit.** Given `settlersTrained = 0` (Settler cost 65) and a capital whose City Center holds no civilian, when the civilization adopts `pol.liberty_collective_rule`, then the events are `PolicyAdopted` (cost paid) and `EffectGranted` (grant `unit {type: unit.settler, promotionLevels: 0}`, target the capital), followed by the units system's `UnitCreated` for a Settler on the capital's City Center (GP-750, UNIT-080); `settlersTrained` stays 0 and the capital's population is unchanged. Given instead that no tile within `GRANT_PLACE_RADIUS` of the capital's City Center can take a Settler, the adoption still stands, no Settler is created, the civilization's gold rises by 2,600 (65 x `GP_FALLBACK_GOLD_PER_PRODUCTION` 4 = 260 gold, GP-750) and `settlersTrained` stays 0.
24. **Two Utopias in one step.** Given civilizations 1 and 2 each with Utopia at 4,400 of 4,500 and production toward it 250, when the production step runs, then civilization 1's Utopia completes, `VictoryAchieved {civ: 1, type: 'culture'}` is emitted and the step stops: civilization 2's city receives no production and its Utopia does not complete.
25. **PolicyAffordable on an era and on a city loss.** Given Tradition, Liberty and Honor complete (`k = 15`), 1 city (cost 6,600) and `culture = 7000`, when the civilization enters the Classical era, then `PolicyAffordable` is emitted (Piety unlocks). Given `k = 1`, 2 cities (cost 350), `culture = 300` and an adoptable policy, when one of its cities is captured, then the cost is 300 and `PolicyAffordable` is emitted; when it instead founds a third city, the cost stays 350 and nothing is emitted.
26. **Culture victory switched off.** Given `victories.culture` is false and a civilization meeting POL-710 (2) to (6), then Utopia is refused with `ERR_POL_UTOPIA_DISABLED`; when that civilization adopts its 18th policy, no `VictoryWarning` is issued.
27. **Utopia blocked.** Given Utopia at 2,000 of 4,500 in city A, production toward it 250 and A's Theater Square pillaged, when the production step runs, then progress is 2,250 and Utopia does not complete. Given instead progress 4,400, no overflow and an enemy military unit on A's Theater Square, when the production step runs, then progress is 4,500, overflow 150 and Utopia does not complete; when the unit has left before the next production step, that step adds 400 (250 + 150) and Utopia completes.
28. **Free great person.** Given Honor's opener, the General offer not empty and 40 artist, 10 scientist and 0 general points, when the civilization adopts Warrior Code, then it recruits the first offered Great General with method `free` and its point pools are unchanged. Given every Great General is claimed, the same adoption gives the first offered Great Artist (`highestPoints`). Given Liberty's fifth policy is adopted with 40 scientist and 40 artist points, the finisher gives the first offered Great Scientist (class order breaks the tie, GP-500).
29. **Honor camp alert.** Given civilization 1 with Honor's opener and civilization 2 without it, both having explored tile T and neither seeing it, and civilization 3 with Honor's opener that has not explored T, when world creates a camp on T (`CampCreated {tile: T}`), then civilization 1's `seen[T]` shows the camp and `VisibilityChanged {civ: 1}` then `CampAlerted {civ: 1, tile: T}` are emitted, each with `seenBy` `[1]`, and the human playing civilization 1 gets a `campSpotted` card jumping to T (ui-ux.md UI-730); civilization 2's `seen[T]` is unchanged, civilization 3 explores nothing, and no other `CampAlerted` is emitted.

## 10. Out of scope

- Civ VI civics tree, governments, policy cards and slots, and Dark or Golden Age cards (decisions.md defaults).
- Civ V ideologies (Freedom, Order, Autocracy); the Patronage, Aesthetics and Exploration trees (Patronage's city-state role is folded into Commerce).
- Tourism, Civ VI's tourism victory, `world-systems.md`'s lifetime-culture victory.
- Great Work types (writing, art, music), theming, moving, trading or selling works, wonder Great Work slots, archaeology.
- Culture per citizen (the economy check's canonical value is none); culture conversions.
- Removing, swapping or re-buying policies; a "policy saving" option (banking is always on); an auto-adopt queue.
- The Civ V AI's 75% policy-cost discount and any difficulty multiplier on the cost (POL-220).
- Choosing the free great person from Warrior Code or the Liberty finisher (GP-500 gives the first offered person); stored free recruits.
- Religious Tolerance and Free Religion; faith-bought military units; free-policy wonders other than Alhambra and Forbidden City.

## 11. Derivation

- **Trees and structure.** `policies-civs.md` 3.1 and 3.4: six Civ V trees compacted to opener + 4 + free finisher, prerequisites A, B from the opener, C from A, D from B, no exclusivity (Brave New World), unlock by the civilization's own era. Six trees is the registry's fixed count (REG-300). Thirty adoptable policies against 20 needed keeps Civ V's "after 20, keep buying" and lets any four complete trees win.
- **Effects.** `policies-civs.md` 3.4, keeping its flat yields because they do not compound (the Rationalism complaint). Tradition's border bonus is `border.pct` +33, the equivalent of Civ V's -25% tile cost (1 / 0.75). Legalism keeps the report's free Monuments ("free Monument in first 3 cities": Civ V's free culture building in the first 4 cities, cut back because "free monuments" were blamed for Tradition's dominance), counted as 3 Monuments rather than the first 3 cities: the capital normally has its own Monument before the first policy (the economy check's first policy lands at T19, when that Monument completes), so counting the capital would leave 2, while Civ V's capital also gained a building; later-founded cities are served, as in the franchise, with one stats counter. Its Monument discount helps captured cities. Piety's slot C is named Theocracy because religion.md 3.5 cut "Religious Unity" as a belief. Warrior Code and the Liberty finisher give a free great person through great-people.md GP-500 (the first offered General; the first offered person of the class in which the civilization leads), Civ V's free great person made automatic like every other free person. The Honor finisher's +3 loyalty uses loyalty.md's `city.acquired {in: [captured]}`: it rewards conquest, so ceded, joined, returned and liberated cities do not count. Discipline uses units-combat.md's `self.adjacentMilitary`, which counts any own military unit, ships included, as Civ V's Discipline did.
- **Cost formula.** Canonical ruling A12: Civ V's shape (`25 + (3k)^2.01`, x `1 + 0.1 (n - 1)` in BNW, verified in Unciv) with exponent 1.5 so that 20 policies fit in about 160 turns, +5% per city instead of 10 to 30% (the four-city meta), and base 20 (the economy check's first policy lands at T19 for every profile, when the first Monument completes; the report's turn 7 came from its own culture curve, which the economy check replaced). The economy check raised the multiplier from 6 to 10 because the canonical yields give the culture civilization 1.9 times the culture the report assumed: at 10 its 20th policy landed at T160 (median T158 over 10 layouts) and Utopia at T169 (T160 to T173), with non-culture civilizations at 13 to 15 policies. That model had no free policies and gave every Great Work the same flat culture. The cross-document economy check re-ran it with table 3.5's free policies (Forbidden City, Alhambra, Greece's Classical policy) and great-people.md table 3.4's per-artist culture: at 10 the culture civilization's 20th policy came at T150.5 (Greece T148, before civilizations.md's T150 flag) and Utopia at T161 (Greece T160), on ruling A17's T160 median floor, with the fastest layouts at T154 to T157 and the culture win 11 to 15 turns ahead of the science win (the economy check had about 6). It raised the multiplier to 11, amending ruling A12: 20th policy T158.5 (Greece T157.5) and Utopia T168.5, T170.5 with DIST's district base of 75 (districts-buildings-wonders.md section 11); non-culture civilizations' victory turns do not move. A re-run for this document (`research/_work/spec/culture-policies/freepol_all.py` on the economy check's `pacesim.py`, 10 layouts, district base 75; its culture profile completes Forbidden City at about T126 and never builds Alhambra, so Alhambra's policy was also forced in at its modelled completion turn) agrees within 3 turns. At 10: 20th policy T155 (149 to 160) and Utopia T168 (161 to 175); with Alhambra's policy T152 and T164; with Greece's as well T150 and T162. At 11: T161.5 (158 to 166) and T172 (169 to 177); with Alhambra's policy T157.5 and T168.5; with Greece's as well T156 and T168. At either value the science-focused civilization's win stays at T175 to T176, domination at T128 in the crude model, and the other profiles hold 10 to 15 policies when the culture civilization adopts its 20th (weak 10, science 12, domination 13, balanced 15; testing-balance.md N23: 10 to 15). Each free policy is worth about 2 to 5 turns at the 20th policy (at 10 and district base 60: T158 with no free policy, T153 with Forbidden City's, T148.5 with Alhambra's too); 11 puts the 20th policy back on the calibration target (testing-balance.md `POLICY_TARGET_TURN`, T160) and the culture win 3 to 7 turns before the science win, as in the economy check. The economy check's cost list (at 10) showed 360 for `k = 9` at 6 cities and 8,890 for 20 policies because it rounded halves down; `round5` rounds halves up, giving 365 and 8,895 at 10 and 395 and 9,730 at 11 (table 3.7). Representation halves the per-city part (Civ V's -33%, deepened).
- **Free policies** count toward `k` and the victory (`policies-civs.md` 3.1), which caps their value (the Civ V Poland lesson); their effect on the culture pace is offset by `POLICY_COST_MULT` 11 (cost formula above). **Banking** is Civ V "policy saving" made permanent; the report asks for a reminder, not a forced modal.
- **Great Works.** Kept because DIST and the registry give slots (Civ VI's 2 / 3 / 1, artist classes merged) and the economy simulation drew 32 culture from them for the culture civilization at T200. The per-work and one-time culture values are great-people.md's (table 3.4; see its Derivation); this document only places the works and counts their culture.
- **Honor numbers.** Kill culture is Civ V's "culture equal to the killed barbarian's strength", halved for Civ VI's strength scale and extended to every enemy because Honor "does not help with early conquest"; gold per kill is Civ V's lowest-rated finisher (4.54), kept at 25% and joined by loyalty for conquered cities.
- **Utopia.** Ruling A12: 20 policies (two thirds of the 30 adoptable, like Civ V's 5 of 9 trees) and an Industrial-era tech so that no early freak win happens (the simulated culture civilization enters the Industrial era at about T134, T137 to T140.5 median in this document's re-runs at district base 60 and 75, so the 20th policy, not the era, is what opens Utopia), cost 450 instead of the report's 800 because the economy check measured 11 turns at about 42 production in the culture civilization's best city at T160 (800 took 19 to 32 turns); this document's re-run at `POLICY_COST_MULT` 11 gives 10 turns (8 to 18) at about 48 production. With the free policies counted and the multiplier at 11, the culture win lands at T168.5 to T172 median (the cross-document economy check and this document's re-run, cost formula above; in the re-run at district base 75 the fastest layouts finish at T164 to T169, and a civilization that also holds Alhambra's or Greece's free policy at T168 to T168.5 median), inside ruling A17's T160 to T185. Theater Square requirement, no purchase and capture counterplay are `policies-civs.md` 3.5 (Civ V cannot hurry Utopia).
- **Warnings.** Ruling A16 sets 18 policies and Utopia started, replacing the report's alert at 15 policies; the two culture stages are read as separate warnings, since Utopia needs 20 policies anyway.

## 12. Tuning notes

- **Watch** (nightly simulation, canonical ruling A17): the culture-focus AI's 20th policy (target T150 to T170) and Utopia completion (median T160 to T185); non-culture AIs' policy count when the culture AI reaches 20 (target 10 to 15); first policy turn (target T15 to T22; the economy check gives T19 for every profile); tall (4 cities) against wide (8 to 9 cities) culture civilizations within 10 turns at the 20th policy; each tree's share of all adoptions (none above 30% or below 8%); Monuments granted by Legalism per adopting civilization (expect 2 to 3) and Tradition's share of first policies; Utopia build time (target 9 to 13 turns); the 20th-policy turn of culture-focused civilizations holding free policies (Greece, Forbidden City, Alhambra) against those holding none (the model gives about 2 to 5 turns earlier per free policy; flag a gap above 10); Great Works per game per profile; Honor kill culture as a share of a domination AI's culture (flag above 25%).
- **Move first:** `POLICY_COST_MULT` for the 20th-policy turn (the economy check moved it from T141 to T160 going from 6 to 10, about 5 turns per step of 1; the free-policy re-run moved it 6.5 turns going from 10 to 11); `UTOPIA_COST` for the gap between the 20th policy and the win; culture building values in DIST before the formula if non-culture civilizations get too close; `POLICY_CITY_PERMILLE` only if tall and wide drift more than 10 turns apart; `LEGALISM_MONUMENTS` if Tradition's share of first policies exceeds 40%; individual policy amounts in `policies.json` for tree shares. Do not lower `POLICY_BASE_COST` to move the first-policy turn: it is canonical ruling A12, and the first policy waits on the first Monument, not on the base cost.
- **Do not move** `UTOPIA_POLICIES` or `UTOPIA_ERA` without a planner decision: they are canonical ruling A12.
