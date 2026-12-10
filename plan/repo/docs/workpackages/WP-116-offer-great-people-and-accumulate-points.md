# WP-116: Offer great people and accumulate points

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-103](WP-103-apply-ages-and-dedications.md), [WP-114](WP-114-accumulate-faith-and-found-pantheons.md) |
| Unblocks | [WP-134](WP-134-recruit-pass-and-patronize-great-people.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-010..GP-250` |

## Scope and deliverables

Check point sources, offers and cost scaling in round order.

- **Owns in the game repo:** `src/rules/greatpeople/**/!(slice|commands|events).ts`, `tests/unit/rules/greatpeople/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-116-offer-great-people-and-accumulate-points.test.ts`, `docs/progress/log/WP-116.md`.
- **Shared consumers:** city point breakdown and round snapshot (`cities/gpp.ts`, `cities/system.ts`), policy availability for implemented `gpp.*` effects (`culture/availability.ts`), and strict validation of named Eureka grants (`data/ruleset.ts`). The existing `GP` namespace carries cost and conversion constants. The three existing `gpp.*` schemas keep their payloads and drop their deferral markers as the corresponding appliers land.
- **Approved policy regressions:** update the WP-062 acceptance test and browser smoke test for Humanism, with Warrior Code retaining unavailable-policy coverage.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/great-people.md](../design/great-people.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Classes and roster

Canonical input: [great-people.md](../design/great-people.md#21-classes-and-roster).

- **GP-010** There are exactly seven classes (table 3.1), in this **class order**: `gp.great_scientist`, `gp.great_engineer`, `gp.great_merchant`, `gp.great_general`, `gp.great_admiral`, `gp.great_prophet`, `gp.great_artist` (writer, artist and musician merged). Every class except the Great Prophet has a unit type.
- **GP-020** The roster is the 64 people of table 3.4: 10 per non-prophet class (2 per era, Classical to Modern) and 4 Great Prophets. Each exists once per game. Roster order is row order within a class.
- **GP-030** A recruited person is **claimed** for the rest of the game: `greatPeople.claimed[person] = {civ, turn, city}`, with `turn` the turn of recruitment and `city` the city its unit appeared in (GP-600), or null for a prophet or when no unit was created. Whatever happens to its unit or civilization, a claimed person is never offered again.
- **GP-040** Only living major civilizations hold points, recruit, pass, patronize or own great-person units.
- **GP-050** **Content lint** (CI, run on `great-people.json` with `techs.json`): it fails if any person's `eureka` grant names a tech whose eureka trigger (technology.md table 3.4) contains a `great_person` predicate (today `tech.education` and `tech.rocketry`), because recruiting a great person would already have boosted it.

### 2.2 Points

Canonical input: [great-people.md](../design/great-people.md#22-points).

- **GP-100** Each living major has one pool per class, `greatPeople.points[civ][class]` (T10), starting at 0.
- **GP-110** A city's points per turn for a class are its `gpp[class]` `Breakdown` (round step 2), in ARCH-470 order: base parts of DIST-400 (`GPP_PER_DISTRICT` per active specialty district of the class, `GPP_PER_BUILDING` per active building in it); flat parts from `gpp.flat` effects of scope `thisCity` and from `gpp.perDistrict` effects; one percentage step, `floor(subtotal x (100 + P) / 100)` with `P` the sum of the class's `gpp.pct` effects that apply to the city (civilization-scope `gpp.pct` effects, such as the Tradition finisher, Commerce and Humanism, apply in every city's percentage step); a `clamp` at 0. No other percentage applies: none for amenities, loyalty or ages (this rule; cities.md CITY-540 adds no part to `gpp`) and none for difficulty (VIC-160).
- **GP-120** A civilization's points per turn for a class are its cities' totals plus its civilization-level `gpp.flat` effects (scope `civ`, `CivYieldSnapshot.gpp`). No `gpp.pct` effect applies to civilization-level `gpp.flat`.
- **GP-130** Round step 12 `greatPeople` does, in order: (1) auto-recruit (GP-320); (2) for each living major in CivId order and each class in class order, add the round's points to the pool, or, if the class is closed for it (GP-150), convert the round's points and the whole pool to faith (GP-150); (3) prophet claims (GP-460); (4) availability notices (GP-360).
- **GP-140** Lump points (`gpPoints` from district projects, DIST-610; `prophetPoints` from Stonehenge, DIST-880; policy or ability grants) are added when their `EffectGranted` is applied; for a class closed for the civilization they convert to faith at once (GP-150). After a `prophetPoints` grant, a prophet-eligible civilization whose prophet points reach the current cost claims the prophet at once (GP-330, method `points`).
- **GP-150** A class is **closed** for a civilization when no person of it can still come to it: a non-prophet class whose offer is empty (all 10 claimed); the Great Prophet once the civilization has claimed one or the prophet offer is empty (GP-210). Converting `x` tenths of points emits an `EffectGranted` faith grant of `floor(x x GP_FAITH_PER_POINT_PCT / 100)` tenths of faith into `Civ.faith` (source kind `system`, id `greatPeopleConversion`); converted points leave the pool. Closed points convert only in step 12.2 (GP-130) and when lump points arrive (GP-140): a claim, a founding or a `WorldEraStarted` converts nothing by itself (religion.md REL-270).
- **GP-155** (withdrawn: see GP-150.) There is no conversion sweep when a class closes: closed points convert only in step 12.2 (GP-130) and when lump points arrive (GP-140), as religion.md REL-270 states.
- **GP-160** Points leave a pool only by recruitment, conversion or elimination; they never move with a captured city.

### 2.3 Offers and costs

Canonical input: [great-people.md](../design/great-people.md#23-offers-and-costs).

- **GP-200** The **offer** of a non-prophet class (`greatPeople.offers[class]`) is the unclaimed people of the lowest era that still has one, in roster order: two people, or one after the other is claimed; empty once all 10 are claimed (the class is **exhausted**).
- **GP-210** The **prophet offer** is the first unclaimed prophet in roster order while `prophetsClaimed < prophetCap` and the world era index (`eras.world`, ERA-030) is at most `PROPHET_LAST_WORLD_ERA`; otherwise empty. `prophetCap = min(4, maxReligions)`, religion.md's religion limit for the game (REL-200); `prophetCap - prophetsClaimed` is religion.md's `openSlots` (REL-210).
- **GP-220** Offers are recomputed after every claim and every `WorldEraStarted`. When a class's offer changes, `GreatPersonOffered {cls, people}` is emitted and every civilization's `passed` entries of that class are removed. Game creation sets each class's two Classical people and Confucius, without events.
- **GP-230** The **cost** of a non-prophet person P in whole points is `floor(GP_BASE_COST[era(P)] x GP_ERA_AHEAD_PCT[d] / 100)`, `d = max(0, eraIndex(P) - max(worldEraIndex, GP_ERA_AHEAD_MIN_WORLD_ERA))` (table 3.2); `cost10 = cost x 10`. It is recomputed on every read and changes only with the world era.
- **GP-240** The offered prophet costs `PROPHET_COST_FIRST` while `prophetsClaimed = 0`, else `PROPHET_COST_BASE + PROPHET_COST_STEP x prophetsClaimed` (20, 45, 60, 75; ruling B3); its `cost10` is that cost x 10. religion.md REL-220 reads these constants.
- **GP-250** Costs are equal for every civilization; nothing modifies them. Modifiers act on points (GP-110) and patronage prices (GP-420).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-116-AC1 — Package outcome.** Check point sources, offers and cost scaling in round order.
2. **WP-116-AC2 — `GP-010`, `GP-020`, `GP-030`, `GP-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-116-AC3 — `GP-050`, `GP-100`, `GP-110`, `GP-120`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Points (GP-110). Given A's only city R has Campus, Library, University, Theater Square, Amphitheater and the Oracle, A has a civilization-scope `gpp.pct` +25 effect for scientists and 180 tenths of scientist points, when step 12 runs, then R contributes 62 tenths of scientist points (`floor(50 x 125 / 100)`: Campus, Library, University 30 + Oracle 20) and 40 of artist points, and A's scientist pool is 242.
4. **WP-116-AC4 — `GP-130`, `GP-140`, `GP-150`, `GP-155`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Stonehenge (GP-140). Given A holds 8 prophet points, has claimed no prophet and `prophetsClaimed` is 1 (cost 45) with `prophetCap` 3, when A completes Stonehenge and receives 37 prophet points (DIST-880), then A claims Zoroaster at once, in the production step, with 0 prophet points left.
5. **WP-116-AC5 — `GP-160`, `GP-200`, `GP-210`, `GP-220`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-116-AC6 — `GP-230`, `GP-240`, `GP-250`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Era-ahead (GP-230). Given the world era is Classical and the scientist offer is Aryabhata and Omar Khayyam, when costs are read, then each is 65. Given world era Ancient and offer Euclid and Hypatia, then 25. Given world era Medieval and only Modern scientists left, then 1,817.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-116` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-116.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
