# WP-074: Repair and transfer district infrastructure

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-055](WP-055-build-district-buildings-and-projects.md) |
| Unblocks | [WP-074a](WP-074a-complete-district-planning-and-wonder-site-lifecycle.md) |
| Human checkpoint | PT-2 |
| Owned rules | `DIST-630..DIST-710`, `DIST-900..DIST-910`, `DIST-970..DIST-980` |

## Scope and deliverables

Resolve district pillage, repairs, unique district transfers and the chop cap.

- **Owns in the game repo:** `src/rules/districts/**/!(slice|commands|events).ts`, `tests/unit/rules/districts/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-074-repair-and-transfer-district-infrastructure.test.ts`, `docs/progress/log/WP-074.md`.
- **Contract integration (only for this package's rules):** `src/rules/api.ts`, `src/rules/cities/founding.ts`, `src/rules/cities/production.ts`, `src/rules/engine/treasury.ts`, `src/rules/tech/system.ts`, `src/rules/tiles/improvements.ts`, `src/rules/tiles/sites.ts`, `src/rules/world/villages.ts`, `src/client/ui/economyChoices.ts`, `tests/unit/client/economyChoices.test.ts`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/districts-buildings-wonders.md](../design/districts-buildings-wonders.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.11 Pillage and repair

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#211-pillage-and-repair).

- **DIST-630** `Pillage {unit, tile}` (owner: districts, architecture.md 3.9) on a district tile is valid when the unit may pillage under units-combat.md (military unit, movement left, at war with the tile's owner, naval coastal raid for an adjacent coastal tile) and the district is complete, is not a City Center or Encampment, and has an unpillaged target. Wonders and sites cannot be pillaged. On a tile with an improvement the command is passed to tiles-improvements.md. The unit-side refusals and their order are units-combat.md UNIT-970's (`ERR_UNITS_CANNOT_PILLAGE`, `ERR_CS_UNIT_FORBIDDEN`, then this document's `ERR_DIST_NOT_AT_WAR` and `ERR_DIST_NOTHING_TO_PILLAGE`), also for improvement tiles passed to tiles-improvements.md.
- **DIST-640** Target order: the unpillaged building latest in the district's `buildings` list; when no unpillaged building remains, the district itself. One command pillages one target and sets its `pillaged` flag. Movement cost is units-combat.md's; the heal amount is DIST-650's.
- **DIST-650** Loot (table 3.8) goes to the pillaging civilization only if it is a major civilization; this major-only rule applies to all pillage loot, improvements included (TILE-920): city-states, Free Cities and barbarians gain none. With `L = PILLAGE_LOOT_BASE + PILLAGE_LOOT_PER_ERA x e` (e = the pillager's eraIndex), the district itself gives L of its loot yield, a building gives `pctOf(L, PILLAGE_BUILDING_PCT)`; gold loot is multiplied by `PILLAGE_GOLD_MULT`. A target whose loot yield is none (the Entertainment Complex and its buildings) gives no loot. The `Pillage` handler credits the loot to the pillaging civilization in the order gold, faith, culture, science, skipping every zero amount, all before it emits `Pillaged`: gold and faith with the engine helpers `addGold(state, ctx, pillager, amount, 'pillage')` and `addFaith(state, ctx, pillager, amount, 'pillage')` (ARCH-450, the only writers of `Civ.gold` and `Civ.faith`; they emit no event, `Pillaged` reports the change); culture and science, whose fields the districts system (order 90) may not write (the culture pool belongs to culture, order 130, and the research bank to tech), as `EffectGranted` events with source `{kind: 'system', id: 'pillage', civ: pillager, city: null}`: culture as `culture {amount}` (POL-060, applied by culture to the culture pool and its lifetime total), science as `science {amount}` (applied by tech: `amount` is added unchanged to the research bank, `overflow`, TECH-310, with no `ResearchGranted`, since `Pillaged` reports the loot; `amount` is the optional parameter of great-people.md's `science` grant (table 3.6, GP-730)). Every amount is in tenths. Improvement loot (TILE-920, always gold) is credited the same way, through `addGold`; a pillage with no loot calls no helper and emits no grant. The pillaging unit's heal `H` is 0 for a coastal raid (UNIT-800); otherwise `PILLAGE_HEAL_ENTERTAINMENT` when the target is an Entertainment Complex or one of its buildings, else units-combat.md's `PILLAGE_HEAL` (UNIT-800). The `Pillage` handler applies it by calling units-combat.md's `healUnit(state, ctx, unit, H)` (UNIT-800), which stops at full health; `Pillaged {tile, target, id, by, unit, loot, healed}` is emitted, `healed` being the value `healUnit` returns.
- **DIST-660** An Encampment is never pillaged. When units-combat.md emits `DistrictCaptured` for an Encampment, the districts system sets the Encampment and all its buildings to pillaged; its owner does not change.
- **DIST-670** A pillaged district or building is restored by a repair item `{kind: 'repair', tile, building}` (`building: null` for the district) in its city's queue. A building repair is valid only if its district is not pillaged or the district's repair is earlier in the same queue. Repair costs: district `round5T10(pctOf(District.cost, REPAIR_COST_PCT))`, building `round5T10(pctOf(buildingCost, REPAIR_COST_PCT))` (table 3.4 cost). On completion (production or purchase; cities.md calls `completeRepair`, DIST-980 (6)) the flag clears and `DistrictRepaired {tile, building}` is emitted. Completing an Encampment's district repair restores its HP: units-combat.md's reaction to `DistrictRepaired` with `building: null` sets `District.hp` to `ENCAMPMENT_MAX_HP` (UNIT-680, UNIT-690); the districts system never writes `District.hp`. Repair items can be bought with gold at the cities.md purchase price (CITY-700) when not blocked; never with faith.
- **DIST-680** A pillaged or inactive district or building gives none of its effects (yields, adjacency yield, great-person points, specialist slots, housing, amenities, AoE, project eligibility) but still counts for adjacency sources, DIST-160, DIST-170, the discount counts, trade capacity (DIST-440), city combat strength (units-combat.md) and eureka counts (TECH-430). Its maintenance continues (DIST-420). The DIST-440 flags: spawn tiles follow units-combat.md UNIT-080 alone (CITY-650) and this document adds no condition: an Encampment is a spawn tile only while its HP is above 0, so never while captured and unrepaired (UNIT-680, UNIT-690), and no unit may be placed on a tile an enemy unit holds (UNIT-080's stacking checks); naval production needs a complete Harbor in any state (UNIT-060, CITY-590); Utopia and space components may be queued while their district (and the Factory) is complete in any state, but are blocked (DIST-310, CITY-670) while that district or the Factory is pillaged or occupied.

### 2.12 Capture and raze

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#212-capture-and-raze).

- **DIST-710** When a city changes owner (`CityTransferred`), its districts, sites (with locked cost and progress), buildings and pillage flags pass to the new owner. Unique districts and buildings convert by their `builtAs` record (civilizations.md CIV-140), applied by the districts system's reaction to `CityTransferred`: an item whose `builtAs` is a unique of civilization U takes the type `builtAs` (for a building, the ID) when the new owner is U, else the type `builtAs` replaces; every other item keeps its type. `builtAs` itself never changes.

### 2.15 Chopping cap

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#215-chopping-cap).

- **DIST-900** The yield of one chop or harvest (tiles-improvements.md decides which actions, which yield type and which city receives it) is the chop base `round5T10(pctOf(c1(specialty, e), CHOP_PCT_OF_DISTRICT_COST))` tenths, with e the eraIndex (civ era, ERA-040) of the builder's owner: 20 / 35 / 45 / 60 / 70 / 85 production (table 3.7). Because the district cost stops rising in the Modern era, so does the chop; this is the chopping cap. This rule is the only definition of the amount and `CHOP_PCT_OF_DISTRICT_COST` the only constant that tunes it. Its single implementation is `chopBase(ctx, eraIndex)` in `rules/tiles` (TILE-710, exported by TILE-280), not in `rules/districts`, because `rules/tiles` (system order 50) may not import values from `rules/districts` (order 90, ARCH-100); `rules/districts` and the UI read it from there, and no other module computes a chop amount.
- **DIST-910** No percentage modifier ever applies to chop or harvest production (wonder, district, unit or golden-age bonuses included). Chop production entering an item counts as production toward that item; when it completes the item, the excess follows the cities.md overflow rule.

### 2.17 Exports (ARCH-100, ARCH-450 (a))

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#217-exports-arch-100-arch-450-a).

- **DIST-970** **Write ownership.** The `districts` system (order 90) writes only `state.districts` and the `wonders` system (order 100) only `state.wonders` (ARCH-450). Every change another system makes to these slices goes through the exports of DIST-980, DIST-990 and DIST-497, which architecture.md Table 3.1b lists; reads use the selectors (DIST-930) or the slices directly (ARCH-100). No export writes a `City`, `Tile` or `Civ` field itself: the queue, `City.progress`, `overflow`, citizens and worked tiles are cities.md's, and each export's caller applies those consequences (CITY-580, CITY-620, CITY-630, CITY-690); the refund of production stored toward a granted building is applied by cities.md's reaction to `BuildingCompleted` (DIST-495). Tile clearing and roads go through tiles-improvements.md's exports (DIST-270). The districts and wonders systems' own commands (`Pillage`, `SetPin`) and reactions (building grants DIST-495, project points DIST-610, `DistrictCaptured` DIST-660, `CityTransferred` DIST-710 and DIST-720, `CityRemoved` DIST-730) need no export.
- **DIST-980** **Exports of `rules/districts`.** Each writes only `state.districts`, emits only the events named and returns nothing unless stated:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-074-AC1 — Package outcome.** Resolve district pillage, repairs, unique district transfers and the chop cap.
2. **WP-074-AC2 — `DIST-630`, `DIST-640`, `DIST-650`, `DIST-660`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-074-AC3 — `DIST-670`, `DIST-680`, `DIST-710`, `DIST-900`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Capture of a unique district. Given Korea's city with a Seowon (locked cost 350, test 2's discounted variant) and a Library, when Rome captures it, then the district type is `dist.campus` while its `builtAs` stays `dist.seowon`, its cost is 350, its Library remains, and its adjacency uses rows C1 to C4; when Korea recaptures the city, the type is `dist.seowon` again with rows S0 and S1 (DIST-710, CIV-140).
4. **WP-074-AC4 — `DIST-910`, `DIST-970`, `DIST-980`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Exports write only their slice. Given a city-state city S on turn 1 during `createGame` with an empty City Center, when city-states.md CS-080 calls `appendBuilding(state, ctx, S, bld.ancient_walls)`, then S's City Center `buildings` is `[{id: bld.ancient_walls, builtAs: bld.ancient_walls, pillaged: false, turn: 1}]`, no event is emitted and no `City` field changes (DIST-497). Given city Y with a Campus site on tile X at 700 of 750 tenths, when cities.md calls `setSiteProgress(state, ctx, X, 750)`, then the site has 750 and is still not complete and no event is emitted; when it then calls `completeDistrict(state, ctx, X)`, then the district is complete, `DistrictCompleted {city: Y, district: dist.campus, tile: X}` is emitted, and Y's queue and `overflow` are unchanged by the export (DIST-980 (3), (4)).
5. **WP-074-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-074-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-074` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-074.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
