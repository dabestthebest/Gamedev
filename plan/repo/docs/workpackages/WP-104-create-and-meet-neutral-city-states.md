# WP-104: Create and meet neutral city-states

| Field | Value |
|---|---|
| Milestone | M3 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-101](WP-101-place-city-states-and-natural-wonders.md), [WP-103](WP-103-apply-ages-and-dedications.md), [WP-104a](WP-104a-gate-city-state-commands.md), [WP-115](WP-115-calculate-followers-and-passive-pressure.md) |
| Unblocks | [WP-106](WP-106-track-contact-and-public-attitude.md), [WP-124f](WP-124f-choose-city-state-production.md), [WP-128a](WP-128a-register-envoy-effect-contracts.md), [WP-128](WP-128-assign-envoys-and-apply-bonus-tiers.md), [WP-151](WP-151-implement-aztec-korean-and-greek-uniques.md) |
| Human checkpoint | PT-3 |
| Owned rules | `CS-010..CS-220` |

## Scope and deliverables

Generate, initialize and meet neutral cities without mixing in states excluded by the roster constraints; initialize faith state through the WP-115 contract.

- **Owns in the game repo:** `src/rules/citystates/**/!(slice|commands|events).ts`, `tests/unit/rules/citystates/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-104-create-and-meet-neutral-city-states.test.ts`, `docs/progress/log/WP-104.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/city-states.md](../design/city-states.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

Shared consumers: setup creates the seats; combat initializes wall health; movement applies the unit restrictions; production and district placement read half-known tech and city-state availability; tech and unit upgrade selectors expose half-known tech and free upgrade targets; diplomacy initializes major–city-state pairs and records contact. Major contact and public attitude remain with WP-106, envoy effects with WP-128, and the quest lifecycle with WP-105. WP-124f activates the city-state production blocker with the AI-860 production choice.

## Spec, data and interfaces

### 2.1 Definitions, roster and selection

Canonical input: [city-states.md](../design/city-states.md#21-definitions-roster-and-selection).

- **CS-010** A **city-state** is a civilization with `kind = 'cityState'` (ARCH 3.6) made from one row of table 3.2; it is **living** while `Civ.alive`. War and peace between a city-state and a major read `state.diplomacy.pairs`. City-states are never at war with each other and always at war with `faction.barbarian` and `faction.free_city` (UNIT-460).
- **CS-020** **Tech test.** A city-state **knows** tech T when the tech system's `isHalfKnown(state, T)` is true (technology.md TECH-900: with `L` living majors, at least `ceil(L / 2)` of them know T; UNIT-640, ruling B6). Every rule of any document asking whether a city-state knows a tech (unit, building, district and improvement availability; resource visibility; `abl.urban_defenses` in UNIT-650) uses this test, recomputed when read. City-states never research.
- **CS-030** City-states have no civ era (ERA-050); wherever a rule needs their era or `eraIndex` (DIST-020 costs, TILE-330 roads, CS-130 cap) it is the world era.
- **CS-040** The roster is table 3.2's 8 city-states of table 3.1's six types. `city-states.json` holds one `CityStateDef` per table 3.2 row (ARCH 3.7 `Ruleset.cityStates`, keyed by the `cs.*` ID, which ARCH types as `CityStateTypeId`), whose `type` field names one of the six types (`CityStateKind`); one `CityStateKindDef` per table 3.1 row (`Ruleset.cityStateKinds`, keyed by `CityStateKind`, in table 3.1 order); and one `QuestDef` per table 3.4 row (`Ruleset.quests`). Their fields are table 3.7's.
- **CS-050** **Count:** `k = setup.cityStateCount`; default 3, 5, 6 for 2, 3, 4 majors (ruling B7); the setup allows 0 to the size's maximum (MAP-110; Small 5, Medium 7, Large 8).
- **CS-060** **Selection** in `createGame` after map generation, with generator `rngFor(seed, 'setup', 'citystates')` (`rng.int(a, b)` inclusive): (1) `types` = table 3.1's order; for `i` = 5 down to 1, `j = rng.int(0, i)`, swap `types[i]`, `types[j]`; (2) for each type in that order, pick its table 3.2 rows (table order) at index `rng.int(0, count - 1)`, drawing even when count is 1; (3) `rest` = unpicked rows in table order, shuffled the same way (`i` = length - 1 down to 1); (4) the selection is the first `k` entries of the list `picks` followed by `rest`. No type repeats until all six are used. `citystates` exports the selection as `selectCityStates(setup, rules, siteCount): CityStateTypeId[]` (ARCH Table 3.1b), which returns the selection's first `min(k, siteCount)` entries in order (CS-070's drop) and is called by `createGame` in its step 5 (ARCH-490) with `siteCount` = the number of `cityStateSites` entries (MAP-130).
- **CS-070** **Creation.** The `j`-th selected (0-based) gets `CivId` = number of majors + `j` (ARCH-230) and is founded on `cityStateSites[j]` (MAP-130). Selections without a site (map.md fallback) are dropped from the end. Its `Civ` fields: `kind = 'cityState'`; `cityStateType` = its `cs.*` ID; `colour` = its type's `colourIndex` (table 3.1: 8 plus the position of its type in table 3.1, CIV-030); `isHuman` false; `alive` true; `eliminatedTurn` null; `civType` and `leader` null; `difficulty` = `setup.difficulty` (VIC-100); `gold` and `faith` 0; `capital` set by CS-080; `originalCapital` null; `explored` `''` and `seen` empty (ARCH 3.6: memory is kept for majors only); every counter 0.
- **CS-080** **Founding** (`citystates` `init`, ARCH-430, ARCH-490), for each city-state record in ascending `CivId`, in this order. `createGame` runs the reactions and the settle pass of the events emitted in its steps 6 and 7 but delivers none of them (ARCH-490, ruling E15). The exports this founding calls emit no `CityFounded`, `TileClaimed` or `BuildingCompleted`, so no other system's founding or completion reaction runs for a city-state city; each per-city record that other systems give a founded city in their reactions to `CityFounded` or `BuildingCompleted`, and that a city-state city needs, is therefore created here; every record outside the `citystates` slice is created through an exported function of its owning system, each earlier than `citystates` (order 180) in ARCH Table 3.1b (ARCH-100, ARCH-450 (a)):

### 2.2 City-state cities, territory and units

Canonical input: [city-states.md](../design/city-states.md#22-city-state-cities-territory-and-units).

- **CS-100** A city-state's city is a cities.md city except: always Content; no gold, purchase, maintenance or upkeep (CITY-790); no loyalty record or pressure (LOY-010, LOY-100); faith discarded (REL-010); culture used only for border growth (POL-040); citizen manager focus `balanced` (CITY-240); territory grows only by culture and growth claims (CITY-170, CITY-180), never purchase. Its tiles are open to every unit (UNIT-190).
- **CS-110** **Buildable items** (others refused, `ERR_CITY_NOT_BUILDABLE`): (a) military units by CS-130; (b) `bld.ancient_walls`, `bld.medieval_walls`, `bld.renaissance_walls` (units-combat.md); (c) one district of its type's district (table 3.1) and that district's non-unique buildings (DIST rules). The `chooseProduction` blocker applies; choices are ai.md's.
- **CS-120** **Self-improving tiles** (no Builders). In step 15, each territory tile with a resource and no improvement, district or wonder gets the resource's improvement (tiles-improvements.md table 3.4) when the city-state knows its unlock tech and, for a strategic resource, its reveal tech, through tiles' exported `placeImprovement(state, ctx, tile, S, improvement, true)` (TILE-565: a resource improvement keeps the tile's features; `ImprovementBuilt` and `TileChanged` are emitted). In the same step each pillaged improvement in its territory with no unit at war with it within distance 1 is repaired through tiles' exported `repairImprovementAt(state, ctx, tile)` (TILE-945; `ImprovementRepaired`, `TileChanged`). CS-080 applies the improvement part at creation with `emit` false.
- **CS-130** **Units and cap.** A city-state trains only classes melee, anti-cavalry and ranged, each only the latest type of its units-combat.md table 3.4 line whose tech it knows; no resources, no upkeep (UNIT-960). Cap `CS_UNIT_CAP[world eraIndex]` (table 3.3): while it owns at least that many military units, a queued military unit cannot complete (blocked, CITY-670). Units lent by a levy do not count while lent; units above the cap are never removed.
- **CS-140** **Free upgrades.** In step 15 each military unit it owns with a UNIT-880 target under CS-020 (resources ignored) upgrades at no cost through the units system's `applyUpgrade(state, ctx, unit, target, 0)` (UNIT-910, ARCH Table 3.1b).
- **CS-150** **Restrictions** on units a city-state owns: a move may not end farther from its territory (hex distance to the nearest tile the city-state owns) than `max(CS_LEASH, the unit's distance from its territory at the start of the move)` (`ERR_CS_UNIT_LEASH`); they never embark, enter an `imp.barbarian_camp` tile, pillage or capture a city (UNIT-740 does not apply) (`ERR_CS_UNIT_FORBIDDEN`), and gain no XP (UNIT-810 to UNIT-830 skip them).
- **CS-160** A city-state never founds cities, sends traders, missionaries or envoys, proposes, declares war or makes peace on its own; its wars follow CS-800. It issues only unit commands, `SetQueue`, `CityStrike`, `SetAIMemory` and `EndTurn`.

### 2.3 Meeting

Canonical input: [city-states.md](../design/city-states.md#23-meeting).

- **CS-200** A living major **meets** a living city-state the first time a tile of its territory or a tile holding one of its units is in the major's visible set (MAP-940): checked in the reaction to each `TilesRevealed` of a major (several city-states met through one event in ascending city-state `CivId`) and, for unmet pairs, at the start of step 15. `CityStateMet {cityState, civ, first}` is emitted; diplomacy.md sets the pair's `met`; the Writing eureka listens (technology.md table 3.4).
- **CS-210** **First meet.** If `firstMet` is null it becomes the meeting major, `first` is true and that major gets `CS_FIRST_MEET_ENVOYS` envoy placed (CS-330). Within one step-15 scan, lower `CivId` meets first.
- **CS-220** On meeting, the major's quest slot is filled by CS-620 (CS-610).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-104-AC1 — Package outcome.** Generate, initialize and meet neutral cities without mixing in states excluded by the roster constraints; initialize faith state through the WP-115 contract.
2. **WP-104-AC2 — `CS-010`, `CS-020`, `CS-030`, `CS-040`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Restrictions and upgrades (CS-020, CS-140, CS-150). Given a city-state Warrior at distance 3 from its territory, a move one tile farther is refused (`ERR_CS_UNIT_LEASH`); moving onto a camp tile or embarking is refused (`ERR_CS_UNIT_FORBIDDEN`). A Warrior expelled to distance 5 may end a move at distance 4 or 5 but not 6. With 3 living majors of which 2 know Iron Working, step 15 turns each city-state Warrior into a Swordsman (`UnitUpgraded {gold: 0}`); with 1 of 3, nothing changes.
3. **WP-104-AC3 — `CS-050`, `CS-060`, `CS-070`, `CS-080`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Selection (CS-060). Given draws 2, 4, 0, 1, 0 (shuffle), 0, 1, 0, 0, 0, 0 (picks) and 0 (rest), when selecting, then `types` = [industrial, trade, cultural, scientific, militaristic, religious], picks = [`cs.brussels`, `cs.mogadishu`, `cs.antananarivo`, `cs.geneva`, `cs.kabul`, `cs.jerusalem`], `rest` = [`cs.auckland`, `cs.zanzibar`]; `k` = 3 gives the first three picks, `k` = 7 adds `cs.auckland`.
4. **WP-104-AC4 — `CS-100`, `CS-110`, `CS-120`, `CS-130`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-104-AC5 — `CS-140`, `CS-150`, `CS-160`, `CS-200`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-104-AC6 — `CS-210`, `CS-220`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: First meet and quest (CS-210, CS-620). Given A (no techs, no eurekas triggered) reveals a tile of Kabul's territory on turn 16, nobody has met Kabul, and a camp is 6 tiles from Kabul's City Center, then `CityStateMet {first: true}`, A has 1 envoy there, and the eligible kinds are `quest.clear_camp` (weight 2) and `quest.eureka` (weight 1: Sailing, Astrology); with `r` = 1 the quest is `clear_camp` targeting the camp tile, which becomes revealed to A, and no target draw is made; with `r` = 2 and then target draw 1, the quest is `quest.eureka` for `tech.astrology`.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-104` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-104.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
