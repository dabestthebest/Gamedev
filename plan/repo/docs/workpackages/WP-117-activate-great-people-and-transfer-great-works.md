# WP-117: Activate great people and transfer great works

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-063](WP-063-apply-policy-effects-and-great-work-slots.md), [WP-117a](WP-117a-apply-great-person-research.md), [WP-117b](WP-117b-apply-great-person-range-grants.md), [WP-117c](WP-117c-apply-great-person-auras.md), [WP-117d](WP-117d-great-person-legacies.md), [WP-117e](WP-117e-wonder-production-grants.md), [WP-117f](WP-117f-great-person-unit-grants.md), [WP-117g](WP-117g-activation-refusal-contract.md), [WP-133](WP-133-buy-with-faith-and-apply-belief-effects.md), [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Unblocks | [WP-027a](WP-027a-activate-great-people-in-the-browser.md), [WP-121](WP-121-expose-world-dashboards-and-event-notices.md), [WP-124](WP-124-resolve-world-system-and-diplomacy-decisions.md), [WP-124h](WP-124h-plan-great-people.md), [WP-124n](WP-124n-expose-great-person-planning-selectors.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-600..GP-720`, `GP-740`, `GP-790`, `GP-870..GP-960` |

## Scope and deliverables

Activate legal persons, reject invalid previews, and verify aura, great-work transfer and production refund effects.

The tech-side research grant consumers (GP-730 and GP-770) are installed by WP-117a, and WP-117b installs the unit-side range grant consumer (GP-780). Verify that activation emits their grants below.

WP-117c owns the aura provider (GP-850 and GP-860); this package verifies that retirement removes its source (GP-870).

WP-117d owns the legacy provider (GP-800 and GP-810); this package verifies that activation preserves the legacy.

WP-117e owns the city-side wonder production grant consumer (GP-760).

WP-117f owns the unit grant consumer (GP-750).

- **Owns in the game repo:** `src/rules/_generated/registry.ts`, `src/rules/{cities,culture}/system.ts`, `src/rules/greatpeople/**/!(slice|commands|events).ts`, `tests/unit/rules/greatpeople/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-117-activate-great-people-and-transfer-great-works.test.ts`, `docs/progress/log/WP-117.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/great-people.md](../design/great-people.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 Great-person units

Canonical input: [great-people.md](../design/great-people.md#28-great-person-units).

- **GP-600** A non-prophet recruitment creates one unit of the class's type through `createUnit` (`UnitCreated`, cause `greatPerson`) in the spawn city (GP-610), by UNIT-080's civilian rule; failing a tile there, the other cities in spawn order; failing all, no unit (the person stays claimed; its legacy applies).
- **GP-610** **Spawn order**: the civilization's cities by this round's points of the class (the yields selector when recruited during a turn), descending, then city ID. The spawn city is the first that satisfies the person's site (table 3.3); for `anywhere`, or if none does, the first city.
- **GP-620** Great-person units follow units-combat.md table 3.2 (movement 4, sight 2, embark with `abl.embark_land`, no upkeep). They use the civilian slot (UNIT-120), have no strength, experience or promotions, cannot attack or be attacked, never expire, and are created with full movement. A captured unit is removed (UNIT-760); a removed or disbanded unit's person stays claimed with its legacy.
- **GP-630** `greatPeople.units[unit] = {person}` is written at creation and deleted by the reaction to its `UnitRemoved`.

### 2.9 Activation

Canonical input: [great-people.md](../design/great-people.md#29-activation).

- **GP-700** `ActivateGreatPerson {unit}` (for Generals and Admirals: "Retire") is valid when the unit is the civilization's own great-person unit (`ERR_GP_NOT_GREAT_PERSON`), it is the civilization's turn, `moves > 0` (`ERR_GP_NO_MOVES`), and the unit's tile satisfies the person's site (table 3.3; `ERR_GP_SITE {site, district}`, `district` null for sites without one).
- **GP-710** The **target city** is the own city owning the unit's tile (every site except `anywhere`, which has none). Any tile the city owns counts: City Center, district, land or water.
- **GP-720** Effects: `GreatPersonActivated {civ, person, unit, tile}`; each grant of the person's Activation column as an `EffectGranted` (source kind `greatPerson`, id the person) in column order, applied by the system of table 3.6, with amounts computed now; the unit is removed (`UnitRemoved`, cause `consumed`). Each `EffectGranted` has `target = {kind: 'city', city: the target city (GP-710)}`, or `{kind: 'civ', civ}` for persons whose site is `anywhere`; the range grants `promote` and `heal` (GP-780) instead have `target = {kind: 'tile', tile: the unit's tile, civ}`.
- **GP-730** **Science** grant `{pct, perMountain, perNaturalWonder}`: `p = pct + perMountain x M + perNaturalWonder x W`, where `M` is the number of tiles with relief `ter.mountain` adjacent to the target city's complete Campus or Seowon tile (natural-wonder and wonder tiles with that relief included; 0 without a Campus) and `W` is the number of natural-wonder tiles (`Tile.naturalWonder` set) within 3 tiles of the target city's City Center, whoever owns them, that the civilization has explored (`isExplored`, MAP-040). `scienceBase10` is the lowest base cost in tenths (technology.md table 3.2) among the techs the civilization does not know whose era index is at least the civilization's `eraIndex` (ERA-040); if there is none, the cost of its next Future Tech (TECH-700). The grant adds `floor(scienceBase10 x p / 100)` to the research bank (`overflow`, TECH-310) and emits `ResearchGranted {civ, amount, cause: 'greatPerson'}`. When the optional `amount` parameter is present, the grant adds `amount` unchanged to the bank (`overflow`, TECH-310) and emits no `ResearchGranted` (districts-buildings-wonders.md DIST-650's science pillage loot, which `Pillaged` reports); `pct`, `perMountain` and `perNaturalWonder` are then ignored. No great person's grant carries `amount`. TECH-470's eureka fallback is unchanged.
- **GP-740** **Buildings** are granted in list order to the target city by districts-buildings-wonders.md DIST-495: no production, unlock techs ignored, a unique replacement instead (REG-110: `bld.madrasa` for `bld.university`), and a building skipped under DIST-495's conditions (the entry's required tech of table 3.6 not known, the building or its replacement already present, its district missing, a site or pillaged, its Requires building missing, buildings granted earlier from the same list counting); each granted building emits `BuildingCompleted`. The gold fallback applies per target city: when `goldFallback` is true and every listed building was skipped in a city, the civilization gains the last listed building's base cost x `GP_FALLBACK_GOLD_PER_PRODUCTION` gold for that city (DIST-495). Production stored toward a granted building (`city.progress['building:B']`) is not lost: districts-buildings-wonders.md DIST-495, which owns the rule (ruling F8), refunds it to the city's `overflow` in full, uncapped, as DIST-800 does for wonders; a queue item for the granted building is removed at the start of the city's next production step (CITY-670). A granted walls building adds its wall HP by UNIT-730, as any completed walls building does (75 up to the new maximum).
- **GP-750** **Units** name a type or an upgrade line (units-combat.md table 3.4). A line gives its newest type available to the civilization (UNIT-050: tech, resource slots, uniques). It appears at the target city by UNIT-080 for its kind; a granted Trader's home is the target city. If no type of the line is available or no tile is found, the civilization gains the named type's cost, or for a line its first type's cost, x `GP_FALLBACK_GOLD_PER_PRODUCTION` gold. A `unit` grant whose target is a civilization (culture-policies.md POL-580 for a civilization without a city) finds no tile and pays the gold fallback.
- **GP-760** **Wonder production** goes to the target city's wonder site that is first in its queue, else the one with the most progress (ties: DIST table 3.5 order): `floor(cost10 x pct / 100)`, `pct` being the matched percentage when the wonder's era is listed, else the other. No modifier applies; cities.md applies it in its reaction to `EffectGranted` through `setWonderProgress` and, when progress reaches the cost and the site is not blocked, `completeWonder` (DIST-780, DIST-990, CITY-680).
- **GP-770** **Eurekas**: a named eureka follows TECH-450 (known or boosted: TECH-470 fallback); each random eureka is a separate TECH-460 draw restricted to the listed eras, an empty pool giving the fallback. The tech system applies an activation's eurekas in grant order. Each random eureka draws `rng.int(0, poolSize - 1)` from the stored `greatPeople` stream (architecture.md Table 3.12), one draw per random eureka, its pool computed after the previous eureka of the same activation was applied; an empty pool draws nothing.
- **GP-780** **Range grants** affect own units within `GP_EFFECT_RANGE` of the unit's tile (its own included): `promote N` calls `grantPromotionLevel` (UNIT-860) N times on each military unit of the domain (land: every non-ship, embarked included; naval: ships); `heal` sets their HP to 100. The units system applies both grants in its reaction to each `EffectGranted` (units-combat.md UNIT-865), in ascending `UnitId`; `heal` ignores the tile, supply and movement conditions of normal healing and emits `UnitHealed` with the HP gained.
- **GP-790** **Loyalty A/B** (whole loyalty) is applied by loyalty.md LOY-260: A to the target city and B to every other own city whose City Center is within `GP_LOYALTY_RANGE` of the target city's City Center, each capped at `LOYALTY_MAX`, `lastDelta` unchanged. **Tiles N** calls `claimTiles(targetCity, N, 'reward')` (CITY-200). **Envoys N** grants unspent envoys (`EnvoysEarned`, source `greatPerson`).

### 2.10 Legacy effects

Canonical input: [great-people.md](../design/great-people.md#210-legacy-effects).

- **GP-800** A person's Legacy column lists permanent effects, active for the claiming civilization from recruitment while it is alive, whether the unit is activated, lost or still waiting. They are static effects selected by `claimed`, source kind `greatPerson`, so each changed number names the person in its `Breakdown`.
- **GP-810** "Every city with B" means each city of the civilization with an active B; a unique counts as the building it replaces.

### 2.11 Great Generals and Great Admirals

Canonical input: [great-people.md](../design/great-people.md#211-great-generals-and-great-admirals).

- **GP-850** **Aura.** A living Great General gives each land military unit of its civilization within `GP_AURA_RANGE` whose type's era index (UNIT-020) is from the era index of the unit's person (table 3.4, the person in `greatPeople.units[unit].person`; not the registry era of `unit.great_general`) to that plus `GP_AURA_ERA_SPAN`: `+GP_AURA_STRENGTH` combat strength in every combat (UNIT-530 part named after the person) and `+GP_AURA_MOVES` movement when its movement is computed in range (UNIT-030: movement reset, creation). A Great Admiral does the same for ships, with the era index of its own person. Embarked land units get the General's aura, not the Admiral's; cities and Encampments get none.
- **GP-860** Auras never stack: at most one General and one Admiral aura per unit (the qualifying great-person unit with the lowest ID). Auras work embarked and in any territory.
- **GP-870** Retiring applies the Activation column and removes the unit, ending its aura.

### 2.12 Great Works

Canonical input: [great-people.md](../design/great-people.md#212-great-works).

- **GP-900** A Great Artist's activation emits grant `greatWork` (first in its Activation column; its target is the target city, its source the person); culture-policies.md's culture system creates a `GreatWork` (`person` = the artist) in the target city and emits `GreatWorkCreated` (POL-630). One activation creates exactly one Great Work; nothing else creates one.
- **GP-910** The work takes the target city's first free slot in building order Amphitheater, Art Museum, Broadcast Center (2, 3 and 1 slots, DIST table 3.4); only active buildings in a Theater Square or Acropolis have free slots (POL-610). The site `greatWorkSlot` holds when the city owning the unit's tile has `greatWorkSlotFor(city) != null` (culture-policies.md POL-820, which returns that building); any tile of that city counts.
- **GP-920** A Great Work yields its artist's `greatWorkCulture` (table 3.4 "GW culture per turn") per turn to its city, as a culture part named after the work, while its building is active (DIST-510); culture-policies.md POL-640 applies it and keeps no table of its own, so table 3.4 is the only source of these values. An artist's one-time culture is the `culture` grant in its Activation column (POL-060).
- **GP-930** After creation, Great Works are culture-policies.md's (capture, razing, policy bonuses). They are never moved, traded or themed.

### 2.13 Elimination and transfers

Canonical input: [great-people.md](../design/great-people.md#213-elimination-and-transfers).

- **GP-950** On `CivEliminated` the civilization's pools and its `passed` and `autoEligible` entries are deleted; victory-flow.md removes its units; its people stay claimed and its legacies end.
- **GP-960** A captured city keeps buildings great people granted (DIST-710); nothing else of this system moves with it.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-117-AC1 — Package outcome.** Activate legal persons, reject invalid previews, and verify aura, great-work transfer and production refund effects.
2. **WP-117-AC2 — `GP-600`, `GP-610`, `GP-620`, `GP-630`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Spawn (GP-610). Given A's cities R (Theater Square, Amphitheater, Art Museum: 3 artist points; all 5 slots full) and S (Theater Square, Amphitheater: 2 artist points; free slots), when A recruits Valmiki, then his unit appears in S. Given instead that S's slots are full too, then it appears in R, the first city in spawn order.
3. **WP-117-AC3 — `GP-700`, `GP-710`, `GP-720`, `GP-730`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Science (GP-730). Given A's civ era is Renaissance, A does not know Horseback Riding (90), the cheapest tech A does not know of the Renaissance era or later costs 355, and the target city's Campus touches 2 Mountains, when Galileo activates there, then `p` is 60 (20 + 20 x 2), 2,130 tenths (`floor(3550 x 60 / 100)`) go to A's bank and `ResearchGranted {civ: A, amount: 2130, cause: 'greatPerson'}` is emitted. Given instead Darwin activates in a city with 2 explored natural-wonder tiles within 3 tiles, A in the Industrial era with cheapest qualifying tech 675, then `p` is 120 and 8,100 tenths go to the bank.
4. **WP-117-AC4 — `GP-740`, `GP-750`, `GP-760`, `GP-770`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Building grants (GP-740). Given a city with a Workshop and a Factory, when James Watt activates there, then A gains 1,060 gold (4 x 265). Given Arabia's city with a Campus and no buildings, when Newton activates there, then it gains a Library and a Madrasa. Given a city R with a Campus, a Library, 1,200 tenths stored on a University and the queue [`won.great_library`, `bld.university`], when Newton activates in R, then R gains the University (`BuildingCompleted`), all 1,200 stored tenths go to R's `overflow`, uncapped (DIST-495, ruling F8), and at the start of R's next production step the University item leaves the queue (CITY-670).
5. **WP-117-AC5 — `GP-780`, `GP-790`, `GP-800`, `GP-810`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Legacy (GP-800). Given A has 3 cities, two with a Library, when A recruits Hypatia, then each of those two shows "+1 science (Hypatia)" from the next yields computation; when Hypatia activates in the third city (Campus, no Library), then it gains a Library and +3 science.
6. **WP-117-AC6 — `GP-850`, `GP-860`, `GP-870`, `GP-900`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Aura (GP-850, GP-860). Given Hannibal Barca (Classical) at G and A's units in the map below (axial coordinates from G: M (1, 0), W (0, -1), K (-1, 1), S1 (-2, 0), S2 (3, 0)), when each is attacked, then S1 and M show "+5 Hannibal Barca" and W, K and S2 do not; at movement reset S1 has 3 movement (base 2 + 1). Given a second Classical General is adjacent to S1, then S1 still gets +5 once. In the map the middle row is an odd row of the odd-r storage (ruling B8), so it is drawn shifted right by half a hex against the even rows above and below it; the axial coordinates are authoritative.
7. **WP-117-AC7 — `GP-910`, `GP-920`, `GP-930`, `GP-950`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Great Work (GP-900, GP-910, GP-920). Given R has an Amphitheater with 1 of 2 slots used and an Art Museum with 3 free slots, when Valmiki activates on any tile R owns, then a Great Work fills the Amphitheater's second slot and R gains a culture part of 3; when Homer activates in R, then his work fills the Art Museum's first slot, R gains a culture part of 2 and A gains 40 culture (POL-060). Given a city whose slots are all full, an artist there is refused with `ERR_GP_SITE {site: greatWorkSlot}`.
8. **WP-117-AC8 — `GP-960`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-117` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-117.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
