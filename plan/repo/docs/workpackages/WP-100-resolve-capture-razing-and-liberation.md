# WP-100: Resolve capture, razing and liberation

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-052](WP-052-account-for-gold-upkeep-and-bankruptcy.md), [WP-060](WP-060-resolve-walls-bombardment-and-siege.md), [WP-074a](WP-074a-complete-district-planning-and-wonder-site-lifecycle.md), [WP-100a](WP-100a-wire-city-lifecycle-helpers.md) |
| Unblocks | [WP-106](WP-106-track-contact-and-public-attitude.md), [WP-112](WP-112-calculate-sources-of-loyalty-pressure.md), [WP-118](WP-118-race-for-world-wonders.md), [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md), [WP-154](WP-154-resolve-elimination-and-domination-victory.md), [WP-107b](WP-107b-settle-illegal-unit-positions.md), [WP-030a](WP-030a-resolve-captured-cities-in-the-browser.md) |
| Human checkpoint | PT-3 |
| Owned rules | `CITY-810..CITY-900` |

## Scope and deliverables

Transfer ownership and capital metadata; verify each keep, raze or liberate option and the order of resulting events.

- **Owns in the game repo:** `src/rules/cities/**/!(slice|commands|events).ts`, `src/rules/districts/buildings.ts` (Palace removal), `src/rules/movement/move.ts`, `src/rules/combat/land.ts`, `src/rules/combat/cityDefense.ts` and `src/rules/combat/system.ts` (WP-035 capture integration), `tests/unit/rules/cities/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-100-resolve-capture-razing-and-liberation.test.ts`, `docs/progress/log/WP-100.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/cities.md](../design/cities.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.13 Changing hands

Canonical input: [cities.md](../design/cities.md#213-changing-hands).

- **CITY-810** **Transfers.** Every change of a city's owner goes through the engine helper `transferCity(city, to, how)` (ARCH-450), which sets `owner = to`, moves the city's territory, districts and wonders, and emits `CityTransferred {city, from, to, how, originalCapital}`; it writes no other `City` field. Cities reacts to every `CityTransferred` (order 110, after combat, districts and wonders, ARCH-440). The **transfer resets**, applied at the point CITY-820, CITY-880 or CITY-890 names: `acquired` becomes `{how, turn: current turn, from}`, and the record it replaces stays readable as `prev` until that reaction ends (CITY-830 reads it); `queue`, `repeat`, `progress`, `overflow`, `locked`, `specialistLocks`, `specialists` and `focus` take their table 3.1 values (`focus` `balanced`). Food and border stores stay unless CITY-820 says otherwise; the name stays. DIST handles districts, buildings, sites and wonders (uniques revert, REG section 5); loyalty.md, trade.md and religion.md apply their transfer rules in their own reactions, after this one. CITY-145 runs at the end of the command or round step. Table 3.14.
- **CITY-820** **Capture**: units-combat.md (City combat) decides that a unit captures a city, applies the combat changes (hit points, walls, units on the tile) and calls `transferCity(city, captor, how)` with `how` = `returned` when `city.founder` is the captor, else `captured` (UNIT-750). Cities' reaction to a `CityTransferred` whose `how` is `captured` or `returned` applies, in order: (1) `food` becomes 0 and population becomes `max(CAPTURE_POP_MIN, floor(population x CAPTURE_POP_KEEP_PERCENT / 100))` through CITY-385 (cause `capture`); (2) the CITY-810 transfer resets; (3) CITY-120 for `from`, CITY-130 for `to`; (4) CITY-850. Barbarians never capture (UNIT-740, UNIT-960); their sack is world.md's (WORLD-330) and involves no transfer.
- **CITY-830** **Raze** is barred if the city (1) is any major's original capital, alive or eliminated; (2) was founded by a city-state; (3) is a Holy City (religion.md); (4) holds a world wonder; (5) was the captor's or a current ally's when the captor's war with `from` began (`_check-completeness.md` G2): `prev.from` (CITY-810) is the captor or a civilization allied with the captor now (diplomacy.md `alliance`), and `prev.turn >= war.since` of the captor's war with `from` (DIP-300). Only the city's last transfer is checked. With no war record between the captor and `from` (a Free City `from`), (5) does not apply.
- **CITY-840** **Liberate** is allowed when the founder is neither the captor nor the civilization the city was taken from, and is either a living major not at war with the captor or a city-state (then conquered).
- **CITY-850** The options are `keep`, plus `raze` and `liberate` where allowed (table 3.15). If `keep` is the only option, the captor founded the city, or the captor is not a major, the city is kept with no dialog. Otherwise `captureChoice = {captor, from, options}` is set and `CaptureChoiceRequired {city, civ, options}` emitted; the hard `captureChoice` blocker holds until `ResolveCapture {city, choice}` picks an offered option. Meanwhile every other cities command on that city is refused (`ERR_CITY_CAPTURE_PENDING`). Before a capture, the selector `captureOptions(city, captor)` returns the options the capture would offer, reading the city's current `acquired` as `prev`.
- **CITY-860** **Keep**: `captureChoice` becomes null; occupation is loyalty.md's.
- **CITY-870** **Raze**, in order: (1) `CityRazed {city, civ, tile}`; (2) for every tile of the city's territory, in TileIndex order: cities calls tiles' exported `removeImprovement(state, ctx, tile)` (TILE-570), which sets `Tile.improvement` to null and `Tile.pillaged` to false, emits nothing and returns the fields it changed (`[]`, `['improvement']` or `['improvement', 'pillaged']`); cities then sets `Tile.owner` and `Tile.city` to null and emits one `TileChanged {tile, fields}` with `fields` = `['owner']` followed by the returned fields (`_check-completeness.md` G2: improvements in the razed territory are removed). Cities never writes `Tile.improvement` or `Tile.pillaged` itself (ARCH-450; tiles-improvements.md section 6 write ownership). (3) engine `removeCity` removes the city, its districts, buildings and sites (`CityRemoved`; DIST-730). Roads, features, resources and units stay.
- **CITY-880** **Liberate**: `captureChoice` becomes null; `transferCity(city, founder, 'liberated')`; cities' reaction applies the CITY-810 transfer resets (population and food kept) and CITY-130 for the founder; at the end of the command CITY-145 moves the liberator's units that may no longer stand anywhere in the liberated territory, City Center included (`UnitMoved`, cause `expelled`). city-states.md revives a city-state; loyalty.md, diplomacy.md and eras-ages.md apply their effects.
- **CITY-890** Revolts and Free City joins (loyalty.md) and cessions (diplomacy.md): cities' reaction applies the CITY-810 transfer resets, CITY-120 for `from` and CITY-130 for `to`, never population loss or a capture choice. CITY-120 and CITY-130 act only when their conditions hold (a capital lost; an original capital regained, which a cession can do only as a return to the founder under DIP-420). A civilization without cities is eliminated by victory-flow.md.
- **CITY-900** City hit points, walls, garrison, strike and healing are units-combat.md's; a new city has its maximum city hit points and `wallHp` 0.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-100-AC1 — Package outcome.** Transfer ownership and capital metadata; verify each keep, raze or liberate option and the order of resulting events.
2. **WP-100-AC2 — `CITY-810`, `CITY-820`, `CITY-830`, `CITY-840`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-100-AC3 — `CITY-850`, `CITY-860`, `CITY-870`, `CITY-880`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-100-AC4 — `CITY-890`, `CITY-900`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-100-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-100-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-100` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-100.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
