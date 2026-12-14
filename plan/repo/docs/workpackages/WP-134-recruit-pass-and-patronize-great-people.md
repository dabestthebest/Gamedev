# WP-134: Recruit, pass and patronize great people

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-134a](WP-134a-register-patronage-rules.md), [WP-133](WP-133-buy-with-faith-and-apply-belief-effects.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md), [WP-117c](WP-117c-apply-great-person-auras.md), [WP-117d](WP-117d-great-person-legacies.md), [WP-117e](WP-117e-wonder-production-grants.md), [WP-117f](WP-117f-great-person-unit-grants.md), [WP-117g](WP-117g-activation-refusal-contract.md), [WP-121e](WP-121e-expose-great-person-actions.md), [WP-134b](WP-134b-publish-great-people-dashboard-queries.md), [WP-124h](WP-124h-plan-great-people.md) |
| Human checkpoint | PT-3 |
| Owned rules | `GP-300..GP-510` |

## Scope and deliverables

Exercise deterministic recruitment ties, gold/faith patronage and free Prophet and non-Prophet grants.

- **Owns in the game repo:** `src/rules/greatpeople/**/!(slice|commands|events).ts`, `tests/unit/rules/greatpeople/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-134-recruit-pass-and-patronize-great-people.test.ts`, `docs/progress/log/WP-134.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/great-people.md](../design/great-people.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.4 Recruitment and passing

Canonical input: [great-people.md](../design/great-people.md#24-recruitment-and-passing).

- **GP-300** For civilization C and an offered person P of class K: `canAfford(C, P)` is `points[C][K] >= cost10(P)` (GP-230; a prophet's `cost10` by GP-240). For a non-prophet P, a **priority rival** is another living major D with `canAfford(D, P)`, P not in `passed[D]`, and `points[D][K] > points[C][K]`. Equal points give no priority.
- **GP-310** `RecruitGreatPerson {person}` is valid when P is offered (`ERR_GP_NOT_OFFERED`), is not a prophet (`ERR_GP_PROPHET`), `canAfford(C, P)` holds (`ERR_GP_POINTS`) and C has no priority rival for P (`ERR_GP_RIVAL_PRIORITY`; passing P earlier does not matter). It recruits P (GP-330, method `points`).
- **GP-315** **Auto-recruit eligibility.** In greatpeople's reaction to `CivTurnEnded {civ: C}` (emitted when C's `EndTurn` is applied, ARCH-500) for a living major C, `greatPeople.autoEligible[C]` is set to every non-prophet person P that is offered, with `canAfford(C, P)` and P not in `passed[C]` at that moment, in class order, then roster order.
- **GP-320** **Auto-recruit** (step 12.1). For each non-prophet class K in class order, repeat: among the living majors that have not yet recruited a person of K in this step and that have a person P of K in `autoEligible[C]` that is still offered with `canAfford(C, P)`, the one with the most points of K (ties GP-370) recruits the first such P in roster order (GP-330, method `points`). When no civilization qualifies, the next class follows. After the last class every `autoEligible` list becomes empty. A civilization is therefore auto-recruited only for people it could afford and had not passed when its own turn ended: points added in step 12 or by a completion after its `EndTurn`, costs lowered at `WorldEraStarted` and offers changed after its `EndTurn` always leave it a whole turn to recruit or pass first.
- **GP-330** **Recruitment** of P by C with method M, in order: (1) methods `points`, `gold` and `faith` subtract `cost10(P)` from `points[C][K]` (for `gold` and `faith` after GP-400 has raised the pool); `free` spends nothing; (2) `claimed[P] = {civ: C, turn, city: null}`, `recruited[C] += 1`, and for a prophet `prophetsClaimed += 1`; (3) the class's offer is recomputed (GP-220); (4) for a non-prophet, its unit is created (GP-600), recorded in `greatPeople.units`, and `claimed[P].city` is set to the unit's city; (5) `GreatPersonRecruited {civ, person, method, unit}` (`unit: null` for prophets or when no tile exists); (6) `GreatPersonOffered`, and outside step 12 the GP-360 (b) notices; (7) for a prophet, no `GreatPersonAvailable` is emitted: religion reacts to `GreatPersonRecruited` of class `gp.great_prophet` by adding C to `foundable` and emitting `ReligionFoundable` (REL-260); greatpeople checks GP-470 at once, within this recruitment, before religion's reaction runs (ARCH-440), using `prophetsClaimed` as updated in step 2. P's legacy (GP-800) is active from step 2.
- **GP-350** `PassGreatPerson {person}` is valid when P is offered, is not a prophet and is not in `passed[C]` (`ERR_GP_ALREADY_PASSED`). It appends P to `passed[C]` and emits `GreatPersonPassed`. Points are kept; P is skipped by auto-recruit and gives C no priority; C may still recruit or patronize P.
- **GP-360** `GreatPersonAvailable {civ, person}` (notification, not logged) is emitted for each non-prophet pair with `canAfford(C, P)` and P not in `passed[C]`: (a) at the end of step 12 for every such pair, in CivId, class and roster order; (b) after an offer change outside step 12 or a `WorldEraStarted`, for each pair that did not hold just before. It is never emitted for prophets.
- **GP-370** **Ties** in GP-320 and GP-460: tied civilizations sorted by CivId; the winner is at index `rng.int(0, n - 1)` of the stored `greatPeople` stream (architecture.md Table 3.12). No draw without a tie.

### 2.5 Patronage

Canonical input: [great-people.md](../design/great-people.md#25-patronage).

- **GP-400** `PatronizeGreatPerson {person, currency}` is valid when, checked in this order: P is offered (`ERR_GP_NOT_OFFERED`); for a prophet, C is prophet-eligible (GP-450; `ERR_GP_PROPHET_INELIGIBLE`), and for a non-prophet, P's class is not closed for C (`ERR_GP_CLASS_CLOSED`); `canAfford(C, P)` is false (`ERR_GP_AFFORDABLE`); no other living major D has `canAfford(D, P)` with P not in `passed[D]` (for a prophet: no other prophet-eligible D with `canAfford(D, P)`) (`ERR_GP_RIVAL_PRIORITY`); C holds the price (`ERR_GP_PRICE`). Effects: pay; `points[C][K] += missing x 10`; recruit (GP-330, method `gold` or `faith`), which leaves 0 to 9 tenths in the pool. A prophet's leftover tenths stay in the pool and, the class now being closed for C, convert at the next step 12.2 (GP-130). This rule and its reason keys cover the Great Prophet too; religion.md REL-250 cites them.
- **GP-410** `missing = max(1, ceil((cost10(P) - points[C][K]) / 10))`.
- **GP-420** Base price: gold `PATRONAGE_GOLD_BASE + PATRONAGE_GOLD_PER_POINT x missing`; faith `PATRONAGE_FAITH_BASE + PATRONAGE_FAITH_PER_POINT x missing`. Paid: `max(1, floor(base x (100 + c) / 100))`, with `c` the sum of `cost.pct` effects of item class `patronage` for that currency (Oracle -25 faith, DIST table 3.5; policies). Whole gold or faith.
- **GP-430** Patronage is the only purchase of a great person: never through `PurchaseItem`, deals or gifts.

### 2.6 Great Prophets

Canonical input: [great-people.md](../design/great-people.md#26-great-prophets).

- **GP-450** A civilization is **prophet-eligible** when it has not claimed a prophet and the prophet offer is not empty. Further founding conditions (Holy Site, Holy City) are religion.md's and apply after the claim.
- **GP-460** **Prophet claims** (step 12.3): while some prophet-eligible civilization holds prophet points of at least the current cost, the one with the most (ties GP-370) claims the offered prophet (GP-330, method `points`); the cost is re-read after each claim. Prophets are claimed only here, by GP-140, by patronage and by GP-470; `RecruitGreatPerson` and `PassGreatPerson` refuse prophets (`ERR_GP_PROPHET`).
- **GP-470** **Last prophet.** When a claim leaves `prophetCap - prophetsClaimed = 1` (religion.md's `openSlots = 1`, REL-210) with the prophet offer not empty, and a living major with an active `greatPerson.reserveLastProphet` effect (civilizations.md CIV-600: Arabia) has not claimed a prophet, that civilization claims the last prophet at once (GP-330, method `free`), inside the claim that triggered it (GP-330 step 7). Its prophet points are not spent; they convert at the next step 12.2. This is the only implementation of the ability; religion.md REL-280 describes the same trigger.
- **GP-480** A prophet founds a religion only through religion.md. A claim that is never used still holds its religion slot (REL-210, REL-290).

### 2.7 Free great people and point grants

Canonical input: [great-people.md](../design/great-people.md#27-free-great-people-and-point-grants).

- **GP-500** Grant `greatPerson {class}` (culture-policies.md POL-590, civilizations.md) gives the first person of that class's offer, ignoring points, passes and priority (GP-330, method `free`). `class` is a non-prophet class or `highestPoints`: the non-prophet class with a non-empty offer in which the civilization has the most points (ties: class order). An empty named offer falls back to `highestPoints`; if every non-prophet offer is empty, the civilization gains `GP_BASE_COST_MODERN` faith.
- **GP-510** Selectors for DIST-880: `canStillGetProphet(civ)` (prophet-eligible) and `prophetCost()`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-134-AC1 — Package outcome.** Exercise deterministic recruitment ties, gold/faith patronage and free Prophet and non-Prophet grants.
2. **WP-134-AC2 — `GP-300`, `GP-310`, `GP-315`, `GP-320`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Priority (GP-310). Given A holds 300 and B 270 tenths of scientist points and the offer is Euclid and Hypatia at 25, when B sends `RecruitGreatPerson {person.hypatia}`, then it fails with `ERR_GP_RIVAL_PRIORITY {rival: A}`. When A then recruits Euclid (keeping 50), then B's same command succeeds and B keeps 20.
3. **WP-134-AC3 — `GP-330`, `GP-350`, `GP-360`, `GP-370`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Pass (GP-350, GP-315, GP-360). Given A (CivId 0) holds 260 tenths of scientist points and has passed Euclid and Hypatia, and B (CivId 1) cannot afford either, when step 12 runs, then A recruits nobody. In the next round A ends its turn without acting (`autoEligible[A]` is empty); B, now holding 250 tenths, recruits Euclid in its turn (A passed Euclid, so A gives no priority): A's passes clear and `GreatPersonAvailable {civ: A, person: person.hypatia}` is emitted; that round's step 12 gives A nothing. If A neither recruits nor passes in its next turn, the following step 12 gives A Hypatia (method `points`).
4. **WP-134-AC4 — `GP-400`, `GP-410`, `GP-420`, `GP-430`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Patronage (GP-410, GP-420). Given Euclid costs 25 and A holds 184 tenths, when prices are read, then missing is 7 and the price is 185 gold or 130 faith (97 faith with the Oracle). When A patronizes with faith (Oracle owned), then A pays 97 faith, recruits Euclid with method `faith` and keeps 4 tenths.
5. **WP-134-AC5 — `GP-450`, `GP-460`, `GP-470`, `GP-480`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Prophets (GP-240, GP-460, GP-470). Given three majors, `maxReligions` 2, and after step 12.2 A holds 23 prophet points, B 18 and Arabia (C, reservation effect) 6, when step 12.3 runs, then A claims Confucius (cost 20, keeps 3), C at once claims Zoroaster with method `free` inside A's claim, the prophet offer is empty, `GreatPersonAvailable` is not emitted, and at the next step 12 A's 3, B's 18 and C's 6 points plus that round's become faith.
6. **WP-134-AC6 — `GP-500`, `GP-510`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Free person (GP-500). Given A holds 40 scientist, 10 engineer and 40 artist points, when A receives `greatPerson {class: highestPoints}`, then A gets the first offered scientist (class order breaks the tie) with method `free` and its pools are unchanged. Given every Great General is claimed, `greatPerson {class: gp.great_general}` gives the same scientist (fallback to `highestPoints`).

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-134` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-134.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
