# WP-007: Transcribe the vertical-slice ruleset and strings

| Field | Value |
|---|---|
| Milestone | M0 |
| Lane | G |
| Type / size | content / M |
| Depends on | [WP-043](WP-043-compose-effects-and-enforce-content-integrity.md) |
| Unblocks | [WP-008](WP-008-build-deterministic-test-fixtures-and-helpers.md), [WP-024](WP-024-vendor-the-base-tileset-and-attribution.md), [WP-053](WP-053-transcribe-empire-ruleset-data.md), [WP-053a](WP-053a-ruleset-manifest-categories.md) |
| Human checkpoint | HC-1 |
| Owned rules | `ARCH-780` |

## Scope and deliverables

Transcribe the specified terrain, initial units, city entries and ancient unlocks plus their keys; favor constrained fixtures over inventing replacement data.

- **Owns in the game repo:** `data/rules/**/!(manifest).json`, `data/i18n/en/**`, `tests/fixtures/ruleset/**`, `tests/acceptance/wp-007-transcribe-the-vertical-slice-ruleset-and-strings.test.ts`, `docs/progress/log/WP-007.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/content-registry.md](../design/content-registry.md), [docs/design/map.md](../design/map.md), [docs/design/tiles-improvements.md](../design/tiles-improvements.md), [docs/design/units-combat.md](../design/units-combat.md), [docs/design/cities.md](../design/cities.md), [docs/design/technology.md](../design/technology.md), [docs/design/victory-flow.md](../design/victory-flow.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.12 Ruleset loading and validation

Canonical input: [architecture.md](../architecture.md#212-ruleset-loading-and-validation).

- **ARCH-780** All player-facing text lives in `data/i18n/en/<area>.json` (keys `UPPER_SNAKE`); content names and descriptions use keys derived from content IDs (`unit.warrior` gives `UNIT_WARRIOR_NAME` and `UNIT_WARRIOR_DESC`). Messages use `{name}` placeholders and the ICU plural subset `{n, plural, one {# turn} other {# turns}}` resolved with `Intl.PluralRules` in `client/ui/i18n`. `gen` emits the key union `I18nKey` from all string files; `data:check` fails on a missing or unused key. Rules emit keys and parameters only (G10).

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-007-AC1 — Package outcome.** Transcribe the specified terrain, initial units, city entries and ancient unlocks plus their keys; favor constrained fixtures over inventing replacement data.
2. **WP-007-AC2 — `ARCH-780`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-007-AC3.** Compare shipped IDs, record order and values with the package’s linked data tables.
4. **WP-007-AC4.** Verify each new or changed reference resolves with its schema category; a mistyped ID fails validation.
5. **WP-007-AC5.** Verify the relevant English keys resolve without missing placeholders.
6. **WP-007-AC6.** Refresh the approved frozen ruleset fixture; compare it byte-for-byte with the shipped ruleset.

## Verification and handoff

- Run `npm run data:check` and `npm run content:check`; use `npm run fixtures:ruleset` only for the approved fixture refresh.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-007.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
