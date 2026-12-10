# WP-060: Resolve walls, bombardment and siege

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-018](WP-018-predict-and-resolve-land-attacks.md), [WP-055](WP-055-build-district-buildings-and-projects.md), [WP-058](WP-058-enable-ships-embarking-and-harbour-access.md), [WP-060a](WP-060a-record-steel-transition.md) |
| Unblocks | [WP-070a](WP-070a-evaluate-visible-tile-danger.md), [WP-100](WP-100-resolve-capture-razing-and-liberation.md), [WP-123](WP-123-plan-operations-tactics-and-naval-landings.md), [WP-151](WP-151-implement-aztec-korean-and-greek-uniques.md) |
| Human checkpoint | PT-2 |
| Owned rules | `UNIT-680..UNIT-735` |

## Scope and deliverables

Measure wall and city damage and strike limits, with the design siege and recovery scenarios.

- **Owns in the game repo:** `src/rules/combat/**/!(slice|commands|events).ts`, `tests/unit/rules/combat/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-060-resolve-walls-bombardment-and-siege.test.ts`, `docs/progress/log/WP-060.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/units-combat.md](../design/units-combat.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Cities and Encampments

Canonical input: [units-combat.md](../design/units-combat.md#210-cities-and-encampments).

- **UNIT-680** **Encampment:** a completed Encampment has `ENCAMPMENT_MAX_HP` (100) HP (`District.hp`, written only by the combat system). The combat system's reactions set `hp = ENCAMPMENT_MAX_HP` on `DistrictCompleted` for an Encampment and on `DistrictRepaired` with `building` null for an Encampment (the restoration DIST-670 names); an Encampment site, like every other district, has `hp` 0. Its CS is UNIT-630's formula with `B - CITY_UNIT_OFFSET` in place of `max(B - CITY_UNIT_OFFSET, G)`, hills read on its tile and the wound penalty from its HP; it has no wall layer. While its HP is above 0 and it is not pillaged it exerts ZOC, cannot be entered by enemies, shields units on it (UNIT-440) and may strike (`EncampmentStrike`) as UNIT-670, once per turn (`District.strikeTurn`), only while its city's walls stand.
- **UNIT-690** **Encampment at 0 HP:** no strike, no ZOC, units on it are targetable. An enemy melee-capable land unit may enter it (move or advance) when no military unit of its owner is on it: the Encampment and its buildings become pillaged, civilians there are captured (UNIT-760), `DistrictCaptured {tile, by}` is emitted. It stays the city's; its repair (districts-buildings-wonders.md DIST-670) restores 100 HP through UNIT-680's reaction.
- **UNIT-700** **Besieged:** a city or Encampment whose every adjacent non-impassable tile (water included) is occupied by a military unit at war with its owner or covered (UNIT-280) by such a civilization's ZOC-exerting land unit or ship. Enemy City Centers and Encampments do not count. A coastal city is therefore besieged only with its water neighbours covered.
- **UNIT-710** **Healing** (round step `cityDefense`): a city not besieged gains `CITY_HEAL` (20) HP up to 200; a completed, unpillaged Encampment not besieged gains `ENCAMPMENT_HEAL` (20) up to 100.
- **UNIT-720** **Wall regeneration** (same step, after healing): a city with maximum wall HP above 0 and `wallHp` below it, not besieged, with `lastDamagedTurn` null or at most current turn - `WALL_REGEN_DELAY` (3), gains `floor(maximum / WALL_REGEN_DIVISOR)` (one third), up to the maximum. There is no wall repair project.
- **UNIT-730** **Wall HP changes:** a completed or bought walls building adds its 75 HP up to the new maximum (also at 0 HP; such walls stand only once HP is above 0, UNIT-650); a major civilization learning Steel adds `300 - previous maximum` to each of its cities (reaction to its `TechResearched`); a city-state or Free City city gains `300 - previous maximum` when `isHalfKnown(state, tech.steel)` (TECH-900) first becomes true, checked in the reaction to each `TechResearched` of `tech.steel` (value before the event against value after). When the elimination of a major changes that value, the maximum follows (recomputed when read) and the reaction to `CivEliminated` sets `wallHp = min(wallHp, maximum)`, with no HP added. On an ownership change the maximum is recomputed for the new owner and `wallHp` becomes 0 on capture, `min(wallHp, maximum)` otherwise.
- **UNIT-735** **Exports for other systems** (ARCH Table 3.1b, combat row; ruling E21). `City.hp` and `City.wallHp` are combat fields (ARCH 3.6, ARCH-450): after the city record is created (cities.md table 3.1: `hp` 200, `wallHp` 0), other systems change them only through these exports:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-060-AC1 — Package outcome.** Measure wall and city damage and strike limits, with the design siege and recovery scenarios.
2. **WP-060-AC2 — `UNIT-680`, `UNIT-690`, `UNIT-700`, `UNIT-710`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-060-AC3 — `UNIT-720`, `UNIT-730`, `UNIT-735`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Walls bought at 0 HP (UNIT-650, UNIT-730). Given B's city at 0 HP with no walls, when B buys `bld.ancient_walls`, then `wallHp` is 75, `cityStrength` has no wall part and B's `CityStrike` is refused (`ERR_COMBAT_CANNOT_STRIKE`); when A's Warrior then enters the City Center, the city is captured and `wallHp` becomes 0.
4. **WP-060-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-060-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-060-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-060` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-060.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
