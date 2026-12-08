# WP-037: Produce the first atlas for the renderer

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | G |
| Type / size | art / M |
| Depends on | [WP-036](WP-036-build-and-validate-the-asset-pipeline.md) |
| Unblocks | [WP-025](WP-025-render-the-board-units-and-camera.md) |
| Human checkpoint | PT-1 |
| Owned rules | — |

## Scope and deliverables

Generate the initial atlas, verify source hashes and credits, and check the output can be loaded by the vertical-slice renderer.

- **Owns in the game repo:** `public/assets/**`, `src/generated/credits.json`, `tests/unit/generated/credits.json`, `tests/acceptance/wp-037-produce-the-first-atlas-for-the-renderer.test.ts`, `docs/progress/log/WP-037.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/art-audio.md](../design/art-audio.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

This package owns an implementation deliverable rather than a new rule. The linked system tables are inputs, not new rule ownership.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-037-AC1 — Package outcome.** Generate the initial atlas, verify source hashes and credits, and check the output can be loaded by the vertical-slice renderer.
2. **WP-037-AC2.** For every renderer input, check the manifest asset ID resolves to a packed atlas frame.
3. **WP-037-AC3.** Regenerate from pinned source twice; file hashes and displayed credit entries must match.
4. **WP-037-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-037-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-037-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run licence:check` and `npm run art:check` once their owning pipeline is present.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-037.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
