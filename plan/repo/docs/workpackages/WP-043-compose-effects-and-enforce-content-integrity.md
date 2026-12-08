# WP-043: Compose effects and enforce content integrity

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-006](WP-006-build-the-ruleset-schema-and-loader.md) |
| Unblocks | [WP-007](WP-007-transcribe-the-vertical-slice-ruleset-and-strings.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-460..ARCH-470`, `ARCH-745`, `REG-400..REG-420` |

## Scope and deliverables

Reduce ordered effects and item gates, and show missing data, references or documentation IDs fail the appropriate validation.

- **Owns in the game repo:** `src/rules/effects/types.ts`, `src/rules/effects/collect.ts`, `src/rules/effects/apply.ts`, `tools/check-content.ts`, `tools/validate-data.ts`, `package.json`, `docs/architecture.md`, `tests/unit/rules/effects/types.test.ts`, `tests/unit/rules/effects/collect.test.ts`, `tests/unit/rules/effects/apply.test.ts`, `tests/acceptance/wp-043-compose-effects-and-enforce-content-integrity.test.ts`, `docs/progress/log/WP-043.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/content-registry.md](../design/content-registry.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 Rules-engine composition: systems, reactions, effects

Canonical input: [architecture.md](../architecture.md#28-rules-engine-composition-systems-reactions-effects).

- **ARCH-460** Bonuses that come from content (policies, pantheons and beliefs, wonders, buildings, districts, civilisation and leader abilities, unique units and buildings, techs, dedications and ages, city-state suzerainty and envoy bonuses, great people, great works, natural wonders, difficulty, promotions) are data: each ruleset entry carries `effects: Effect[]` (Table 3.8). `src/rules/effects` collects the active effects for a target (civilisation, city, unit or tile) with `collectEffects(state, ctx, target)`: static effects from the content the state says is active, plus dynamic effects from every system's `effectProviders` (for example loyalty's yield penalty, a golden age, trade-route yields into the origin city, alliance combat bonuses), called in system order. A system computing a modifiable number asks for the effect kinds that apply to it and adds them to its `Breakdown` with the effect's source as the part label; it never checks for a specific policy, wonder or civilisation by ID. Effect providers let a later system modify an earlier system's numbers without an import (ARCH-100).
- **ARCH-465** **Item gates.** Conditions on a production or purchase item that a later system owns are its `itemGates` (type in ARCH-430), which the registry collects in system order, as it collects effect providers. The cities system calls every gate, in that order, for an item in city `c`: with mode `'queue'` in CITY-590 (buildable, `SetQueue` validation and `legalCommands`), with mode `'purchase'` in CITY-690 (`PurchaseItem` validation), and with mode `'complete'` at the start of the production step in CITY-670. A gate returns `null` (no objection), `{ ok: false, reason, params }` (modes `'queue'` and `'purchase'`: the command is refused with that reason; mode `'complete'`: the item is removed as CITY-670's "can never complete here") or `'blocked'` (mode `'complete'` only: the item stays queued and does not complete, CITY-670's blocked state). The first non-null answer in system order decides. The initial gates: trade (Trader capacity, TRADE-110 and TRADE-200: refusal `ERR_TRADE_TRADER_LIMIT`, blocked while `n >= capacity`); citystates (a city-state's build list and unit cap, CS-110 and CS-130: refusal `ERR_CITY_NOT_BUILDABLE`, blocked at the cap); religion (Missionary purchase, REL-600: `ERR_REL_NO_SHRINE`, `ERR_REL_NO_MAJORITY`, `ERR_REL_MISSIONARY_CAP`; worship buildings, REL-450). A gate never changes state.
- **ARCH-470** Effect kinds and condition kinds are a closed, generated set: each kind is one file `src/rules/effects/kinds/<kind>.ts` (parameter type and application function; conditions in `conditions/<kind>.ts`) plus one schema file `data/schema/effects/<kind>.schema.json`; `gen` composes them (Table 3.4). A rules work package adds the kind its design document needs (add-only, ARCH-170). Behaviour that is not a number or a flag (for example "killing a unit spawns a Builder") is the kind `special` with a `handler` name, implemented as a reaction in the `abilities` system (`src/rules/abilities/handlers/<handler>.ts`). The `abilities` system of order 210 (civilisation special handlers) is unrelated to `Ruleset.abilities`, the tech-unlocked `abl.*` permissions (Table 3.7). Application order inside one `Breakdown` is fixed: (1) base values in the order the owning design document lists them; (2) flat additions in source order (Table 3.8 source kinds in table order, then content ID); (3) one percentage step: all applicable percentages are summed and applied once with `pctOf` to the running total; (4) caps and minimums as `clamp` parts. A design document that needs another order for one number states it in its rule, and the system builds that number with explicit parts.

### 2.12 Ruleset loading and validation

Canonical input: [architecture.md](../architecture.md#212-ruleset-loading-and-validation).

- **ARCH-745** `npm run content:check` (`tools/check-content.ts`) runs the content-registry checks that `data:check` does not, in CI (`static` job, Table 3.17) and in `check:fast`: (1) **REG-400** over the records of `data/rules/*.json`: a record without `id`, an `id` that breaks REG-010, two records with one `id`, an `id` whose prefix is not in REG-040, and an `id` with no row in an ID column of content-registry.md section 3 or, for a REG-070 kind, of its owning document's section 3 data tables (ID columns as REG-420 (a) defines them) each fail; and in the other direction every ID in an ID column of content-registry.md section 3 must have a record; (2) **REG-420**, the documentation lint over every `docs/design/*.md`. The tool parses the Markdown tables itself (no new dependency, ARCH-020) and prints one line per problem: `ERROR content <file>[:<line>]: <id or token>: <reason>` (for example `ERROR content data/rules/units.json: unit.Warrior: invalid id`). REG-410 (reference fields resolve) is `buildRuleset`'s reference check, which `data:check` runs (ARCH-750).

### 2.5 Validation

Canonical input: [content-registry.md](../design/content-registry.md#25-validation).

- **REG-400** A CI test parses `data/rules/*.json` and fails if any record lacks an `id`, if an `id` breaks REG-010, if two records share an `id`, if a record's `id` has no row in this file (for a REG-070 kind: no row in its owning document's data table), if an `id`'s prefix is not in REG-040, or if a row of this file has no record. It is run by `npm run content:check` (architecture.md ARCH-745).
- **REG-410** A CI test fails if any reference field in `data/rules/*.json` (prerequisites, unlocks, replaces, required district, improvement, resource) names an ID that does not exist. It is run by `npm run data:check` as `buildRuleset`'s reference check (architecture.md ARCH-750).
- **REG-420** A documentation lint checks every file in `docs/design/`; it is run by `npm run content:check` (architecture.md ARCH-745). A content-ID token is a backticked span that matches the REG-010 expression in full and whose prefix is in REG-040. A span that does not match is not a token, so wildcards and placeholders (`moment.*`, `pol.<tree>_opener`, `abl.embark_*`, `proj.launch_*`, `unit.great_*`, `tech.X`) are never checked; nor is a file name, that is a span whose name part is `md` or `json` (for example the research report `religion.md`). The lint fails, naming the file, the line and the token, if:

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-043-AC1 — Package outcome.** Reduce ordered effects and item gates, and show missing data, references or documentation IDs fail the appropriate validation.
2. **WP-043-AC2 — `ARCH-460`, `ARCH-465`, `ARCH-470`, `ARCH-745`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T19 (ARCH-465, TRADE-110, CITY-620, CITY-670) Item gates refuse and block. Given a civilisation that knows `tech.the_wheel`, has no Commercial Hub or Harbor and no `tradeRoute.capacity` effect (capacity 1, TRADE-200) and owns 1 Trader, when it applies `SetQueue` for city c with `[{ kind: 'unit', id: 'unit.trader' }]`, then the result is `{ ok: false, reason: 'ERR_TRADE_TRADER_LIMIT', params: { owned: 1, max: 1 } }` and the state is unchanged. Given instead that it owns no Trader, and cities b and c (b's ID lower) each have a Trader in `queue[0]`, b with enough progress to complete this round and c with 400 progress (the cost once one Trader is owned: 30 + 10 x 1 production, no cost modifier applying), when `processRound` runs, then b's Trader completes (`ItemProduced`, `UnitCreated { cause: 'trained' }`), and at the start of c's production step the trade gate answers `'blocked'` for mode `'complete'`: c's Trader stays in `queue[0]` with progress 400, c's production goes to `overflow` (CITY-620 step 3), and no `ItemProduced` is emitted for c.
3. **WP-043-AC3 — `REG-400`, `REG-410`, `REG-420`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: ID format. Given the record `{"id": "unit.Warrior"}`, when the REG-400 test runs, then it fails with "unit.Warrior: invalid id".
4. **WP-043-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-043-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-043-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-043` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-043.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
