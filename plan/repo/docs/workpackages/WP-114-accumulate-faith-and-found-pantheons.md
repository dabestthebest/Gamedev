# WP-114: Accumulate faith and found pantheons

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-071](WP-071-transcribe-world-system-ruleset-data.md), [WP-103](WP-103-apply-ages-and-dedications.md), [WP-114a](WP-114a-register-great-prophet-constants.md) |
| Unblocks | [WP-115a](WP-115a-calculate-city-followers.md), [WP-116](WP-116-offer-great-people-and-accumulate-points.md), [WP-131](WP-131-found-and-enhance-a-religion.md), [WP-121b](WP-121b-expose-pantheon-picker.md), [WP-124b](WP-124b-choose-ai-pantheons.md) |
| Human checkpoint | PT-3 |
| Owned rules | `REL-010..REL-290` |

## Scope and deliverables

Check faith accrual, pantheon unlock and prophet limits; use a fixture Prophet for founding in WP-131.

Land the pantheon blocker together with the WP-121b browser picker and the WP-124b AI choice.

- **Owns in the game repo:** `src/rules/religion/**/!(slice|commands|events).ts`, `tests/unit/rules/religion/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-114-accumulate-faith-and-found-pantheons.test.ts`, `data/rules/constants/rel.json` (pantheon cost and base religion limit), `src/rules/cities/production.ts` (pantheon production modifiers), `src/rules/turn/system.ts` (pantheon blocker), and `docs/progress/log/WP-114.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/religion.md](../design/religion.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Faith

Canonical input: [religion.md](../design/religion.md#21-faith).

- **REL-010** Faith is a stockpile of each major civilization, `Civ.faith` (tenths). Other civilizations have none; their cities' faith yields are discarded.
- **REL-020** In round step 10 `faith`, each living major adds its faith total from step 2 (`CivYieldSnapshot.faith`, CITY-550) to `Civ.faith`. Faith has no cap, no decay and no upkeep.
- **REL-030** Faith comes from the sources of table 3.1, whose amounts belong to the documents named there.
- **REL-040** Faith is spent only on table 3.6's items, only when `Civ.faith` covers the price, which is deducted at once; `Civ.faith` is never negative.

### 2.2 Pantheons

Canonical input: [religion.md](../design/religion.md#22-pantheons).

- **REL-100** `FoundPantheon {belief}` is valid when: the civilization is a living major with no pantheon (`ERR_REL_PANTHEON_OWNED`); `belief` has class `pantheon` (`ERR_REL_BELIEF_CLASS`) and no civilization has chosen it (`ERR_REL_BELIEF_TAKEN`); and `Civ.faith >= PANTHEON_COST` (`ERR_REL_NOT_ENOUGH_FAITH`).
- **REL-110** Effect, in order: `PANTHEON_COST` faith is deducted; `ReligionSlice.pantheons[civ] = belief`; the belief's one-shot grants are applied (`bel.fertility_rites`: one `unit.builder` for the capital, placed by units-combat.md UNIT-080's granted-unit rule (the City Center, then distance 1 to 3, then out to distance 6; with no free tile it is lost), `UnitCreated` cause `ability`; it does not count toward TILE-600's Builder cost step, which counts only trained and bought Builders, canonical ruling A4); `PantheonFounded {civ, belief}` is emitted.
- **REL-120** `PantheonAvailable {civ}` is emitted in step 10 the first time in the game that, after faith is added, the civilization has no pantheon, at least one pantheon is untaken and `Civ.faith >= PANTHEON_COST`. The soft blocker `pantheon` (architecture.md Table 3.11b) applies while those three conditions hold.
- **REL-130** A pantheon's effects (table 3.2) apply to every city its civilization owns, whatever the city's religion, from the next `yields` step. A transferred city drops the old owner's pantheon and takes the new owner's.
- **REL-140** A pantheon is permanent, survives founding a religion, and is not required to found one. An eliminated civilization's pantheon belief stays taken (REL-100, `ERR_REL_BELIEF_TAKEN`).

### 2.3 Great Prophets and the religion limit

Canonical input: [religion.md](../design/religion.md#23-great-prophets-and-the-religion-limit).

- **REL-200** `maxReligions` is `RELIGIONS_BASE + floor(N / 2)` with setup `religionLimit = 'standard'` and `N` with `'onePerCiv'`, where `N` is the number of majors at game start (table 3.8). It never changes.
- **REL-210** `openSlots = maxReligions - greatPeople.prophetsClaimed`. Every claim holds its slot for the rest of the game, whether or not it has been used to found a religion and whether or not its civilization is still alive (REL-290, GP-480). Because `maxReligions` is at most 4, it equals great-people.md's `prophetCap` (GP-210), so `openSlots = 0` exactly when no slot is left for the prophet offer.
- **REL-220** The k-th Great Prophet claimed in the world costs great-people.md GP-240: `PROPHET_COST_FIRST` (20) while `greatPeople.prophetsClaimed` is 0, then `PROPHET_COST_BASE + PROPHET_COST_STEP x prophetsClaimed` (45, 60, 75; canonical ruling B3). The constants belong to great-people.md (ARCH-760: `GP.PROPHET_COST_FIRST` and so on). The cost has no era-ahead factor and no per-civilization step (GP-250).
- **REL-230** A civilization **can claim** a Great Prophet when all of these hold: (a) it is a living major; (b) it has founded no religion and is not in `foundable`; (c) `openSlots >= 1`; (d) the world era index (eras-ages.md ERA-030) is at most great-people.md's `PROPHET_LAST_WORLD_ERA` (`GP.PROPHET_LAST_WORLD_ERA`). This is great-people.md's **prophet-eligible** (GP-450 with GP-210's offer); the selector `canClaimProphet` returns it.
- **REL-240** **Claim by points** is great-people.md GP-460 (round step 12.3, after GP-130 has added the round's points): while some civilization that can claim holds Great Prophet points of at least the current cost, the one with the most points (ties: GP-370's draw from the `greatPeople` stream) claims and pays the cost; the cost is re-read after each claim. REL-260 follows each claim. The prophet offer is GP-210's; prophets have no recruit or pass step (GP-460).
- **REL-250** **Claim by patronage** is great-people.md GP-400 to GP-420: `missing` per GP-410; base price faith `60 + 10 x missing`, gold `80 + 15 x missing`, with `cost.pct` effects of item class `patronage` applied (GP-420; canonical ruling B4); refusals are great-people.md's `ERR_GP_*` reasons. REL-260 follows. The 0 to 9 tenths of points left in the pool stay there and convert under REL-270.
- **REL-260** **Effects of a claim.** great-people.md GP-330 records every prophet claim, whatever its method (`points`, `gold`, `faith` or `free`): `greatPeople.prophetsClaimed += 1`, the person is marked claimed by the civilization, and `GreatPersonRecruited {civ, person, method, unit: null}` is emitted. The religion system reacts to each `GreatPersonRecruited` whose person is a Great Prophet by adding `civ` to `ReligionSlice.foundable` (kept in ascending CivId order) and emitting `ReligionFoundable {civ}`. Founding eligibility never comes from `GreatPersonAvailable`, which is a notice for non-prophet classes only (GP-360; GP-330 step 7). GP-470 (REL-280) is checked after the claim.
- **REL-270** **Unusable prophet points.** The Great Prophet class is closed for a civilization (GP-150) once it has claimed a Great Prophet (it is in `foundable` or has founded a religion), and while the prophet offer is empty (`openSlots = 0`, or the world era index is above `GP.PROPHET_LAST_WORLD_ERA`; GP-210). great-people.md converts the pool of a closed class plus that round's points to faith at `GP_FAITH_PER_POINT_PCT` (100: 1 faith per point) in round step 12.2 (GP-130), and converts lump points for a closed class at once when they are granted (GP-140). No other conversion happens: a claim, a founding or a `WorldEraStarted` converts nothing by itself, so points left after a claim stay in the pool until the next step 12.2.
- **REL-280** **Last prophet.** Arabia's free claim is great-people.md GP-470 (effect `greatPerson.reserveLastProphet`, civilizations.md CIV-600): when a claim leaves exactly one open slot with the prophet offer not empty, a living major holding the effect that has claimed no prophet claims the last one at once (method `free`, no points spent). This system only applies REL-260 to the resulting `GreatPersonRecruited`. The civilization's own prophet points then convert under REL-270.
- **REL-290** A claim never lapses or expires. An eliminated civilization leaves `foundable`, but its slot stays used: `prophetsClaimed` is never reduced and the slot never reopens (GP-480).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-114-AC1 — Package outcome.** Check faith accrual, pantheon unlock and prophet limits; use a fixture Prophet for founding in WP-131.
2. **WP-114-AC2 — `REL-010`, `REL-020`, `REL-030`, `REL-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-114-AC3 — `REL-100`, `REL-110`, `REL-120`, `REL-130`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Pantheon (REL-100, REL-110). Given A has 19.5 faith and B chose `bel.divine_spark`: `FoundPantheon {bel.divine_spark}` is refused `ERR_REL_BELIEF_TAKEN` and `{bel.fertility_rites}` `ERR_REL_NOT_ENOUGH_FAITH`. After step 10 adds 1 faith, `{bel.fertility_rites}` succeeds: A has 0.5 faith, `PantheonFounded` is emitted and a Builder appears at A's capital (`UnitCreated` cause `ability`).
4. **WP-114-AC4 — `REL-140`, `REL-200`, `REL-210`, `REL-220`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Claim by points (REL-220 to REL-270). Given 4 majors, `standard` (3 slots), `prophetsClaimed` 0, and A with 18 prophet points earning 3 per turn, when step 12 runs, then A has 1 point, `prophetsClaimed` is 1, `foundable` is [A], `GreatPersonRecruited` (`points`) and `ReligionFoundable` are emitted, and `prophetCost` is 45; at the next step 12, A's 1 point and that round's 3 become 4 faith (GP-130).
5. **WP-114-AC5 — `REL-230`, `REL-240`, `REL-250`, `REL-260`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Prophet cut-off (REL-230, REL-270). With one slot open and D holding 30 prophet points and earning 2 per turn, when `WorldEraStarted {era: industrial}` is emitted, then the prophet offer is empty and D keeps its 30 points until the next step 12, where 30 + 2 = 32 points become 32 faith (GP-130); `PatronizeGreatPerson` for a prophet is refused `ERR_GP_NOT_OFFERED` (GP-400).
6. **WP-114-AC6 — `REL-270`, `REL-280`, `REL-290`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Race for the last slot (REL-240, REL-270). Given 3 majors (2 slots), C has founded (`prophetsClaimed` 1), A and B have 44 points and earn 3 and 2, when step 12 runs, then A (47) claims and holds 2 points, `openSlots` is 0 and B still holds 46 points; at the next step 12, A's 2 + 3 = 5 points become 5 faith and B's 46 + 2 = 48 points become 48 faith.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-114` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-114.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
