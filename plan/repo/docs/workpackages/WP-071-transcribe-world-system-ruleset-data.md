# WP-071: Transcribe world-system ruleset data

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | G |
| Type / size | content / M |
| Depends on | [WP-053](WP-053-transcribe-empire-ruleset-data.md), [WP-071a](WP-071a-register-world-system-data-contract.md) |
| Unblocks | [WP-101](WP-101-place-city-states-and-natural-wonders.md), [WP-102](WP-102-track-civilizations-world-eras-and-moments.md), [WP-102b](WP-102b-resolve-world-era-transitions.md), [WP-114](WP-114-accumulate-faith-and-found-pantheons.md), [WP-114a](WP-114a-register-great-prophet-constants.md), [WP-118](WP-118-race-for-world-wonders.md), [WP-118a](WP-118a-register-world-wonder-effect-kinds.md), [WP-150](WP-150-ship-the-full-roster-and-victory-data.md), [WP-171](WP-171-content-authoring-check.md) |
| Human checkpoint | PT-2 |
| Owned rules | — |

## Scope and deliverables

Populate eras, beliefs, religion labels, city-states, great people, trade, diplomacy, natural and world wonders using their canonical tables.

- **Owns in the game repo:** `data/rules/**/!(manifest).json`, `data/i18n/en/**`, `tests/fixtures/ruleset/**`, `tests/fixtures/states/art-calibration.json`, `tests/acceptance/wp-071-transcribe-world-system-ruleset-data.test.ts`, `docs/progress/log/WP-071.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/content-registry.md](../design/content-registry.md), [docs/design/eras-ages.md](../design/eras-ages.md), [docs/design/religion.md](../design/religion.md), [docs/design/city-states.md](../design/city-states.md), [docs/design/great-people.md](../design/great-people.md), [docs/design/trade.md](../design/trade.md), [docs/design/diplomacy.md](../design/diplomacy.md), [docs/design/world.md](../design/world.md), [docs/design/districts-buildings-wonders.md](../design/districts-buildings-wonders.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

This package owns an implementation deliverable rather than a new rule. The linked system tables are inputs, not new rule ownership.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

The user delegated the choice of belief `aiTags`. Tag each belief by its declared effect kinds, using the schema vocabulary: yield effects → `yields`; growth → `growth`; grant → `unitGrant`; amenities → `amenities`; housing → `housing`; production bonuses → `production`; Great Person points → `greatPeople`; Faith purchases and discounts → `faithPurchase`; pressure and Missionary cap → `religionSpread`; combat strength → `combat`. Use the sorted, deduplicated union. The tag for a given kind does not vary by belief or effect parameters. Tags do not change effects or AI scoring.

## Acceptance checks

1. **WP-071-AC1 — Package outcome.** Populate eras, beliefs, religion labels, city-states, great people, trade, diplomacy, natural and world wonders using their canonical tables.
2. **WP-071-AC2.** Compare shipped IDs, record order and values with the package’s linked data tables.
3. **WP-071-AC3.** Verify each new or changed reference resolves with its schema category; a mistyped ID fails validation.
4. **WP-071-AC4.** Verify the relevant English keys resolve without missing placeholders.
5. **WP-071-AC5.** Refresh the approved frozen ruleset fixture; compare it byte-for-byte with the shipped ruleset.
6. **WP-071-AC6.** Run the package checks twice on the same fixture or input; outputs must agree.

## Verification and handoff

- Run `npm run data:check` and `npm run content:check`; use `npm run fixtures:ruleset` only for the approved fixture refresh.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-071.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
