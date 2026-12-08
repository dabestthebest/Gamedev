# WP-191: Qualify the final palette and emblem rendering

| Field | Value |
|---|---|
| Milestone | M5 |
| Lane | E |
| Type / size | art / M |
| Depends on | [WP-038](WP-038-calibrate-the-board-and-sprite-geometry.md), [WP-190](WP-190-produce-final-palettes-and-emblem-assets.md) |
| Unblocks | [WP-192](WP-192-play-deterministic-map-animations.md) |
| Human checkpoint | RC |
| Owned rules | — |

## Scope and deliverables

Run the existing ART-700 and ART-710 calibration gates with the final asset set and inspect badge, palette and emblem legibility at the documented zooms.

- **Owns in the game repo:** `src/client/render/**`, `tests/unit/client/render/**`, `tests/acceptance/wp-191-qualify-the-final-palette-and-emblem-rendering.test.ts`, `docs/progress/log/WP-191.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/art-audio.md](../design/art-audio.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

This package owns an implementation deliverable rather than a new rule. The linked system tables are inputs, not new rule ownership.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-191-AC1 — Package outcome.** Run the existing ART-700 and ART-710 calibration gates with the final asset set and inspect badge, palette and emblem legibility at the documented zooms.
2. **WP-191-AC2.** Inspect the existing camera calibration anchors at minimum and maximum zoom with the final atlas.
3. **WP-191-AC3.** Switch the accessibility palettes and verify names, badges and emblems remain distinguishable, without changing rules state.
4. **WP-191-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-191-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-191-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-191` and, when its browser fixture is available, `npm run e2e -- --grep WP-191`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-191.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
