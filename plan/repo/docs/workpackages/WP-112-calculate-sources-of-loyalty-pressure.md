# WP-112: Calculate sources of loyalty pressure

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-100](WP-100-resolve-capture-razing-and-liberation.md), [WP-103](WP-103-apply-ages-and-dedications.md), [WP-112a](WP-112a-register-loyalty-effect-kinds.md) |
| Unblocks | [WP-130](WP-130-tick-loyalty-and-enforce-occupation.md) |
| Human checkpoint | PT-3 |
| Owned rules | `LOY-010..LOY-260` |

## Scope and deliverables

Compute exact local and foreign pressure for an occupied city across population, distance, age and other sources.

- **Owns in the game repo:** `src/rules/loyalty/**/!(slice|commands|events).ts`, `src/rules/culture/{availability,effects}.ts`, the generated `src/rules/_generated/registry.ts`, `tests/unit/rules/loyalty/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-112-calculate-sources-of-loyalty-pressure.test.ts`, `docs/progress/log/WP-112.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/loyalty.md](../design/loyalty.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.1 Records and starting values

Canonical input: [loyalty.md](../design/loyalty.md#21-records-and-starting-values).

- **LOY-010** The `loyalty` slice (architecture.md 3.6 `LoyaltySlice`) holds one record `{value, lastDelta}` for every city owned by a living major or by the Free Cities civilization, and none for a city-state's city. `value` is 0 to `LOYALTY_MAX`; `lastDelta` is the change the last loyalty step applied (LOY-410), 0 for a new record.
- **LOY-020** On `CityFounded`, `value = LOYALTY_START_FOUNDED`.
- **LOY-030** On every `CityTransferred` (reaction, including transfers this system causes) the record is set from table 3.1 by `how`, the new owner's kind and, for `ceded`, whether the new owner is the city's `founder`, with `lastDelta = 0`. A transfer to a city-state deletes the record. A transfer out of the Free Cities civilization deletes `joinOffers[city]` and `barred[city]`. `revolted[city]` is kept.
- **LOY-040** If a transfer has `how = 'returned'`, or `how = 'ceded'` to the city's founder, and `revolted[city]` exists with `revolted[city].from` equal to the new owner and `turn - revolted[city].turn < LOYALTY_REVOLT_MEMORY_TURNS`, the value is `LOYALTY_START_CAPTURED` instead. A city that revolted from another civilization is not affected.
- **LOY-050** On `CityRemoved` the city's entries in `cities`, `joinOffers`, `barred` and `revolted` are deleted.

### 2.2 Citizen pressure

Canonical input: [loyalty.md](../design/loyalty.md#22-citizen-pressure).

- **LOY-100** The **pressure sources** of city C are the cities of living majors within `LOYALTY_PRESSURE_RANGE` of C, C itself included at distance 0. City-state and Free City cities are never sources.
- **LOY-110** **Contribution** of source X to C, in tenths: `contrib(X, C) = floor(X.population x (LOYALTY_PRESSURE_FALLOFF_BASE - d) x pct(X.owner) / 10)`, `d = distance(X, C)`.
- **LOY-120** `pct(civ) = max(0, 100 + sum of the loyalty.pressurePct effects with scope civ for civ)`. The only version-1 source is the `eras` effect provider (ERA-420): one effect per major, scope `civ`, source kind `age`, id = the age, `pct = ageLoyaltyPct(state, civ) - 100` (−50 Dark, +50 Golden and Heroic, no effect in Normal; ERA-400). This system never calls `ageLoyaltyPct` for its formula, so the age counts once. Religion's pressure percentages (Scripture, Theocracy) use religion.md's own kind `religionPressure.pct` (REL-580) and are never read here.
- **LOY-130** For C owned by major O: own pressure `D` = sum of contributions of O's sources; foreign pressure `F` = sum over the sources of every other living major M that has no alliance with O (`state.diplomacy.pairs` for O and M: `alliance` is null).
- **LOY-140** **Net pressure** `P = clamp(truncDiv(LOYALTY_PRESSURE_SCALE x (D - F), min(D, F) + LOYALTY_PRESSURE_OFFSET), -LOYALTY_PRESSURE_CAP, LOYALTY_PRESSURE_CAP)`, `truncDiv` rounding toward zero; this is Civ VI's `10 x (D - F) / (min(D, F) + 0.5)`. **P is in whole loyalty per turn.** D and F are in tenths (so `LOYALTY_PRESSURE_OFFSET` 5 is 0.5); `LOYALTY_PRESSURE_CAP` is whole loyalty. LOY-300, LOY-550 and LOY-810 add `10 x P` tenths.

### 2.3 Other loyalty sources

Canonical input: [loyalty.md](../design/loyalty.md#23-other-loyalty-sources).

- **LOY-200** **Amenities:** table 3.3's term for C's amenity level (cities.md CITY-460, table 3.6), computed as LOY-400 states.
- **LOY-210** **Garrison:** `+LOYALTY_GARRISON` while a land unit of C's owner whose class is none of `uclass.civilian`, `uclass.religious`, `uclass.great_person`, `uclass.naval_melee`, `uclass.naval_ranged` stands on C's City Center. Condition kind `city.garrisoned` uses this test.
- **LOY-220** **Occupation:** C is **occupied** while `acquired.how = 'captured'`, `acquired.from` is a living major, and C's owner is at war with it (`state.diplomacy.pairs` status `'war'`). An occupied city that is not garrisoned and has no `loyalty.occupationImmune` effect gets `LOYALTY_OCCUPATION`. A city captured from a city-state is never occupied: the capture of its only city ends the city-state (CS-900).
- **LOY-230** **Religion:** if C's owner founded a religion (religion.md selector `foundedReligion(civ)`, REL-900), C gets `LOYALTY_RELIGION_OWN` when its majority religion (REL-540) is that one and `LOYALTY_RELIGION_OTHER` when its majority is another religion; no majority, or no founded religion, gives 0. This is the only religion term: religion.md provides no loyalty effect, and this term is not a `loyalty.flat` effect.
- **LOY-240** **Starvation:** `LOYALTY_STARVING` when C's food total `S` (CITY-340), computed as LOY-400 states, is negative.
- **LOY-250** **Effects:** each `loyalty.flat` effect applying to C adds its `amount` (sources: table 3.4).
- **LOY-260** **Loyalty grant:** on `EffectGranted` of grant kind `loyalty` (great-people.md GP-790, table 3.6), the loyalty system adds `10 x target` tenths to the `value` of the event's target city (`target.kind = 'city'`; GP-710), and `10 x other` tenths to the `value` of every other city of the same civilization whose City Center is within `GP_LOYALTY_RANGE` (great-people.md) of the target's City Center; `target` and `other` are whole loyalty. Each result is clamped to `LOYALTY_MAX`. `lastDelta` is unchanged, cities with a pending `captureChoice` are included, and cities without a record are skipped.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-112-AC1 — Package outcome.** Compute exact local and foreign pressure for an occupied city across population, distance, age and other sources.
2. **WP-112-AC2 — `LOY-010`, `LOY-020`, `LOY-030`, `LOY-040`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Recapture (LOY-040). A's city revolted from A on turn 50 (`revolted = {turn: 50, from: A}`); retaken by A on turn 62 (`returned`): value 60; on turn 70 instead: 100. If B had captured it from founder A and it revolted from B on turn 50 (`from: B`), A retaking it on turn 62 gets 100. A city ceded back to A by B's peace deal on turn 62 after revolting from A on turn 50: 60; with no revolt record: 100.
3. **WP-112-AC3 — `LOY-050`, `LOY-100`, `LOY-110`, `LOY-120`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Forward settle (LOY-110 to LOY-140, LOY-300).
4. **WP-112-AC4 — `LOY-130`, `LOY-140`, `LOY-200`, `LOY-210`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Alliance (LOY-130). Scenario 1 with A and B allied: F = 0, P = +10, change +10.
5. **WP-112-AC5 — `LOY-220`, `LOY-230`, `LOY-240`, `LOY-250`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Captured city (LOY-220, LOY-700). A kept Z, captured from B (at war; B keeps other cities), pop 6 after capture; B cities at distances 4 (pop 12), 4 (pop 9), 5 (pop 13); no A city within 6. D = 420, F = 890, raw P = trunc(10 × −470 / 425) = −11, P = −10. Ungarrisoned: change −15; values 45, 30, 15, 0: revolt at the 4th step. Garrisoned: −7, turns to revolt 9. A Golden: D = 630, P = −4, garrisoned change −1.
6. **WP-112-AC6 — `LOY-260`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Loyalty grant (LOY-260). `person.aethelflaed` retires in A's city P1 at 30 (change −10): P1 goes to 80 (turns to revolt 8, `lastDelta` unchanged); A's city P2, 4 tiles away at 50, goes to 75; A's city P3, 7 tiles away, is unchanged; A's city P4, 3 tiles away at 90, goes to 100.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-112` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-112.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
