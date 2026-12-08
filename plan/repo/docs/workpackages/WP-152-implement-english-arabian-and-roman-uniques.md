# WP-152: Implement English, Arabian and Roman uniques

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-115](WP-115-calculate-followers-and-passive-pressure.md), [WP-119](WP-119-integrate-trade-with-diplomacy-and-religion.md), [WP-151](WP-151-implement-aztec-korean-and-greek-uniques.md) |
| Unblocks | — |
| Human checkpoint | PT-4 |
| Owned rules | `CIV-500..CIV-730` |

## Scope and deliverables

Exercise the harbour, religion, trade and founding interactions, preserving registry order and normal eligibility.

- **Owns in the game repo:** `src/rules/abilities/**/!(slice|commands|events).ts`, `tests/unit/rules/abilities/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-152-implement-english-arabian-and-roman-uniques.test.ts`, `docs/progress/log/WP-152.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/civilizations.md](../design/civilizations.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.6 England (Victoria)

Canonical input: [civilizations.md](../design/civilizations.md#26-england-victoria).

- **CIV-500** **The Sun Never Sets, clause 1:** two `moves.flat` effects (scope `units`, UNIT-030): +`ENGLAND_NAVAL_MOVES` with condition `self.class {in: [uclass.naval_melee, uclass.naval_ranged]}` (units-combat.md table 3.14: true when the unit's class is listed), and +`ENGLAND_EMBARKED_MOVES` with condition `self.embarked` (UNIT-340), which only a land unit (military, civilian, religious or great person) can meet. No other English unit gets either.
- **CIV-510** **Clause 2:** international routes whose origin city meets `hasDistrict {district: dist.harbor}` (culture-policies.md table 3.6: completed and active, DIST-030; the Dockyard counts as its unique replacement) yield +`ENGLAND_ROUTE_GOLD` gold to the origin (`tradeRoute.yield`, TRADE-560). A pillaged or occupied Harbor or Dockyard gives nothing.
- **CIV-520** **Royal Navy Dockyard** (table 3.5) replaces `dist.harbor`: Harbor placement, adjacency (B1 to B3), buildings, naval production and spawn tile, and trade-capacity status (TRADE-200), plus CIV-530 to CIV-550.
- **CIV-530** **Dockyard ships.** When a naval unit is trained or bought in a city, `Unit.movesBonus` is set to the sum of that city's active `moves.trainedHere` effects for the naval domain (whole MP, schema type `int`, table 3.12; the Dockyard gives `DOCKYARD_TRAINED_MOVES`), else 0. Maximum movement is `maxMoves = 4 x (base + Unit.movesBonus + sum of applicable moves.flat effects)` in Q4 with every term in MP, which is UNIT-030's formula for a unit that is not embarked (its `baseQ4` includes `4 x Unit.movesBonus`; the contract field `Unit.movesBonus`, default 0, section 6); when `movesBonus > 0` the movement `Breakdown` has the part `BD_UNIT_TRAINED_BONUS` labelled with the district ("Royal Navy Dockyard +1"). It is permanent: an upgrade keeps it (UNIT-910), and losing the city changes nothing. Granted, spawned and levied units get 0; a Venetian Arsenal copy (`doubleNavalUnits`) copies the original's value.
- **CIV-540** **Colonial gold.** The Dockyard yields +`DOCKYARD_OFF_HOME_GOLD` gold to its city while `city.offHomeLandmass` holds (table 3.12): the city stands on a continent (TECH-440) other than the landmass of its owner's original capital, the same "new continent" test as eras-ages.md moment row 7.
- **CIV-550** **Extra capacity.** The Dockyard gives `tradeRoute.capacity` +`DOCKYARD_EXTRA_CAPACITY` (scope `thisCity`) while the city also has an active `dist.commercial_hub`, so such a city adds 2 to capacity instead of TRADE-200's 1.

### 2.7 Arabia (Saladin)

Canonical input: [civilizations.md](../design/civilizations.md#27-arabia-saladin).

- **CIV-600** **The Last Prophet, clause 1:** Arabia has the flag `greatPerson.reserveLastProphet`, applied by GP-470: when a claim leaves `openSlots = 1` (GP-210) with the prophet offer not empty and Arabia is prophet-eligible (it holds no prophet, GP-450), Arabia claims the offered prophet at once (method `free`). Founding then follows religion.md; the claim never expires (REL-290). GP-470 is checked only inside a claim (GP-330 step 7, REL-260): only a claim can trigger the reservation, never an elimination or any other event, and no slot ever reopens (REL-290, GP-480). The free claim spends no prophet points. It closes the Great Prophet class for Arabia (GP-150), so its pool stays as it is until the next round step 12.2, which converts the pool plus that round's prophet points to faith (GP-130, GP-150, REL-270); the claim itself converts nothing. religion.md REL-280 restates GP-470's trigger and only applies REL-260 to the resulting claim; there is no second handler or trigger.
- **CIV-610** **Clause 2:** let `f` be the following cities (REL-440) of the religion Arabia founded that Arabia does not own (majors', city-states' and Free Cities' cities alike), 0 while it has founded none. Arabia gets +`ARABIA_SCIENCE_PER_CITY x f` science and +`ARABIA_CULTURE_PER_CITY x f` culture in its empire totals (scope `civ`, CITY-550).
- **CIV-620** **Madrasa** (table 3.4b) replaces `bld.university`: +`MADRASA_SCIENCE` science, +`MADRASA_HOUSING` housing and faith equal to its Campus's adjacency value (`yield.fromAdjacency`, DIST-370; tenths, never rounded). Like the University it needs `bld.library`, gives 1 specialist slot and +1 Great Scientist point (DIST-400, DIST-410) and satisfies the Research Lab's requirement.

### 2.8 Rome (Trajan)

Canonical input: [civilizations.md](../design/civilizations.md#28-rome-trajan).

- **CIV-700** **All Roads Lead to Rome, clause 1:** handler `romeFreeMonument` reacts to `CityFounded` by Rome (capital included) by emitting `EffectGranted {target: {kind: 'city', city}, effect: {kind: 'grant', scope: 'thisCity', params: {building: {buildings: ['bld.monument'], cities: {kind: 'target'}, goldFallback: false}}, when: []}, source: {kind: 'civAbility', id: 'civ.rome', civ: <Rome's CivId>, city: null}}`, the `building` grant schema of great-people.md table 3.6 as POL-570 uses it. The districts system applies it by DIST-495: the Monument is appended to the City Center's buildings and `BuildingCompleted` is emitted, with no production and no purchase; a city that already has a Monument gets nothing and no gold. Transferred cities get no Monument.
- **CIV-710** **Clause 2:** handler `romeCityLinks` reacts to `CityFounded` by Rome and to `CityTransferred` with `to` = Rome (any `how`): (1) unless Rome already has a post there, `establishTradingPost(state, rome, city)` (TRADE-680); (2) the road of CIV-720.
- **CIV-720** **Road.** A breadth-first search in steps runs from the city's City Center over tiles that are passable land (TILE-040), not natural wonders, and unowned or Roman, up to `ROME_ROAD_RANGE` steps. The target is the other Roman city whose City Center is reached in the fewest steps (ties: lower CityId); if none, no road. The path runs back from the target, each step to the neighbour whose search distance is one less, lowest `TileIndex` first. Every path tile, both City Centers included, in path order from the target, is passed to `addRoad(state, ctx, tile, 'city')` (TILE-820, exported by `rules/tiles`), which lays a road and emits `RoadBuilt {tile, by: 'city'}` and `TileChanged` only where none exists. This is the "Rome" source of tiles-improvements.md TILE-810 and table 3.12.
- **CIV-730** **Legion** (table 3.4) replaces `unit.swordsman`. Every Legion, however created (upgrades included), starts with `LEGION_CHARGES` charges, unaffected by `charges.flat`, and has the actions of tiles-improvements.md table 3.9. With 0 charges it stays a combat unit. Upgrading to `unit.man_at_arms` removes its charges.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-152-AC1 — Package outcome.** Exercise the harbour, religion, trade and founding interactions, preserving registry order and normal eligibility.
2. **WP-152-AC2 — `CIV-500`, `CIV-510`, `CIV-520`, `CIV-530`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-152-AC3 — `CIV-540`, `CIV-550`, `CIV-600`, `CIV-610`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-152-AC4 — `CIV-620`, `CIV-700`, `CIV-710`, `CIV-720`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-152-AC5 — `CIV-730`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-152-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-152` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-152.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
