# WP-072: Compute adjacency and active district effects

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-054](WP-054-place-districts-and-lock-construction-costs.md) |
| Unblocks | [WP-055](WP-055-build-district-buildings-and-projects.md) |
| Human checkpoint | PT-2 |
| Owned rules | `DIST-330..DIST-440` |

## Scope and deliverables

Assert exact adjacency per neighbor and output changes as enemy occupation or pillage disables the district.

- **Owns in the game repo:** `src/rules/districts/**/!(slice|commands|events).ts`, `src/rules/cities/economy.ts` (DIST-370 city yield integration), `src/rules/cities/specialists.ts` (DIST-410 active specialist yields), `src/rules/effects/kinds/yield.fromAdjacency.ts`, `data/schema/effects/yield.fromAdjacency.schema.json`, `data/rules/constants/dist.json`, `tests/unit/rules/districts/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-072-compute-adjacency-and-active-district-effects.test.ts`, `docs/progress/log/WP-072.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/districts-buildings-wonders.md](../design/districts-buildings-wonders.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.6 Adjacency

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#26-adjacency).

- **DIST-330** Each specialty district has an **adjacency value** computed from its six neighbours with the rows of table 3.2 for its type. Each neighbour tile matches at most one row: the first matching row in the table's order. The district's own tile adds the "own tile" rows (Commercial Hub river) once. A row's value is added once per matching neighbour.
- **DIST-340** Source ownership: rows naming a district, a City Center or a world wonder count only districts, sites and wonders owned by the same civilization as the district being scored (any of its cities); rows naming terrain, relief, features, natural wonders, resources and improvements count regardless of the tile's owner. Sites count as districts. Pillaged districts and pillaged improvements count. A resource counts only if visible to the scoring civilization.
- **DIST-350** The adjacency value, in tenths, is the sum of the matched row values plus every `adjacency.flat` effect for that district type (for example culture-policies.md's Free Thought), clamped at a minimum of 0. It is never rounded. An active district adds its adjacency value to its city's yield of the district's adjacency yield type (table 3.1).
- **DIST-360** The adjacency value is a pure function of the map, the district and sites set and the owner's effects. It is recomputed whenever read and may be cached in `DerivedCache` (ARCH-290). The same function, given extra assumed districts, scores pins and plans (DIST-940).
- **DIST-370** The Shipyard (table 3.4), the Madrasa (civilizations.md), the Free Inquiry golden bonus and high-adjacency historic moments (eras-ages.md) read a real district's adjacency value, never a hypothetical one.

### 2.7 District effects

Canonical input: [districts-buildings-wonders.md](../design/districts-buildings-wonders.md#27-district-effects).

- **DIST-400** Every active specialty district gives its city `GPP_PER_DISTRICT` great-person points per turn of its class (table 3.1); every active building in it gives `GPP_PER_BUILDING` more of the same class, except Entertainment Complex buildings. great-people.md accumulates them.
- **DIST-410** Specialist slots: each active building in a Campus, Holy Site, Theater Square, Encampment, Commercial Hub, Harbor or Industrial Zone (or their uniques) gives its district 1 specialist slot; the district itself gives none. Each specialist yields its district's specialist yield (table 3.1) plus any `specialist.yield` effects (tier-3 buildings, table 3.4). Assignment, food consumption and the citizen manager (cities.md CITY-240) are cities.md's; slots of an inactive district are 0.
- **DIST-420** District maintenance (table 3.1) and building maintenance (table 3.4) are charged in gold every round in step 4 `gold` (cities.md) for every complete district and every building, pillaged or not. Sites cost nothing.
- **DIST-430** The Aqueduct, while active, sets its city's water housing to `max(water + AQUEDUCT_HOUSING_BONUS, AQUEDUCT_HOUSING_MIN)`, where `water` is the City Center's water housing from cities.md (5 fresh water, 3 coastal, 2 none). The Entertainment Complex, while active, gives its city `+1` amenity. Other housing and amenity sources are in table 3.4 and the wonder table; the thresholds that turn them into growth and yield effects are cities.md's.
- **DIST-440** Flags read by other documents: the Encampment tile (for land military units) and the Harbor tile (for ships) are spawn tiles as units-combat.md UNIT-080 defines them, the only definition (CITY-650); a complete Harbor lets its city build naval units (UNIT-060, CITY-590); a complete Commercial Hub or Harbor (pillaged or occupied included; sites excluded) makes its city a trade-capacity city, once per city (TRADE-200); a Theater Square or Acropolis allows Utopia (culture-policies.md); an Industrial Zone with a Factory allows space components (victory-flow.md). Encampment combat is units-combat.md's; destination trade yields and city-state envoy bonuses per district type are trade.md's and city-states.md's.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-072-AC1 — Package outcome.** Assert exact adjacency per neighbor and output changes as enemy occupation or pillage disables the district.
2. **WP-072-AC2 — `DIST-330`, `DIST-340`, `DIST-350`, `DIST-360`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-072-AC3 — `DIST-370`, `DIST-400`, `DIST-410`, `DIST-420`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-072-AC4 — `DIST-430`, `DIST-440`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-072-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-072-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-072` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-072.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
