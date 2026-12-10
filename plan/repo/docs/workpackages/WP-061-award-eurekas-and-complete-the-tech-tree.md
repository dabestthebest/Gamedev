# WP-061: Award eurekas and complete the tech tree

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-019](WP-019-choose-and-advance-research.md), [WP-053](WP-053-transcribe-empire-ruleset-data.md), [WP-055](WP-055-build-district-buildings-and-projects.md), [WP-057](WP-057-connect-roads-and-read-resource-stocks.md) |
| Unblocks | [WP-060a](WP-060a-record-steel-transition.md), [WP-062](WP-062-buy-and-grant-social-policies.md), [WP-067](WP-067-expose-the-technology-tree.md), [WP-070f](WP-070f-expose-read-only-builder-score-inputs.md), [WP-102](WP-102-track-civilizations-world-eras-and-moments.md), [WP-102b](WP-102b-resolve-world-era-transitions.md), [WP-117a](WP-117a-apply-great-person-research.md) |
| Human checkpoint | PT-2 |
| Owned rules | `TECH-400..TECH-470`, `TECH-600`, `TECH-700..TECH-720`, `TECH-900..TECH-910` |

## Scope and deliverables

Track eureka triggers and partial progress, prove deterministic free tech, verify all prerequisites reach Rocketry, and show Future Tech behaviour.

- **Owns in the game repo:** `data/rules/techs.json`, `data/i18n/en/empire-roster.json`, `tests/fixtures/ruleset/techs.json`, `tests/acceptance/wp-061-repeat-future-tech.test.ts`, `tests/acceptance/wp-061-ordinary-triggers-and-free-tech.test.ts`, `tests/acceptance/wp-061-village-eureka-completion.test.ts`, `src/rules/tech/**/!(slice|commands|events).ts`, `tests/unit/rules/tech/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-061-award-eurekas-and-complete-the-tech-tree.test.ts`, `docs/progress/log/WP-061.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/technology.md](../design/technology.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.5 Eurekas

Canonical input: [technology.md](../design/technology.md#25-eurekas).

- **TECH-400** Every tech except `tech.pottery`, `tech.mining` and `tech.animal_husbandry` has one eureka with the trigger given in table 3.4. `tech.future_tech` has none.
- **TECH-410** When a eureka triggers for a civilization and a tech, and the civilization neither knows the tech nor already has a eureka on it, the tech becomes **boosted** with percentage `e = min(EUREKA_PERCENT + bonus, EUREKA_PERCENT_MAX)`, where `bonus` is the sum of the `pct` parameters of the civilization's active `eureka.pct` effects at that moment, collected with `collectEffects` for the civilization (architecture.md ARCH-460; scope `civ`). The tech system never tests for a dedication, age or policy by ID. In version 1 the sources are exactly: Free Inquiry's golden effect, `+FREE_INQUIRY_EUREKA_BONUS` while the civilization is in a Golden age with Free Inquiry as its dedication or in a Heroic age with Free Inquiry as one of its two dedications (eras-ages.md ERA-410, ERA-560; supplied by the `eras` effect provider, source kind `dedication`, ERA-420); and the Rationalism policy Scientific Revolution, `+10` once adopted (culture-policies.md table 3.3, kind defined in its table 3.6). `e` is locked at that moment and never changes; it is stored per tech in the state field `boosted` (tech to percentage). The event `EurekaTriggered {civ, tech, cause}` is emitted (architecture.md 3.10), with `cause` `trigger` for a table 3.4 predicate and the cause TECH-450 names for the other sources; notifications read the percentage from `boosted`. A eureka for a tech the civilization knows or has already boosted has no effect and emits nothing.
- **TECH-420** A eureka can trigger for any tech the civilization does not know, whether or not its prerequisites are known and whether or not it is the current research. If, after the boost, the tech's stored progress is at least its effective cost, the tech completes at once with cause `eureka` (TECH-330).
- **TECH-430** Trigger predicates (table 3.5) are evaluated for a civilization immediately after each event in the "Evaluated after" column of table 3.4 that concerns that civilization, and after every `CityTransferred` event (capture, liberation, a Free City joining) for its new owner `to`, in column-then-row order of the techs. Counting rules:
- **TECH-440** For the Navigation eureka, a **continent** is a landmass of map generation (map.md) with at least `EUREKA_CONTINENT_MIN_TILES` land tiles. "Reveal a tile of a second continent" is true when the civilization has revealed at least one land tile on each of two different continents.
- **TECH-450** Eurekas also come from these sources, each emitting `EurekaTriggered` with the cause given in brackets:
- **TECH-460** A random eureka draws from the pool of techs that have a eureka, that the civilization does not know and has not boosted, and whose era is the civilization's era (eras-ages.md) or up to `RANDOM_EUREKA_ERA_SPAN` eras later (or the pool the source names). The pool is sorted by column, then row, and the tech at index `rng.int(0, poolSize - 1)` is boosted. The generator comes from the source (architecture.md ARCH-610, Table 3.12), one draw per random eureka and none when the pool is empty:
- **TECH-470** The eureka fallback adds `floor(baseCost10 x EUREKA_FALLBACK_PERCENT / 100)` to the bank, where `baseCost10` is the lowest base cost among the techs the civilization does not know (the next Future Tech cost when the tree is complete). The event `ResearchGranted {civ, amount, cause}` is emitted, with `cause` `greatPerson`, `free` or the source that fell back.

### 2.7 Free technologies

Canonical input: [technology.md](../design/technology.md#27-free-technologies).

- **TECH-600** A free tech (a `freeTech` grant gives as many as its count, culture-policies.md table 3.6; in version 1 the only source is the Rationalism finisher, one on adoption, culture-policies.md table 3.2; no wonder grants one, districts-buildings-wonders.md section 6) completes the civilization's current research; if the queue is empty, it completes the available tech with the lowest base cost, ties broken by column and then row. The tech completes with cause `free`. Any progress already stored on it counts as excess and goes to the bank under TECH-330. A free tech never targets `tech.future_tech`; if the tree is complete, it gives the TECH-470 fallback instead.

### 2.8 Future Tech

Canonical input: [technology.md](../design/technology.md#28-future-tech).

- **TECH-700** Once a civilization knows all 40 techs, `tech.future_tech` is available and repeatable. Its cost in tenths is `floor(FUTURE_TECH_BASE_COST x 10 x (100 + FUTURE_TECH_STEP_PERCENT x r) / 100)`, where `r` is the number of Future Techs the civilization has completed: 1,110, 1,221, 1,332, 1,443 science and so on.
- **TECH-710** Future Tech has no eureka and no catch-up discount and unlocks nothing. Each completion adds 1 to the civilization's `futureTechs` count, which victory-flow.md uses for the score display only, and emits `FutureTechResearched {civ, count}` (count = the new `futureTechs`) instead of `TechResearched`. The progress record restarts at 0 and the next repeat costs the next TECH-700 value.
- **TECH-720** While the tree is complete, the queue is always `[tech.future_tech]`; it cannot be cleared or changed.

### 2.10 Majority-known techs (shared selectors)

Canonical input: [technology.md](../design/technology.md#210-majority-known-techs-shared-selectors).

- **TECH-900** `isHalfKnown(state, tech)` is true when `2 x k >= n`, where `n` is the number of living major civilizations and `k` the number of them that know `tech`. Eliminated civilizations, city-states, Free Cities and barbarians never count in `n` or `k`. It is recomputed whenever it is read. `2 x k >= n` is the same test as `k >= ceil(n / 2)`. Readers: world.md WORLD-030 (barbarian-known techs) and units-combat.md UNIT-320 (barbarian ships enter Ocean while `tech.navigation` is half-known), city-states.md CS-020 (what a city-state knows), loyalty.md LOY-520 and units-combat.md UNIT-640 (Free City and city-state unit types and city strength), and units-combat.md UNIT-650 and UNIT-730 (Urban Defenses of city-state and Free City cities: their owner knows Steel while `isHalfKnown(state, tech.steel)` is true).
- **TECH-910** `bestUnitKnownByHalf(state, role)` returns the best unit type of a role whose unlocking tech satisfies TECH-900, or `null` when no type of the role qualifies. It works as follows:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-061-AC1 — Package outcome.** Track eureka triggers and partial progress, prove deterministic free tech, verify all prerequisites reach Rocketry, and show Future Tech behaviour.
2. **WP-061-AC2 — `TECH-400`, `TECH-410`, `TECH-420`, `TECH-430`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Heroic Free Inquiry (TECH-410). Given A is in a Heroic age with the dedications Free Inquiry and To Arms! (`dedicationChoice = 0`), A has not adopted Scientific Revolution, and there are 2 living civilizations, none knowing Shipbuilding, when A owns its second naval unit, then `collectEffects` for A returns one `eureka.pct` effect of 10 (source kind `dedication`), and Shipbuilding is boosted with e = 40 and effective cost 540. Had A also adopted Scientific Revolution, e would be `min(30 + 10 + 10, 50) = 50`. In a Normal age with Free Inquiry chosen, e is 30, because a Normal age applies no golden effects (ERA-410).
3. **WP-061-AC3 — `TECH-440`, `TECH-450`, `TECH-460`, `TECH-470`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-061-AC4 — `TECH-600`, `TECH-700`, `TECH-710`, `TECH-720`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-061-AC5 — `TECH-900`, `TECH-910`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Majority-known selectors (TECH-900, TECH-910). Given 4 living majors, exactly 2 of which know Castles, exactly 2 others know Apprenticeship, exactly 1 knows Sailing, and none knows a Renaissance tech, when the selectors are read, then:
6. **WP-061-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-061` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-061.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
