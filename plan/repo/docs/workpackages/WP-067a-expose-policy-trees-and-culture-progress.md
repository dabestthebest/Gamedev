# WP-067a: Expose policy trees and culture progress

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-067](WP-067-expose-the-technology-tree.md), [WP-063](WP-063-apply-policy-effects-and-great-work-slots.md) |
| Unblocks | [WP-068](WP-068-expose-map-lenses-and-numeric-explanations.md) |
| Human checkpoint | PT-2 |
| Owned rules | `UI-520` |

## Scope and deliverables

Inspect policy branches and adoption states, follow culture and victory progress, and confirm adoption of eligible policies.

- **Owns in the game repo:** `src/client/ui/policyTrees.tsx`, `src/client/ui/policyTrees.css`, `src/client/main.tsx`, `src/client/boot/slice.css`, `src/rules/culture/selectors.ts`, `src/rules/api.ts`, `tests/e2e/smoke.spec.ts`, `tests/unit/client/ui/policyTrees.tsx`, `tests/unit/client/ui/policyTrees.css`, `tests/unit/client/main.tsx`, `tests/unit/client/boot/slice.css`, `tests/unit/rules/culture/selectors.test.ts`, `tests/unit/rules/api.test.ts`, `tests/acceptance/wp-067a-expose-policy-trees-and-culture-progress.test.ts`, `docs/progress/log/WP-067a.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 Empire screens

Canonical input: [ui-ux.md](../design/ui-ux.md#29-empire-screens).

- **UI-520** **Policies** (`policies`, full): culture-policies.md section 7's header; six tree cards in a 3 x 2 grid (Tradition, Liberty, Honor; Piety, Commerce, Rationalism), each with the opener on top, branch A above C on the left, B above D on the right, the finisher below, in the states of table 3.4; clicking an adoptable policy opens "Adopt Republic? Policies are permanent." (skippable, `confirmPolicy`) and sends `AdoptPolicy`; a bottom strip shows `cultureVictoryProgress`.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-067a-AC1 — Package outcome.** Inspect policy branches and adoption states, follow culture and victory progress, and confirm adoption of eligible policies.
2. **WP-067a-AC2 — `UI-520`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-067a-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-067a-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-067a-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-067a-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-067a` and, when its browser fixture is available, `npm run e2e -- --grep WP-067a`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-067a.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
