# WP-132: Execute missionary and Inquisition actions

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-115](WP-115-calculate-followers-and-passive-pressure.md) |
| Unblocks | [WP-133](WP-133-buy-with-faith-and-apply-belief-effects.md) |
| Human checkpoint | PT-3 |
| Owned rules | `REL-600..REL-720` |

## Scope and deliverables

Check mission charges, target eligibility and opposing pressure removal without religious combat.

- **Owns in the game repo:** `src/rules/religion/**/!(slice|commands|events).ts`, `tests/unit/rules/religion/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-132-execute-missionary-and-inquisition-actions.test.ts`, `docs/progress/log/WP-132.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/religion.md](../design/religion.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.7 Missionaries

Canonical input: [religion.md](../design/religion.md#27-missionaries).

- **REL-600** `unit.missionary` is obtained only by `PurchaseItem {city, item: {kind: 'unit', id: 'unit.missionary'}, currency: 'faith'}`. It is never queued or bought with gold. The purchase is valid when the city has an active `bld.shrine` (`ERR_REL_NO_SHRINE`), a majority religion (`ERR_REL_NO_MAJORITY`) and a free spawn tile (CITY-650), the owner is below its cap (REL-620; `ERR_REL_MISSIONARY_CAP`), and `Civ.faith` covers the price (`ERR_CITY_NOT_ENOUGH_FAITH`).
- **REL-610** **Price** in whole faith: `max(1, floor((MISSIONARY_BASE_FAITH + MISSIONARY_FAITH_PER_ERA x max(0, eraIndex - 1)) x (100 + p) / 100))`, where `eraIndex` is the buyer's civilization era (ERA-040) and `p = max(RELIGIOUS_DISCOUNT_FLOOR, d)`, with `d` the sum of `cost.pct` effects of class `unitReligious` and currency `faith` (Holy Order -25, `pol.piety_theocracy` -25, the Piety finisher -20). Table 3.5 lists the values.
- **REL-620** **Cap.** A civilization may have at most `MISSIONARY_CAP` plus the sum of its `unitCap.flat` effects for `unit.missionary` (Holy Order +1) living Missionaries, counting every religion.
- **REL-630** On creation the religion system records `missionaries[unit] = {religion: the purchase city's majority, strength: 100}`; the unit has `MISSIONARY_CHARGES` charges. The carried religion never changes; the record goes with the unit.
- **REL-635** `missionaries[unit]` is deleted on any `UnitRemoved` of that unit, whatever its cause (`consumed`, `expired`, `killed`, `disbanded`, `eliminated` or another).
- **REL-640** **Movement and safety.** A Missionary uses the civilian slot (UNIT-120), ignores borders (UNIT-190), embarks with `abl.embark_land` and has table 3.5's statistics; it never attacks, is never attacked, has no upkeep, healing or promotions. A military unit of a civilization at war with its owner, or a barbarian, that enters its tile removes it (UNIT-760, `UnitRemoved` cause `killed`).
- **REL-650** `SpreadReligion {unit, city}` is valid when: `unit` is an own Missionary (`ERR_REL_NOT_MISSIONARY`) with `moves > 0` (`ERR_REL_NO_MOVES`); the city's City Center tile is the unit's tile or adjacent to it (`ERR_REL_SPREAD_RANGE`); and the city is not immune to the carried religion (REL-720; `ERR_REL_CITY_IMMUNE`). The target may be any city: own, another major's, a city-state's or a Free City's.
- **REL-660** **Spread effect**, in order: (1) every pressure key other than the carried religion R, `none` included, loses `floor(p_k x MISSIONARY_REDUCE_PCT / 100)`; (2) R gains `floor(MISSIONARY_SPREAD x strength / 100)`; (3) REL-550 with cause `missionary` and `by` the owner; (4) `ReligionSpread {unit, civ, city, religion, amount}` is emitted; (5) charges fall by 1 and `moves` becomes 0; (6) at 0 charges the unit is removed (`UnitRemoved` cause `consumed`). REL-940 checks for a broken promise.
- **REL-670** **Attrition**, in step 11: each Missionary on a tile owned by a major civilization other than its owner, which neither grants open borders to its owner nor is allied with it, loses `MISSIONARY_ATTRITION_PCT` strength. At strength 0 or less it is removed (`UnitRemoved` cause `expired`). There is no attrition on own, unowned, city-state or Free City tiles.

### 2.8 The Inquisition

Canonical input: [religion.md](../design/religion.md#28-the-inquisition).

- **REL-700** `LaunchInquisition {city}` is valid when: the city is the civilization's own; `inquisitionReadyTurn` is null or at most the current turn (`ERR_REL_INQUISITION_COOLDOWN`); some religion other than the owner's state religion has pressure above 0 in the city (`ERR_REL_NOTHING_TO_PURGE`); and `Civ.faith` covers the price (`ERR_REL_NOT_ENOUGH_FAITH`). The price is REL-610's formula with `p = max(RELIGIOUS_DISCOUNT_FLOOR, d)`, `d` the sum of `cost.pct` effects of class `inquisition` and currency `faith`. It needs no building and no religion: a civilization with no state religion purges every religion.
- **REL-710** **Effect**, in order: the price is deducted; every religion key `k` except the owner's state religion becomes `floor(p_k x INQUISITION_KEEP_PCT / 100)` (`none` and the state religion are unchanged); `inquisitionReadyTurn = turn + INQUISITION_COOLDOWN_TURNS`; `immuneUntil = turn + INQUISITION_IMMUNITY_TURNS`; REL-550 with cause `inquisition` and `by` the civilization; `InquisitionLaunched {city, civ}` is emitted.
- **REL-720** **Immunity.** While `turn < immuneUntil`, `SpreadReligion` into the city is refused for every religion other than the city owner's state religion at the time of the spread. Passive and route pressure are unaffected. Cooldown and immunity stay with the city through a change of owner.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-132-AC1 — Package outcome.** Check mission charges, target eligibility and opposing pressure removal without religious combat.
2. **WP-132-AC2 — `REL-600`, `REL-610`, `REL-620`, `REL-630`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Cap and price (REL-600 to REL-620). A Medieval-era civilization with 2 living Missionaries and 500 faith is refused a third (`ERR_REL_MISSIONARY_CAP`); with Holy Order the third costs 112 faith (150 x 75%, floored), leaving 388.
3. **WP-132-AC3 — `REL-635`, `REL-640`, `REL-650`, `REL-660`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Missionary flips a city (REL-650, REL-660). Given a population-8 city owned by the Missionary's owner (so no attrition, REL-670) with `{none: 800}`, no other pressure, a population that stays 8, and an adjacent full-strength Buddhism Missionary, when it spreads, then pressure is `{none: 600, buddhism: 400}`, followers `none` 5, Buddhism 3, no majority, and the unit has 1 charge and 0 moves; after a second spread next turn, `{none: 450, buddhism: 800}`, followers `none` 3, Buddhism 5, majority Buddhism (`CityConverted` cause `missionary`, `by` the owner), and the unit is removed (`consumed`).
4. **WP-132-AC4 — `REL-670`, `REL-700`, `REL-710`, `REL-720`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Attrition (REL-670). A strength-100 Missionary on a tile of B, which grants no open borders and is not allied, has strength 75 after step 11, so a spread adds 300; after four steps it is removed (`expired`). If B grants open borders after the first step, the strength stays 75.
5. **WP-132-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-132-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-132` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-132.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
