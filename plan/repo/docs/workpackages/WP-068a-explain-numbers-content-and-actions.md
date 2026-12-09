# WP-068a: Explain numbers content and actions

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-068](WP-068-expose-map-lenses.md) |
| Unblocks | [WP-077](WP-077-expose-district-management-and-map-placement.md), [WP-120](WP-120-expose-relations-deals-and-diplomatic-prompts.md) |
| Human checkpoint | PT-2 |
| Owned rules | `ARCH-860`, `UI-830..UI-850` |

## Scope and deliverables

Show ordered Breakdowns, content tooltips and command-derived action reasons throughout the UI.

- **Owns in the game repo:** `src/client/ui/**`, `src/client/main.tsx`, `src/client/boot/slice.css`, `tests/e2e/smoke.spec.ts`, `tests/unit/client/ui/**`, `tests/unit/client/main.tsx`, `tests/unit/client/boot/slice.css`, `tests/acceptance/wp-068a-explain-numbers-content-and-actions.test.ts`, `docs/progress/log/WP-068a.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.13 Client architecture

Canonical input: [architecture.md](../architecture.md#213-client-architecture).

- **ARCH-860** Tooltips and numbers: every number on screen is rendered by the `<Num>` component from a `Breakdown` (or from a plain integer for counts), which formats it (whole numbers; one decimal for yields and adjacency when fractional, D3) and attaches a tooltip listing the parts with their labels, after `TOOLTIP_DELAY_MS`. Shift+click or the tooltip's "?" opens the source's Civilopedia entry. Every action button is an `<ActionButton action=…>` whose disabled state and tooltip reason come from `validateCommand` on the command the action would dispatch, and whose label shows the hotkey.

### 2.14 Tooltips and the Breakdown display

Canonical input: [ui-ux.md](../design/ui-ux.md#214-tooltips-and-the-breakdown-display).

- **UI-830** A `Breakdown` tooltip shows: a header (label and total in its kind's format); one line per part, label and signed value with one decimal where fractional; a `pct` part as "{label} +10% (+1.2)"; a `clamp` part as "{label} (minimum 0)" with its value; a rule and "Total" with one decimal where fractional; then the owning document's hint lines (for example loyalty hints). Parts with value 0 are hidden unless they are `pct` parts with a non-zero percentage. A part whose params name a city shows a disclosure arrow and expands, one level only, into that city's `Breakdown` of the same quantity. A part with a `source` shows "?" opening its Civilopedia entry (ARCH-860).
- **UI-840** Tooltips appear after `tooltipDelayMs` (default `TOOLTIP_DELAY_MS`, 300), stay open while the pointer is on the anchor or reaches the tooltip within `TOOLTIP_BRIDGE_MS`, are at most `TOOLTIP_MAX_WIDTH_PX` wide, sit below-right of the pointer, flip and then clamp to stay in the viewport, and close on leave, Esc or scroll. Keyboard focus shows the focused element's tooltip at once.
- **UI-850** Every content name shown (unit, building, district, wonder, tech, policy, belief, resource, great person) carries its tooltip (icon, era, short description, "Unlocked by"); Shift+click on it or on any `<Num>` opens its Civilopedia entry, except on chooser rows and tech cards, where Shift+click queues (UI-470, UI-510) and only their unlock icons open the Civilopedia.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-068a-AC1 — Package outcome.** Show ordered Breakdowns, content tooltips and command-derived action reasons throughout the UI.
2. **WP-068a-AC2 — `ARCH-860`, `UI-830`, `UI-840`, `UI-850`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-068a-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-068a-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-068a-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-068a-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-068a` and, when its browser fixture is available, `npm run e2e -- --grep WP-068a`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-068a.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
