# WP-052: Account for gold, upkeep and bankruptcy

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-051](WP-051-add-housing-specialists-and-amenities.md) |
| Unblocks | [WP-100](WP-100-resolve-capture-razing-and-liberation.md) |
| Human checkpoint | PT-2 |
| Owned rules | `CITY-740..CITY-790` |

## Scope and deliverables

Compare a full upkeep breakdown and force the documented insolvency sequence on a low-gold fixture.

- **Owns in the game repo:** `src/rules/cities/**/!(slice|commands|events).ts`, `tests/unit/rules/cities/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-052-account-for-gold-upkeep-and-bankruptcy.test.ts`, `docs/progress/log/WP-052.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/cities.md](../design/cities.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.12 Gold economy

Canonical input: [cities.md](../design/cities.md#212-gold-economy).

- **CITY-740** A major civilization's treasury (`Civ.gold`) starts at `STARTING_GOLD` and is never negative. Cities changes `Civ.gold` only through the engine helper `addGold` and `Civ.faith` (faith purchases) only through `addFaith` (architecture.md ARCH-450). Gold arrives from the round's income (CITY-750), deals (diplomacy.md, round step 3) and one-off grants.
- **CITY-750** **Income** is the civilization's gold total (CITY-550): tiles, City Centers, Palace, buildings, adjacency, specialists, trade routes, policies, beliefs, wonders, city-states and other gold effects.
- **CITY-760** **Expenses**, parts of the `goldBalance` `Breakdown`: `BD_GOLD_BUILDING_MAINT` (DIST `maintenance` of every building, pillaged or not, DIST-420); `BD_GOLD_DISTRICT_MAINT` (DIST `maintenance` of every complete district, pillaged or not; sites cost nothing, DIST-420); `BD_GOLD_UNIT_UPKEEP` (units-combat.md's upkeep `Breakdown`, UNIT-100, ruling A6); `BD_GOLD_CITY_UPKEEP` = `floor(N x (N - 1) x 10 / CITY_UPKEEP_DIVISOR)` tenths for `N` owned cities, captured included (ruling A7, table 3.12).
- **CITY-770** **Gold step** (round step 4, majors in CivId order): with `net = income - expenses`, the treasury changes through `addGold` by `max(net, -gold)`. If `gold + net` is negative, the **shortfall** is `-(gold + net)` and the treasury ends at 0; `RoundScratch.civYields.science` gets the part `BD_SCIENCE_DEFICIT` of `-shortfall x DEFICIT_SCIENCE_PER_GOLD` and a `clamp` to 0 (read by TECH-300), `deficitTurns` rises by 1 and `TreasuryShortfall {civ, shortfall}` is emitted; otherwise `deficitTurns` becomes 0.
- **CITY-780** While `deficitTurns >= DEFICIT_DISBAND_TURNS`, each gold step ends by removing the civilization's unit with the highest upkeep (ties: highest ID; `UnitRemoved`, cause `deficit`). Units without upkeep are never removed for debt.
- **CITY-790** City-states, Free Cities and barbarians pay no maintenance or upkeep, buy nothing and keep 0 gold unless city-states.md says otherwise.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-052-AC1 — Package outcome.** Compare a full upkeep breakdown and force the documented insolvency sequence on a low-gold fixture.
2. **WP-052-AC2 — `CITY-740`, `CITY-750`, `CITY-760`, `CITY-770`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-052-AC3 — `CITY-780`, `CITY-790`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-052-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-052-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-052-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-052` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-052.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
