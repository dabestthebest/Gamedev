# WP-006: Build the ruleset schema and loader

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | H |
| Type / size | contract / M |
| Depends on | [WP-005](WP-005-implement-command-dispatch-and-settle-composition.md) |
| Unblocks | [WP-043](WP-043-compose-effects-and-enforce-content-integrity.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-730..ARCH-740`, `ARCH-750`, `ARCH-770`, `REG-010..REG-300` |

## Scope and deliverables

Reject malformed records and convert approved values exactly to tenths or quarter moves while preserving order.

- **Owns in the game repo:** `src/data/**`, `data/schema/**`, `data/rules/manifest.json`, `tools/validate-data.ts`, `tools/check-imports.ts`, `package.json`, `docs/architecture.md`, `tests/unit/data/**`, `tests/acceptance/wp-006-build-the-ruleset-schema-and-loader.test.ts`, `docs/progress/log/WP-006.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/content-registry.md](../design/content-registry.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.12 Ruleset loading and validation

Canonical input: [architecture.md](../architecture.md#212-ruleset-loading-and-validation).

- **ARCH-730** Game content and numbers live only in `data/rules/**/*.json` (ruling D4, ADR-0005), listed in `data/rules/manifest.json` (`{ "version": "0.1.0", "files": [...] }`). Code contains no game numbers except structural ones (array indices, the 6 hex directions, percent = 100, tenths = 10). Values in JSON are written in the same units as the design documents (whole units, at most one decimal place), and IDs follow REG.
- **ARCH-740** Each rules file has a JSON Schema (draft 2020-12) in `data/schema/<file>.schema.json`; shared definitions are in `data/schema/common.schema.json`. Numeric fields reference one of these definitions, which also tell the loader how to convert: `amount` (number, `multipleOf: 0.1`, converted to `T10` by x10), `moves` (number, `multipleOf: 0.25`, converted to `Q4` by x4), `int`, `pct` (integer percent), `id` (pattern `^[a-z]+\.[a-z0-9_]+$`), `idOf:<category>`. A number nested in an array or object (effect and condition parameters, `EffectParam`, Table 3.8) is converted wherever its kind schema marks it `amount` or `moves`, exactly like a top-level field. `npm run data:check` validates every file with ajv in strict mode (`additionalProperties: false` everywhere) and then runs `buildRuleset` on the result; it prints one line per problem: `ERROR data/rules/units.json /unit.warrior/cost: must be multiple of 0.1`.
- **ARCH-750** `buildRuleset(raw: Record<string, unknown>): Ruleset` (in `src/data`) is environment-agnostic and is the only way to obtain a `Ruleset`: it converts schema-marked numbers to tenths and quarters (driven by the schema definitions, not by hand-written per-file code, at any nesting depth inside arrays and objects, ARCH-740), freezes the result, checks that every referenced ID exists and has the right category, that every ID is unique, that every unlocking tech exists, that every effect matches its kind's schema, that every derived i18n key exists, and computes `hash = cyrb128(canonicalJson(raw))`. It also resolves the constant-name strings that design documents allow in place of numbers (for example `"CS.<NAME>"` effect parameters in `city-states.json`, city-states.md table 3.7) to the converted constant values, and sets the fields a design document says `buildRuleset` derives (for example the space components' `baseCost` from `SPACE_COMPONENT_COST`, victory-flow.md table 3.7, and the difficulty effects of victory-flow.md table 3.5). It throws `RulesetError` with the full list of problems. The browser obtains `raw` in `src/client/boot/ruleset.ts` with `import.meta.glob('/data/rules/**/*.json', { eager: true, import: 'default' })` and sends the same `raw` object to the worker at start-up; Node tools read the files with `fs` (`tools/lib/nodeRuleset.ts`). Tests use `testRuleset()` (ARCH-940).
- **ARCH-770** The converted `Ruleset` (outline in Table 3.7) includes `order` arrays (ruleset file order) for every content category; rules iterate content in `order`, and the UI lists content in `order` unless a screen specifies another sort.

### 2.1 IDs

Canonical input: [content-registry.md](../design/content-registry.md#21-ids).

- **REG-010** Every content item has exactly one ID of the form `category.name`. `category` is one of the prefixes in REG-040. `name` is lower snake case ASCII. Every ID matches the regular expression `^[a-z]+\.[a-z0-9_]+$`.
- **REG-020** An ID never changes meaning. Changing a display name does not change the ID. A removed item stays in its table marked `(withdrawn)` and its ID is never reused.
- **REG-030** This file is the only place where an ID is created, except for the REG-070 kinds, which their owning documents create in their own data tables. A document or work package that needs a new item adds a row here (or, for a REG-070 kind, in the owning document) in the same change, with every column filled.
- **REG-040** Categories, prefixes and data files:
- **REG-050** Player-facing text is keyed by ID: the name key is `UPPER(category)_UPPER(name)_NAME` and the description key `..._DESC` (for example `unit.warrior` gives `UNIT_WARRIOR_NAME`). The display names in this file are the English values of the name keys.
- **REG-060** The art and audio mapping (art-audio.md) is keyed by ID. An ID without an art entry falls back to the category's default badge.
- **REG-070** These kinds are created by their owning documents (REG-040 Owner column) and listed in those documents' data tables, not here: individual policies other than the openers (`pol.<tree>_<policy>`, for example `pol.tradition_legalism`), individual great people (`person.<name>`, for example `person.euclid`), promotions (`promo.<name>`), religions (`religion.<name>`), historic moments (`moment.<name>`), village rewards (`reward.<name>`), city-state quest kinds (`quest.<name>`), attitude modifiers (`attitude.<name>`), promise kinds (`promise.<name>`) and casus belli (`casus.<name>`). This file lists their categories and the trees, openers and classes they build on. Great Works are runtime entities (`GreatWorkId`, architecture.md 3.5), not content IDs: a Great Work takes its name from the great person who creates it (great-people.md).

### 2.2 Unlock column grammar

Canonical input: [content-registry.md](../design/content-registry.md#22-unlock-column-grammar).

- **REG-100** The "Unlocked by" column uses exactly these forms:
- **REG-110** A unique item replaces the item in its "Replaces" column for its civilization only. That civilization can never build or train the replaced item; every other civilization can never build or train the unique. The unique is unlocked by the same tech as the item it replaces. Upgrade lines treat the unique as the replaced unit (units-combat.md).
- **REG-120** Every row whose "Unlocked by" names a tech appears in exactly one technology's unlock list in technology.md (TECH data table), and its Era column equals that technology's era. Every item a technology lists has a row here.
- **REG-130** The Era column of an item is the era of its unlocking technology; items available at `start` or created by map generation are Ancient. An item unlocked by a belief or a faith purchase takes the era of the tech that unlocks the building it requires (worship buildings: `bld.temple`, `tech.drama_poetry`, Classical; `unit.missionary`: `bld.shrine`, `tech.astrology`, Ancient). The other unlock forms of REG-100 take: a map object, Ancient; `civ era reaches era.X`, era X; a `dist.X` project, the era of the tech that unlocks `dist.X`; great-person points, Classical (the first era of the great-person roster, great-people.md GP-020); `proj.utopia`, Industrial; a `tech.*` row, the era technology.md gives that tech (`tech.future_tech`: Modern). Tables 3.6, 3.15 and 3.19 to 3.23 have no Era column and their items have no era; an `era.*` row is an era itself (its eraIndex). Rules that refer to "the era of an item" (for example wonder era score in eras-ages.md, unit era for the Great General aura, great-people.md GP-850 via units-combat.md UNIT-020) read this column.

### 2.3 Costs and numbers

Canonical input: [content-registry.md](../design/content-registry.md#23-costs-and-numbers).

- **REG-200** The Cost column holds the initial production cost on the canonical scale (canonical rulings A1 to A4): `round5(0.8 x Civ VI standard cost)` for units, buildings and civilians; `round5(0.5 x Civ VI cost + 60)` for wonders; the district formulas of A2; unique units at Civ VI cost x 0.8 rounded to 5. The owning document is authoritative for every number in a row; this file copies them so that each document starts from the same values. After the content work package lands, `data/rules/*.json` is authoritative (canonical ruling D4).
- **REG-210** Descriptions in this file are summaries. The full effect of an item is specified only in its owning document.

### 2.4 Scope

Canonical input: [content-registry.md](../design/content-registry.md#24-scope).

- **REG-300** Version 1 contains exactly the rows of section 3. Adding a row in a category whose count is fixed in the table below needs a planner decision, because the counts implement the user's compact scope.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-006-AC1 — Package outcome.** Reject malformed records and convert approved values exactly to tenths or quarter moves while preserving order.
2. **WP-006-AC2 — `ARCH-730`, `ARCH-740`, `ARCH-750`, `ARCH-770`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T14 (ARCH-740, ARCH-750) Ruleset conversion. Given `units.json` with `unit.warrior` cost 30 and movement 2, `buildRuleset` yields `cost: 300` and `moves: 8`. A cost of 30.05 makes `data:check` print `ERROR data/rules/units.json /unit.warrior/cost: must be multiple of 0.1`. A unit whose `tech` names a missing tech makes `buildRuleset` throw `RulesetError` naming both IDs.
3. **WP-006-AC3 — `REG-010`, `REG-020`, `REG-030`, `REG-040`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-006-AC4 — `REG-050`, `REG-060`, `REG-070`, `REG-100`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-006-AC5 — `REG-110`, `REG-120`, `REG-130`, `REG-200`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Era of a belief-unlocked item (REG-130). Given `bld.wat` (needs `bld.temple`, which `tech.drama_poetry` unlocks) and `unit.missionary` (needs `bld.shrine`, which `tech.astrology` unlocks), when their eras are read, then `bld.wat` is Classical and `unit.missionary` is Ancient.
6. **WP-006-AC6 — `REG-210`, `REG-300`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-006` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-006.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
