# WP-133: Buy with faith and apply belief effects

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-133a](WP-133a-register-faith-purchase-and-belief-contracts.md) |
| Unblocks | [WP-117](WP-117-activate-great-people-and-transfer-great-works.md), [WP-119](WP-119-integrate-trade-with-diplomacy-and-religion.md), [WP-119a](WP-119a-register-trader-immunity.md), [WP-134](WP-134-recruit-pass-and-patronize-great-people.md), [WP-121d](WP-121d-expose-missionary-and-inquisition-actions.md), [WP-133b](WP-133b-publish-religion-dashboard-queries.md) |
| Human checkpoint | PT-3 |
| Owned rules | `REL-800..REL-990` |

## Scope and deliverables

Debit exact faith, check refusal priorities and test cross-system belief effects.

- **Owns in the game repo:** Religion runtime and acceptance, the city purchase, diplomatic conversion and combat consumers listed in the package index, and `docs/progress/log/WP-133.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/religion.md](../design/religion.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 Faith purchases

Canonical input: [religion.md](../design/religion.md#29-faith-purchases).

- **REL-800** Table 3.6 is the complete list of what faith buys. Nothing else may be bought with faith: no district, wonder, project, repair, tile, military unit, Trader, Settler or Builder (except the Monumentality golden bonus, ERA-550).
- **REL-810** Faith prices are the same for every civilization and difficulty level. Difficulty changes only AI faith income (canonical ruling B5, victory-flow.md).
- **REL-820** `bld.shrine` and `bld.temple` may be bought with faith in any city where they could be bought with gold (DIST-500), at CITY-710's price. This system provides the permission as a `purchase.allow` effect with source kind `system`.
- **REL-830** Worship buildings (REL-450) and, under `bel.jesuit_education`, the buildings of `dist.campus`, `dist.seowon`, `dist.theater_square` and `dist.acropolis` may be bought with faith at CITY-710's price, in cities whose majority religion has the belief, when DIST-500's other conditions hold.
- **REL-840** Faith prices that come from a formula (CITY-710, REL-610, patronage) take the `cost.pct` effects for currency `faith`. The pantheon and Enhance Religion prices are fixed and take none.

### 2.10 Effects on other systems

Canonical input: [religion.md](../design/religion.md#210-effects-on-other-systems).

- **REL-900** **Loyalty.** loyalty.md LOY-230 computes religion's loyalty term (`LOYALTY_RELIGION_OWN`, `LOYALTY_RELIGION_OTHER`, shown as `BD_LOY_RELIGION`) from this system's selectors `foundedReligion(civ)` (the religion the civilization founded, or null) and `majority(city)` (REL-540). This system provides no `loyalty.flat` effect.
- **REL-910** **Amenities and housing.** Religion's only amenity and housing effects are `bel.river_goddess` (+2 amenities, +2 housing), `bld.stupa` (+1 amenity) and `bel.feed_the_world` (+1 housing per Shrine and per Temple). Religion does not affect war weariness.
- **REL-920** **Shared faith.** Two major civilizations with the same non-null state religion each hold the live attitude modifier `attitude.shared_faith` toward the other (table 3.11).
- **REL-930** **Conversion grievances.** When `CityConverted` has cause `missionary`, its city is owned by a major V, `by` is another major A, and `to` is not null and is not V's state religion (REL-350, as it was just before the conversion), V records `attitude.converted_our_cities` toward A. If the city is the Holy City of the religion V founded, V instead records `attitude.converted_our_holy_city`. Passive, route, founding, population and inquisition conversions never count, nor does a spread that leaves the city with no majority or converts it to V's own state religion. Values and durations are in table 3.11. diplomacy.md's `promise.stop_converting` trigger counts only these qualifying conversions.
- **REL-940** **Promise.** After such a conversion, V may ask A for `promise.stop_converting` (ai.md decides when). While the promise runs, any `SpreadReligion` by A into a city owned by V is valid but breaks the promise (diplomacy.md applies the consequences). The UI warns before the command is sent.
- **REL-950** **Transfer of a city** (capture, liberation, revolt, joining, cession): pressure, followers, majority, worship buildings and Missionary records are unchanged; a Holy City stays its religion's Holy City and cannot be razed (CITY-830); founder beliefs stay with the founder; the pantheon changes under REL-130.
- **REL-960** **Elimination.** The civilization's religion persists; its founder and enhancer effects end (Scripture included, REL-420); its pantheon belief stays taken (REL-140); if it is in `foundable` it leaves it, and its slot stays used (REL-290).
- **REL-970** A razed city's `CityReligion` record is deleted; the religion limit is unaffected.
- **REL-980** **City-states and Free Cities** take part in pressure as both source and target and count toward founder beliefs. They never found pantheons or religions, buy Missionaries or launch Inquisitions. Religious city-state bonuses are city-states.md's.
- **REL-990** **Era score.** eras-ages.md rows 8 to 11 read `PantheonFounded`, `ReligionFounded`, `ReligionEnhanced` and `CityConverted`. **Tech.** The Theology eureka reads `ReligionFounded` (technology.md 3.4).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-133-AC1 — Package outcome.** Debit exact faith, check refusal priorities and test cross-system belief effects.
2. **WP-133-AC2 — `REL-800`, `REL-810`, `REL-820`, `REL-830`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-133-AC3 — `REL-840`, `REL-900`, `REL-910`, `REL-920`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Follower belief abroad and loyalty (REL-420, REL-900; loyalty.md LOY-230). B's city follows Buddhism (Work Ethic) with an active Shrine and Temple: its production `Breakdown` shows "Work Ethic +2" and "Work Ethic +4"; after it converts to Islam both parts are gone from the next `yields` step. A (founder of Buddhism) gets +3 per turn in a Buddhist city, -3 in an Islamic city and 0 in a city with no majority, each as `BD_LOY_RELIGION`; B, with no founded religion, gets 0. No loyalty `Breakdown` holds a `loyalty.flat` part from religion.
4. **WP-133-AC4 — `REL-930`, `REL-940`, `REL-950`, `REL-960`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Population fall (REL-550). A population-3 city with `{none: 50, R: 150, S: 100}` has followers R 2, S 1, `none` 0 and majority R. When starvation lowers it to population 2 (`PopulationChanged {from: 3, to: 2, cause: starvation}`), then no pressure changes, the followers are R 1, S 1, `none` 0, the majority is null and `CityConverted {from: R, to: null, cause: population, by: null}` is emitted; no attitude modifier is recorded (REL-930).
5. **WP-133-AC5 — `REL-970`, `REL-980`, `REL-990`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-133-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-133` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-133.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
