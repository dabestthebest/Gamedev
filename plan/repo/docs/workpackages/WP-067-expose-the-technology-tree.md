# WP-067: Expose the technology tree

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-028](WP-028-expose-cities-production-and-basic-research.md), [WP-061](WP-061-award-eurekas-and-complete-the-tech-tree.md) |
| Unblocks | [WP-067a](WP-067a-expose-policy-trees-and-culture-progress.md) |
| Human checkpoint | PT-2 |
| Owned rules | `UI-500..UI-510` |

## Scope and deliverables

Navigate technology prerequisites, search by tech or unlock, and open unlock entries without changing the queue.

- **Owns in the game repo:** `src/client/ui/researchTree.tsx`, `src/client/ui/empireContent.ts`, `src/client/ui/empire.css`, `src/client/main.tsx`, `src/client/boot/slice.css`, `tests/e2e/smoke.spec.ts`, `tests/unit/client/ui/researchTree.tsx`, `tests/unit/client/ui/empireContent.test.ts`, `tests/unit/client/ui/empire.css`, `tests/unit/client/main.tsx`, `tests/unit/client/boot/slice.css`, `tests/acceptance/wp-067-expose-the-technology-tree.test.ts`, `docs/progress/log/WP-067.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.9 Empire screens

Canonical input: [ui-ux.md](../design/ui-ux.md#29-empire-screens).

- **UI-500** **Tech tree** (`techTree`, full): technology.md table 3.3's 13 columns and 7 rows in six labelled era bands; cards 180 x 72 at pitches 220 and 96; straight prerequisite lines; Future Tech in a fourteenth column. Cards show TECH section 7's contents in table 3.4's states. Header: current research, turns, eureka text, the queue and "Clear queue". It opens centred on the current research, else the leftmost available tech. Search highlights techs whose name or an unlock's name contains the text (case-insensitive) and dims the rest.
- **UI-510** Tech tree input: click on an unknown tech sends `SetResearch {queue: researchPath(civ, target)}`; Shift+click on a card outside its unlock icons appends the path (TECH-120); right click on a queued tech sends the queue without it and without every later queued tech that has it as an ancestor; "Clear queue" sends `[queue[0]]`. With the tree complete the controls are disabled with TECH-720's reason. Shift+click on an unlock icon opens its Civilopedia entry.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-067-AC1 — Package outcome.** Navigate technology prerequisites, search by tech or unlock, and open unlock entries without changing the queue.
2. **WP-067-AC2 — `UI-500`, `UI-510`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Tech path (UI-510). Given the human knows only Pottery, clicking Currency sends `SetResearch {queue: [tech.sailing, tech.astrology, tech.writing, tech.currency]}`; right-clicking Writing then sends `SetResearch {queue: [tech.sailing, tech.astrology]}`.
3. **WP-067-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-067-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-067-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-067-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-067` and, when its browser fixture is available, `npm run e2e -- --grep WP-067`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-067.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
