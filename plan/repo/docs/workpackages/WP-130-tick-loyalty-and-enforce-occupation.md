# WP-130: Tick loyalty and enforce occupation

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-112](WP-112-calculate-sources-of-loyalty-pressure.md) |
| Unblocks | [WP-113](WP-113-revolt-and-rejoin-through-free-cities.md) |
| Human checkpoint | PT-3 |
| Owned rules | `LOY-300..LOY-430`, `LOY-700..LOY-710` |

## Scope and deliverables

Apply the signed change and occupation reductions in canonical city order and verify the threshold effects.

- Registers the add-only `loyalty.growthPct` effect kind and its generated entries. Revolt, join and defender spawning require the Free City transitions in WP-113.
- **Owns in the game repo:** `src/rules/loyalty/**/!(slice|commands|events).ts`, `src/rules/cities/economy.ts`, the `LOY` constants and generated registry and fixtures listed in the index, `tests/unit/rules/loyalty/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-130-tick-loyalty-and-enforce-occupation.test.ts`, `docs/progress/log/WP-130.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/loyalty.md](../design/loyalty.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.4 Change, levels and their effects

Canonical input: [loyalty.md](../design/loyalty.md#24-change-levels-and-their-effects).

- **LOY-300** The **change** of a major's city, in tenths: `delta = clamp(10 x P + amenities + garrison + occupation + religion + starvation + effects, -LOYALTY_CHANGE_CAP, LOYALTY_CHANGE_CAP)`. Its `Breakdown`: `BD_LOY_PRESSURE` (always, value `10 x P`), then `BD_LOY_AMENITIES`, `BD_LOY_GARRISON`, `BD_LOY_OCCUPATION`, `BD_LOY_RELIGION`, `BD_LOY_STARVING` when not 0, then one part per `loyalty.flat` effect in ARCH-470 source order, then `BD_LOY_CAP` when the clamp applies. No percentage step.
- **LOY-310** **Level** from `value` (table 3.2): Loyal 76 to 100, Wavering 51 to 75, Disloyal 26 to 50, Defiant 0 to 25 (`LOYALTY_LEVEL_*_MIN`, compared in tenths). Only majors' cities have levels.
- **LOY-320** **Yield penalty:** the `loyalty` effect provider gives each major's city below Loyal a `yield.pct` effect with the level's percentage for each of production, gold, science, culture and faith (never food), source kind `loyalty`; cities.md sums it in CITY-540's percentage step.
- **LOY-330** **Growth:** the same provider gives each major's city below Loyal a `loyalty.growthPct` effect with the level's growth percentage; cities.md uses it as `L` in CITY-350 (100 when absent) and CITY-260.
- **LOY-340** **Protected cities:** a city that is any major's original capital (`Civ.originalCapital` of a living or eliminated civilization, whoever holds it) or holds `bld.palace` never revolts, and its value never falls below `LOYALTY_PROTECTED_FLOOR`. Protection is read when it is used (LOY-400 to LOY-420), so a city that receives the Palace (CITY-120, CITY-130) is protected from that moment. Level effects apply normally.
- **LOY-350** Free City cities have no level and get no LOY-320 or LOY-330 effect.

### 2.5 The loyalty step

Canonical input: [loyalty.md](../design/loyalty.md#25-the-loyalty-step).

- **LOY-400** Round step 13 `loyalty` (architecture.md Table 3.11) runs in two phases. **Phase 1**, ascending CityId, over every city with a record, changes nothing: it computes `delta` from the state at the start of step 13 (LOY-300 for a major's city, LOY-550 for a Free City). Step 13 lies outside ARCH-570's steps 3 to 12, so phase 1 never reads `RoundScratch`: it recomputes amenities (cities selector `amenities`) and the food total `S` (cities selector `cityYields`) on that state, after the growth and production steps. The `loyaltyOf` selector (LOY-800) does the same on the current state. A Free City with a pending offer and a city with a pending `captureChoice` get `delta = 0`.
- **LOY-410** **Phase 2**, ascending CityId, per city: `new = clamp(value + delta, floor, LOYALTY_MAX)` with `floor = LOYALTY_PROTECTED_FLOOR` for a protected city, else 0; `lastDelta = new - value`; `value = new`. Then a major's unprotected city with `value = 0` and `delta < 0` revolts (LOY-510), and a Free City with `value = 0` and `delta < 0` joins its target (LOY-600). A city that revolted or joined is not processed again in this step.
- **LOY-420** **Turns to revolt** of a major's city: `ceil(value / -delta)` if `delta < 0` and the city is not protected, else null. **Turns to join** of a Free City: the same with its `delta`.
- **LOY-430** After phase 2, each major's city whose turns to revolt (new `value`, `lastDelta`) are at most `LOYALTY_WARN_TURNS` emits `LoyaltyWarning {city, turnsToRevolt}`. Then LOY-530 runs for every Free City, ascending CityId.

### 2.8 Captured cities and occupation

Canonical input: [loyalty.md](../design/loyalty.md#28-captured-cities-and-occupation).

- **LOY-700** A captured city gets table 3.1's value when it is transferred (LOY-030), before the captor's choice; while that choice is pending its loyalty does not change (LOY-400). Kept, it is occupied under LOY-220; razed, its record goes (LOY-050); liberated: table 3.1 (100 for a major; record deleted for a city-state).
- **LOY-710** Occupation is derived, never stored: it ends when LOY-220 stops holding (peace, elimination of `acquired.from`, another transfer) and resumes if war with `acquired.from` resumes while `acquired` is unchanged. A city captured from the Free Cities civilization is never occupied.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-130-AC1 — Package outcome.** Apply the signed change and occupation reductions in canonical city order and verify the threshold effects.
2. **WP-130-AC2 — `LOY-300`, `LOY-310`, `LOY-320`, `LOY-330`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Forward settle (LOY-110 to LOY-140, LOY-300).
3. **WP-130-AC3 — `LOY-340`, `LOY-350`, `LOY-400`, `LOY-410`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Protected city (LOY-340). A holds B's original capital, occupied, ungarrisoned, value 10, change −15: after the step value 1, no revolt, Defiant, turns to revolt null; its Library adds 0 science.
4. **WP-130-AC4 — `LOY-420`, `LOY-430`, `LOY-700`, `LOY-710`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Warning (LOY-430). An A city at 30 with change −10: after the step value 20 and `LoyaltyWarning {city, turnsToRevolt: 2}`. At 50 instead: value 40, no warning (4 turns).
5. **WP-130-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-130-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-130` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-130.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
