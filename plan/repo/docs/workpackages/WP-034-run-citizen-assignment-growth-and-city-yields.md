# WP-034: Run citizen assignment, growth and city yields

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | B |
| Type / size | rules / M |
| Depends on | [WP-016](WP-016-found-cities-and-capitals.md) |
| Unblocks | [WP-017](WP-017-run-production-queues-and-purchases.md), [WP-019](WP-019-choose-and-advance-research.md) |
| Human checkpoint | PT-1 |
| Owned rules | `CITY-220..CITY-280`, `CITY-340..CITY-390`, `CITY-530..CITY-570` |

## Scope and deliverables

Reproduce worked-tile ties, build the ordered yield breakdown and test growth and starvation.

- **Owns in the game repo:** `src/rules/cities/**/!(slice|commands|events).ts`, `tests/unit/rules/cities/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-034-run-citizen-assignment-growth-and-city-yields.test.ts`, `docs/progress/log/WP-034.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/cities.md](../design/cities.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.4 Citizens and the citizen manager

Canonical input: [cities.md](../design/cities.md#24-citizens-and-the-citizen-manager).

- **CITY-220** Population is the number of citizens; each works a tile (`worked`), is a specialist (`specialists`) or is unemployed. Every citizen eats `FOOD_PER_CITIZEN` food and yields `SCIENCE_PER_CITIZEN` science; an unemployed citizen yields `UNEMPLOYED_PRODUCTION` production. Population is never below 1.
- **CITY-230** A tile is **workable** by a city when the city owns it, it is at distance 1 to `WORK_RADIUS`, holds no district, wonder or site, is not a mountain, `feat.ice` or an impassable natural wonder (only `nw.great_barrier_reef` and `nw.crater_lake` are workable), and no military unit of a civilization at war with the owner, a barbarian or a Free City stands on it.
- **CITY-240** The **citizen manager** makes every non-locked assignment as a pure function of population, territory, tile yields, workability, specialist slots, locks, focus and growth state. It runs for every city whose inputs changed at the end of every command and round step (with their reactions), as cities' settle hook (architecture.md ARCH-445 settle step 2); the settle pass after `EndTurn` and after round step 1 leaves settled assignments for round step 2 (CITY-530). On unchanged inputs it changes nothing.
- **CITY-250** **Citizen manager algorithm**:
- **CITY-260** The **growth state** is `stopped` when the housing multiplier is 0%, the city is in amenity Unrest or `L` (CITY-350, loyalty.md LOY-330) is 0; otherwise `capped` when the housing multiplier is 25%; otherwise `growing`.
- **CITY-270** `LockTile {city, tile, lock: true}` is valid when the tile is workable and unlocked and the locked citizens (`|locked|` plus the specialists of locked districts) are fewer than the population; the tile is worked and locked. `lock: false` removes an existing lock and is refused with `ERR_CITY_TILE_NOT_LOCKED` when the tile is not locked. `SetCityFocus {city, focus}` is valid when the focus changes; locks are kept.
- **CITY-280** When locked citizens exceed the population, specialist locks drop first, one citizen at a time, from the locked district with the highest TileIndex (it stays locked at the lower count); then tile locks are removed, lowest citizen manager score (CITY-250) first (ties: highest TileIndex). A locked tile that is no longer owned or workable loses its lock.

### 2.6 Food, growth and starvation

Canonical input: [cities.md](../design/cities.md#26-food-growth-and-starvation).

- **CITY-340** The **food total** `S` is the food `Breakdown` under ARCH-470 with one exception: after the percentage step, the part `BD_CITY_EATEN` of `-FOOD_PER_CITIZEN x population x 10` tenths is added. `S` may be negative.
- **CITY-350** **Growth gain** `g`: if `S <= 0`, `g = S`. If `S > 0` and the city is in Unrest, `g = 0`. Otherwise `g1 = max(0, floor(S x (100 + G + A) / 100))` with `G` the `growth.pct` sum (for example `won.hanging_gardens` +15) and `A` the amenity growth modifier (table 3.6); `g2 = floor(g1 x H / 100)` with `H` the housing multiplier; `g = floor(g2 x L / 100)` with `L` the lowest `loyalty.growthPct` effect for the city (loyalty.md LOY-330), 100 when none applies (a Loyal city).
- **CITY-360** **Food to grow** from `n` to `n + 1` is `roundHalfUp(GROWTH_SCALE_PERCENT x (1000 x (GROWTH_BASE + GROWTH_PER_POP x (n - 1)) + POW15_X1000[n - 1]), 100000)` whole food, which is `round(0.8 x (15 + 8(n - 1) + (n - 1)^1.5))` (architecture.md `POW15_X1000`); compared in tenths. Table 3.4.
- **CITY-370** **Growth** (round step 5, CivId then city ID). `food` is in tenths and `foodToGrow` in whole food, so every comparison uses `10 x foodToGrow`. First `food += g`. If the growth state (CITY-260) is `stopped`, population does not rise and `food = min(food, 10 x foodToGrow(pop) - 1)`. Otherwise, if `food >= 10 x foodToGrow(pop)`, `food = min(food - 10 x foodToGrow(oldPop), 10 x foodToGrow(newPop) - 1)`, population rises by 1 through CITY-385 (cause `growth`, `PopulationChanged`), `CityGrew {city, population}` is emitted and CITY-180 claims a tile. This rule grows a city at most once per turn. Whenever population drops for another reason, CITY-385 applies `food = min(food, 10 x foodToGrow(newPop) - 1)`.
- **CITY-375** **Population grants**: a `grant` effect `{population: n}` (`EffectGranted`; target a city, or a civilization, meaning each of its cities in ascending ID: `won.angkor_wat`, world.md `reward.population`) raises the city's population by `n` at once, ignoring housing, Unrest and CITY-370's once-per-turn limit, one citizen at a time, each through CITY-385 (cause `grant`, one `PopulationChanged` per citizen). `food` stays, capped at `10 x foodToGrow(newPop) - 1` (CITY-385). Each citizen's `PopulationChanged` is followed by one `CityGrew {city, population}` and its CITY-180 claim, and the citizen manager reruns (CITY-240).
- **CITY-380** **Starvation**: if `food < 0`, a city above population 1 sets `food` to 0, loses 1 population through CITY-385 (cause `starvation`) and emits `CityStarved {city, population}`; at population 1, `food` becomes 0 only.
- **CITY-385** **Population changes.** cities exports `setPopulation(state, ctx, city, to, cause)` (architecture.md Table 3.1b, ruling E21), and every change of `City.population` after a city's creation goes through it, inside cities as well: (1) `population` becomes `p = max(1, to)`; (2) `food = min(food, 10 x foodToGrow(p) - 1)` (CITY-370's cap, which bites on a drop); (3) `PopulationChanged {city, from, to: p, cause}` is emitted (architecture.md Table 3.10); (4) the city's inputs have changed, so the citizen manager reassigns its citizens, releasing excess locks by CITY-280, in the settle pass at the end of the command or round step (CITY-240). When `p` equals the current population, nothing changes and nothing is emitted. Causes inside cities: `growth` (CITY-370), `grant` (CITY-375, one call per citizen), `starvation` (CITY-380), `settler` (CITY-050), `capture` (CITY-820 (1)); a rule that also sets `food` does so before the call, and the call's `PopulationChanged` comes before that rule's own `CityGrew` or `CityStarved`. Other systems change population only through this export: world.md's sack (WORLD-330, cause `sack`) and the `setPopulation` debug op (cause `debug`, architecture.md). religion.md recomputes followers on `PopulationChanged` (REL-520, REL-550).
- **CITY-390** Lump food (tiles-improvements.md removals and harvests, `grant` effects of food) is added to `food` at once; growth from it happens in the next growth step under CITY-370, and only if the growth state is not `stopped` then.

### 2.9 City yields

Canonical input: [cities.md](../design/cities.md#29-city-yields).

- **CITY-530** Round step 2 computes each city's `CityYieldSnapshot` (architecture.md 3.5) from the assignments the settle pass left (CITY-240); nothing is stored, and later steps use these values (ARCH-570).
- **CITY-540** Each yield `Breakdown` follows ARCH-470 with base parts in this order: `BD_CITY_CENTER`, `BD_CITY_TILES`, `BD_CITY_SPECIALISTS`, `BD_CITY_UNEMPLOYED` (production), `BD_CITY_POPULATION` (science); then flat additions in ARCH-470 source order (architecture.md 3.8 `EffectSourceKind` order, then content ID), among them `yield.perPopulation` (`floor(population / per) x amount`) and `yield.perWonder` (`amount x` the completed world wonders in the city), both defined by culture-policies.md table 3.6; then district project yield parts (DIST-600, one part labelled with the project, after every effect flat addition), then the percentage step and CITY-340's food exception. Production, gold, science, culture and faith end with a `clamp` to 0. Great-person points are great-people.md's `gpp.*` effects.
- **CITY-550** Civilization totals (`CivYieldSnapshot`) sum the cities' gold, science, culture and faith (one part per city) plus effects with scope `civ`, added after the city totals and never multiplied by a city's percentage step (culture-policies.md POL-020). The empire faith total is completed before the empire culture total; a civ-scope `yield.fromYield {from, to, pct}` (culture-policies.md POL-530, table 3.6) adds the civ part `pctOf(F, pct)` to the `to` total, `F` being the completed `from` total of the same yields step.
- **CITY-560** **Border culture** = culture total + `floor(cultureTotal x b / 100)`, `b` = `border.pct` effects. There is no culture per citizen.
- **CITY-570** UI and AI read these numbers through the cities selectors (`cityYields`, `growth`, `housing`, `amenities`, `nextClaimTile`, `tilePrice`, `itemCost`, `purchasePrice`, `turnsToComplete`, `goldBalance`, `captureOptions`, `foundingPreview`) (ARCH-250). `tilePrice` and `purchasePrice` return `T10` `Breakdown`s: the whole-gold or whole-faith price of CITY-190, CITY-700 and CITY-710 times 10, with each part likewise in tenths (ui-ux.md UI-030 renders them with kind `cost`); the treasury and faith tests and payments of CITY-190 and CITY-720 compare and deduct that same tenths value.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-034-AC1 — Package outcome.** Reproduce worked-tile ties, build the ordered yield breakdown and test growth and starvation.
2. **WP-034-AC2 — `CITY-220`, `CITY-230`, `CITY-240`, `CITY-250`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-034-AC3 — `CITY-260`, `CITY-270`, `CITY-280`, `CITY-340`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-034-AC4 — `CITY-350`, `CITY-360`, `CITY-370`, `CITY-375`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Food to grow. For n = 1 to 10, CITY-360 gives 12, 19, 27, 35, 44, 53, 62, 72, 81, 91.
5. **WP-034-AC5 — `CITY-380`, `CITY-385`, `CITY-390`, `CITY-530`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Starvation. Given population 3, 2.0 food, best surplus -3, when growth runs, then population 2, food 0, `PopulationChanged {from: 3, to: 2, cause: 'starvation'}` followed by `CityStarved {population: 2}` (CITY-385); at population 1, food 0 and no event.
6. **WP-034-AC6 — `CITY-540`, `CITY-550`, `CITY-560`, `CITY-570`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Tile price. Classical, `t` = 6, distance 3: `x` = 70 x 110 = 7,700, price `5 x floor(7,950 / 500)` = 75; Ancient, `t` = 0: 60 at distance 4, 20 at distance 2; Renaissance, `t` = 10, distance 2: 90. Classical, `t` = 1, distance 2: `x` = 25 x 110 = 2,750 (27.5 gold), price `5 x floor(3,000 / 500)` = 30 (the half rounds up; no earlier floor). `tilePrice` returns these prices in tenths (the first is a `Breakdown` totalling 750, CITY-570), and buying the 75-gold tile from a treasury of 1,000 tenths leaves 250. `t` is unchanged after buying.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-034` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-034.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
