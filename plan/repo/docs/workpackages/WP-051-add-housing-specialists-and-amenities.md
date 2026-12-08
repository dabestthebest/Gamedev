# WP-051: Add housing, specialists and amenities

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-050](WP-050-grow-and-purchase-city-borders.md) |
| Unblocks | [WP-052](WP-052-account-for-gold-upkeep-and-bankruptcy.md), [WP-055](WP-055-build-district-buildings-and-projects.md), [WP-062](WP-062-buy-and-grant-social-policies.md) |
| Human checkpoint | PT-2 |
| Owned rules | `CITY-300..CITY-330`, `CITY-400..CITY-510` |

## Scope and deliverables

Verify citizen reassignment when slots disappear, housing thresholds, luxury assignment and weariness.

- **Owns in the game repo:** `src/rules/cities/**/!(slice|commands|events).ts`, `tests/unit/rules/cities/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-051-add-housing-specialists-and-amenities.test.ts`, `docs/progress/log/WP-051.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/cities.md](../design/cities.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Specialists

Canonical input: [cities.md](../design/cities.md#25-specialists).

- **CITY-300** A district's slots are the sum of `specialistSlots` (DIST building data: 1 per building of the seven specialty district types, DIST-410) of its active buildings (DIST-470), at most `SPECIALIST_SLOTS_MAX`; a district that is not active (DIST-030: pillaged, or an enemy military unit on its tile) has 0; the City Center, `dist.aqueduct` and `dist.entertainment_complex` have none.
- **CITY-310** A specialist yields its district type's specialist yield (DIST table 3.1, quoted in table 3.9; a unique district uses the type it replaces, REG-110) plus every `specialist.yield` effect for that type (DIST table 3.3).
- **CITY-320** `SetSpecialists {city, district, count}` names a district tile of the city: `count` from 0 to its slots sets and locks that many; `-1` removes the lock. Valid only while locked citizens stay within the population. Locked districts are stored in `City.specialistLocks` (sorted TileIndex list).
- **CITY-330** When slots fall below a district's specialists, the count drops to the slots (locked or not).

### 2.7 Housing

Canonical input: [cities.md](../design/cities.md#27-housing).

- **CITY-400** **Housing** = `floor(housingT10 / 10)`, where `housingT10` sums water housing (CITY-090), every applicable `housing.flat` effect (table 3.7) and the housing value (tiles-improvements.md) of every unpillaged improvement in the territory.
- **CITY-410** **Housing multiplier** `H` (ruling B1, table 3.5), with `h` = housing and `p` = population: 100 when `p < h`; 25 when `h <= p <= h + HOUSING_CAPPED_BAND`; 0 when `p >= h + HOUSING_CAPPED_BAND + 1`. Housing never removes population.

### 2.8 Amenities and war weariness

Canonical input: [cities.md](../design/cities.md#28-amenities-and-war-weariness).

- **CITY-440** **Need** = `max(0, ceil(population / 2) - AMENITY_FREE)`.
- **CITY-450** **Available luxury types** of a civilization: the luxury-class resources R (REG 3.3) with `availableCopies(state, ctx, civ)[R] >= 1` (tiles-improvements.md TILE-450: own sources by TILE-430, City Centers included, CITY-080; suzerainty and deals as `resource.copy` effects, with DIP-680's delivery rule). Cities does not recount sources, deals or suzerainty itself. Each type gives `LUXURY_AMENITY` to up to `LUXURY_CITIES + r` cities (`r` = `luxury.reach` effects, the Aztec ability). Allocation: types in ruleset order; each type goes to one city at a time, each time the city without it with the lowest current surplus (`amenity.flat` effects plus luxuries given so far, minus its war-weariness allocation and its need), then higher population, then lower ID, until it reaches its limit or every city. Extra copies add nothing.
- **CITY-460** **Amenities** = applicable `amenity.flat` effects (table 3.8) + luxury allocation - war-weariness allocation (CITY-500). **Surplus** = amenities - need; the level comes from table 3.6.
- **CITY-470** The level's yield modifier is a `yield.pct` part (source kind `amenities`) in the percentage step of production, gold, science, culture and faith, never food; its growth modifier is `A` in CITY-350.
- **CITY-480** A city in **Unrest** does not grow, cannot queue, complete or buy a Settler, and spawns rebels under world.md (`City.rebelTurn`).
- **CITY-490** **War weariness** (`Civ.warWeariness`, integer): after each `CombatResolved` between two civilizations at war, each side that is a major civilization gains `roundHalfUp((base + death) x eraPercent, 100)`: `base` = `WAR_WEARINESS_HOME` if the defending tile is in its territory, else `WAR_WEARINESS_ABROAD` (always `ABROAD` for an attacker whose target is a city or district); `death` = `WAR_WEARINESS_DEATH` if its unit died; `eraPercent` = `WAR_WEARINESS_ERA_PERCENT[eraIndex]` (table 3.13). Combat involving barbarians or a Free City adds nothing. Stats counter `cities.ww_combat_turn` (ARCH-330) records the turn of its last such combat.
- **CITY-500** A civilization loses `L = floor(warWeariness / WAR_WEARINESS_PER_AMENITY)` amenities. A city is **captured** here when `acquired.how` is `captured` (not `returned`, `liberated`, `revolted`, `joined` or `ceded`). A city's cap is its need (CITY-440), or `WAR_WEARINESS_CAPTURED_CAP_MULT x` need if captured. Cities are ordered: captured first, then higher population, then lower ID. Each pass gives at most 1 amenity loss to each city in that order, skipping cities at their cap, and stops as soon as `L` is placed; passes repeat until `L` is placed or every city is at its cap; the remainder is not applied.
- **CITY-510** **Decay** (round step 19): at war with any major or city-state, -`WAR_WEARINESS_DECAY_WAR` unless `cities.ww_combat_turn` is this turn; otherwise -`WAR_WEARINESS_DECAY_PEACE`. Each `PeaceMade` involving it: -`WAR_WEARINESS_PEACE_DROP` at once. Never below 0.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-051-AC1 — Package outcome.** Verify citizen reassignment when slots disappear, housing thresholds, luxury assignment and weariness.
2. **WP-051-AC2 — `CITY-300`, `CITY-310`, `CITY-320`, `CITY-330`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-051-AC3 — `CITY-400`, `CITY-410`, `CITY-440`, `CITY-450`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-051-AC4 — `CITY-460`, `CITY-470`, `CITY-480`, `CITY-490`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-051-AC5 — `CITY-500`, `CITY-510`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-051-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-051` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-051.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
