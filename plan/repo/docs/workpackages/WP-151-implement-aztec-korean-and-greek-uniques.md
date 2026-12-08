# WP-151: Implement Aztec, Korean and Greek uniques

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | C |
| Type / size | rules / M |
| Depends on | [WP-060](WP-060-resolve-walls-bombardment-and-siege.md), [WP-104](WP-104-create-and-meet-neutral-city-states.md), [WP-150](WP-150-ship-the-full-roster-and-victory-data.md) |
| Unblocks | [WP-152](WP-152-implement-english-arabian-and-roman-uniques.md) |
| Human checkpoint | PT-4 |
| Owned rules | `CIV-100..CIV-420` |

## Scope and deliverables

Verify each named unique replaces only its base item and each ability changes its intended selector or state exactly once.

- **Owns in the game repo:** `src/rules/abilities/**/!(slice|commands|events).ts`, `tests/unit/rules/abilities/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-151-implement-aztec-korean-and-greek-uniques.test.ts`, `docs/progress/log/WP-151.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/civilizations.md](../design/civilizations.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.2 Implementation of abilities and uniques

Canonical input: [civilizations.md](../design/civilizations.md#22-implementation-of-abilities-and-uniques).

- **CIV-100** **Static effects.** `CivDef.effects` (table 3.3) other than the dynamic kinds of table 3.12 use kinds owned by other documents. `collectEffects` (ARCH-460) returns them for targets of a living civilization of that type with source `{kind: 'civAbility', id: <civ ID>}`; a civilization with `Civ.alive` false has none. Static collection never returns an entry of a dynamic kind (CIV-110).
- **CIV-110** **Dynamic effects.** The four kinds marked dynamic in table 3.12 appear only in `CivDef.effects`, and no system applies them directly. Each entry's `scope` is the scope of the effect it converts into, and table 3.12 names the target kind it reaches. The `abilities` system (ARCH Table 3.1b, order 210) registers the effect provider `civAbilityDynamics`, which converts each into the base effect table 3.12 names, with the amount computed from the state when the provider is called and the CIV-100 source. City and tile yields therefore use the state at the start of the `yields` step (ARCH-570); combat strength uses the state when the combat is predicted or resolved.
- **CIV-120** **Special handlers.** Non-numeric behaviour is a `special` effect whose `handler` names a reaction in `src/rules/abilities/handlers/` (ARCH-470); the four handlers are table 3.13. A handler acts only for a living civilization whose `CivDef` (for `eagleWarriorCapture`, whose unit's `UnitDef`) carries it.
- **CIV-130** **Uniques** follow REG-110 and count as the replaced item for every rule of every document (upgrade lines and obsolescence, district limits and discounts, building eligibility, projects, TRADE-040, TECH-430, city-state type bonuses, moments). Effects in a unique's own definition use source kind `uniqueUnit` or `uniqueBuilding` with the unique's ID. Unique districts cost DIST-100 to DIST-120 with DIST-120's `UNIQUE_DISTRICT_COST_PCT` (table 3.6); `DistrictDef` has no per-definition cost percentage. Captured unique districts and buildings follow CIV-140 (REG section 5, DIST-710).
- **CIV-140** **Built-as record and transfers.** Each district record (sites included) stores `builtAs`, the type it was placed as (DIST-280; `dist.city_center` for a City Center), and each building entry stores `builtAs`, the building it was added as (completed, bought or granted, DIST-495 included); neither ever changes. On `CityTransferred` to civilization C (any `how`), applied by DIST-710: a district or building whose `builtAs` is a unique of civilization U (its definition's `civ`) takes the type `builtAs` if C is U, else the type `builtAs` replaces; every other district and building keeps its type. So a civilization never converts a generic item it captures: Korea, Greece, England and Arabia keep a captured `dist.campus`, `dist.theater_square`, `dist.harbor` and `bld.university` respectively as they are. Such a civilization may own and use the captured generic item (its buildings, repairs and projects), but cannot add its unique in that city: a Seowon, Acropolis or Dockyard takes the generic type's place (DIST-160, `ERR_DIST_TYPE_LIMIT`), and a Madrasa counts as the University the city already has (DIST-480, `ERR_DIST_ALREADY_BUILT`). Ability clauses read the current type only: Three Kingdoms (CIV-300) counts districts whose type is `dist.seowon`, and CIV-530 to CIV-550 apply only to a `dist.royal_navy_dockyard`.

### 2.3 Aztecs (Montezuma)

Canonical input: [civilizations.md](../design/civilizations.md#23-aztecs-montezuma).

- **CIV-200** **Gifts for the Tlatoani, clause 1:** `luxury.reach` +`AZTEC_LUXURY_REACH`, so each available luxury type reaches `LUXURY_CITIES + 1` cities (CITY-450).
- **CIV-210** **Clause 2:** let `L` be the number of distinct luxury-class types (REG 3.3) lying on a tile owned by an Aztec city under an unpillaged matching improvement, or under an Aztec City Center (CITY-080). Deal and suzerainty luxuries do not count; types whose copies are traded away still count. Every Aztec military unit gets `combat.strength` `+min(AZTEC_LUX_STRENGTH_MAX, AZTEC_LUX_STRENGTH_PER x L)` when attacking (melee, ranged or bombard; against units, cities and Encampments), never when defending.
- **CIV-220** **Eagle Warrior** (table 3.4) replaces `unit.warrior` from turn 1. Starting and difficulty Warriors (victory-flow.md VIC-110, table 3.3) are `unit.warrior` for every civilization, the Aztecs included; the Aztecs cannot train Warriors but may upgrade them. The Eagle Warrior holds the Warrior's place in the melee line (units-combat.md table 3.4), so it is never an upgrade target: an Aztec Warrior upgrades under UNIT-880 to the next unlocked type after it, first `unit.swordsman` (90 gold, UNIT-900).
- **CIV-230** **Captives.** Handler `eagleWarriorCapture` reacts to `CombatResolved`: when one combatant is a surviving Eagle Warrior (`killed` false) and the other is a unit with `killed` true whose owner's `Civ.kind` is `major` or `cityState`, the Eagle Warrior's owner gains one `unit.builder`, whether the Eagle Warrior attacked or defended. Barbarian and Free City victims give nothing.
- **CIV-240** The Builder is created by `createUnit` (cause `ability`) on the first tile where an Aztec civilian may stand (UNIT-120): the killed unit's tile if it is land, else the Eagle Warrior's tile; else none is created and nothing is emitted. It has `EAGLE_BUILDER_CHARGES` plus the owner's `charges.flat` effects for Builders (TILE-610), does not raise `buildersTrained` (TILE-600), and moves per UNIT-090 for spawned units.

### 2.4 Korea (Seondeok)

Canonical input: [civilizations.md](../design/civilizations.md#24-korea-seondeok).

- **CIV-300** **Three Kingdoms:** each Korean-owned tile with an unpillaged `imp.mine` gets +`KOREA_MINE_SCIENCE` science, and each with an unpillaged `imp.farm` +`KOREA_FARM_FOOD` food, per adjacent tile holding an active (DIST-030) district whose current type is `dist.seowon` (CIV-140) of any Korean city. It is a flat part of the tile's yield `Breakdown` (TILE-200).
- **CIV-310** **Seowon** (table 3.5) replaces `dist.campus`: Hills only (DIST-210), otherwise Campus placement. Its adjacency is rows S0 and S1 only: `SEOWON_BASE_ADJ` for its own tile plus `SEOWON_DISTRICT_ADJ` per adjacent Korean district or site (City Center and Aqueduct included), clamped at 0 (DIST-350); Campus `adjacency.flat` effects (Free Thought) apply.

### 2.5 Greece (Pericles)

Canonical input: [civilizations.md](../design/civilizations.md#25-greece-pericles).

- **CIV-400** **Surrounded by Glory, clause 1:** every Greek city gets `yield.pct` culture `+GREECE_CULTURE_PCT_PER_SUZERAIN x n`, `n` = living city-states whose suzerain is Greece (CS-500). It joins the city's one percentage step (ARCH-470) and so also raises border culture (CITY-560).
- **CIV-410** **Clause 2:** handler `freePolicyOnEra` reacts to `CivEraEntered`: when Greece enters the Classical era, whatever caused it, it receives the grant `freePolicy` `GREECE_FREE_POLICIES` (POL-400). It happens once per game.
- **CIV-420** **Acropolis** (table 3.5) replaces `dist.theater_square`: Hills only, otherwise Theater Square placement, Utopia eligibility (`proj.utopia`) and buildings; adjacency rows A1 to A5.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-151-AC1 — Package outcome.** Verify each named unique replaces only its base item and each ability changes its intended selector or state exactly once.
2. **WP-151-AC2 — `CIV-100`, `CIV-110`, `CIV-120`, `CIV-130`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-151-AC3 — `CIV-140`, `CIV-200`, `CIV-210`, `CIV-220`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-151-AC4 — `CIV-230`, `CIV-240`, `CIV-300`, `CIV-310`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-151-AC5 — `CIV-400`, `CIV-410`, `CIV-420`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
6. **WP-151-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-151` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-151.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
