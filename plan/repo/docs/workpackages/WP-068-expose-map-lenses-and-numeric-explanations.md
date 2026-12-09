# WP-068: Expose map lenses and numeric explanations

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-026](WP-026-build-screens-map-hud-and-input-routing.md), [WP-055](WP-055-build-district-buildings-and-projects.md), [WP-057](WP-057-connect-roads-and-read-resource-stocks.md), [WP-066](WP-066-run-trade-routes-yields-and-posts.md), [WP-067a](WP-067a-expose-policy-trees-and-culture-progress.md) |
| Unblocks | [WP-077](WP-077-expose-district-management-and-map-placement.md), [WP-120](WP-120-expose-relations-deals-and-diplomatic-prompts.md) |
| Human checkpoint | PT-2 |
| Owned rules | `ARCH-860`, `UI-790..UI-850` |

## Scope and deliverables

Verify the documented lens IDs, visibility filters and the exact Breakdown ordering.

- **Owns in the game repo:** `src/client/ui/**`, `src/client/state/**/!(signals.ts)`, `tests/unit/client/ui/**`, `tests/unit/client/state/**/!(signals.ts)`, `tests/acceptance/wp-068-expose-map-lenses-and-numeric-explanations.test.ts`, `docs/progress/log/WP-068.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.13 Client architecture

Canonical input: [architecture.md](../architecture.md#213-client-architecture).

- **ARCH-860** Tooltips and numbers: every number on screen is rendered by the `<Num>` component from a `Breakdown` (or from a plain integer for counts), which formats it (whole numbers; one decimal for yields and adjacency when fractional, D3) and attaches a tooltip listing the parts with their labels, after `TOOLTIP_DELAY_MS`. Shift+click or the tooltip's "?" opens the source's Civilopedia entry. Every action button is an `<ActionButton action=…>` whose disabled state and tooltip reason come from `validateCommand` on the command the action would dispatch, and whose label shows the hotkey.

### 2.13 Lenses and map overlays

Canonical input: [ui-ux.md](../design/ui-ux.md#213-lenses-and-map-overlays).

- **UI-790** The lens bar holds the lens picker (every lens of table 3.10 with hotkey and legend) and toggles for yield icons (Y), resource icons (Q), grid (G) and strategic view (Backslash). The active lens is held in a separate `lens` signal, not in `mapMode` (ARCH-830), and lenses consume no pointer events: with any lens on, clicks and right clicks reach the map mode or the map default (ARCH Table 3.14 priorities 4 and 6). `mapMode` holds only the modes that take clicks: `normal`, `move`, `attack`, `cityStrike`, `encampmentStrike`, `pillage`, `swapUnits`, `placement`, `tilePurchase`, `pin`, `swapTile`, `cursor`. At most one numbered lens is active; 0 or Esc (UI-090) clears it; the toggles are independent and stored in settings. Lenses never open by themselves, with one exception: the settler lens turns on while a Settler is selected and off when it is deselected, unless the player chose another lens.
- **UI-800** Lenses draw in the overlay layer only on tiles the human has explored, with the `lensLegend` card (UI-180) listing every colour and pattern used. Tints use the current colour-blind mode's ramp (table 3.13), always paired with a pattern.
- **UI-810** Arrow lenses draw owner-coloured, dark-outlined arrows from source to target city, width by amount bucket: below the first bucket 2 px, then 4, 6, and 8 px at or above the last (`LENS_ARROW_PX`). The loyalty lens draws `loyaltyLens` (LOY-830): cities tinted by level with the change, arrows bucketed by `LOYALTY_ARROW_BUCKETS` with the comparison `LensArrow.amount >= bucket x 10` (amount in tenths; no division), and with a Settler selected, tiles tinted by band with the change. The religion lens draws majority tint and symbol per city, the follower pie on hover, the selected city's range-10 outline and pressure arrows into the hovered city (religion.md section 7): one arrow per part of the hovered city's `pressureBreakdown(city)` that names a source city (`BD_REL_CITY`, `BD_REL_ROUTE`, with the source `CityId` in `params.city`, religion.md REL-595), from that city, in its owner's colour, with amount = the part value (whole pressure, REL-500) bucketed by `RELIGION_ARROW_BUCKETS` with `amount >= bucket`.
- **UI-820** Overlay numbers (yields, adjacency, prices, path turns, loyalty changes) are drawn at a fixed 12 px with a dark outline at every zoom and follow UI-030.

### 2.14 Tooltips and the Breakdown display

Canonical input: [ui-ux.md](../design/ui-ux.md#214-tooltips-and-the-breakdown-display).

- **UI-830** A `Breakdown` tooltip shows: a header (label and total in its kind's format); one line per part, label and signed value with one decimal where fractional; a `pct` part as "{label} +10% (+1.2)"; a `clamp` part as "{label} (minimum 0)" with its value; a rule and "Total" with one decimal where fractional; then the owning document's hint lines (for example loyalty hints). Parts with value 0 are hidden unless they are `pct` parts with a non-zero percentage. A part whose params name a city shows a disclosure arrow and expands, one level only, into that city's `Breakdown` of the same quantity. A part with a `source` shows "?" opening its Civilopedia entry (ARCH-860).
- **UI-840** Tooltips appear after `tooltipDelayMs` (default `TOOLTIP_DELAY_MS`, 300), stay open while the pointer is on the anchor or reaches the tooltip within `TOOLTIP_BRIDGE_MS`, are at most `TOOLTIP_MAX_WIDTH_PX` wide, sit below-right of the pointer, flip and then clamp to stay in the viewport, and close on leave, Esc or scroll. Keyboard focus shows the focused element's tooltip at once.
- **UI-850** Every content name shown (unit, building, district, wonder, tech, policy, belief, resource, great person) carries its tooltip (icon, era, short description, "Unlocked by"); Shift+click on it or on any `<Num>` opens its Civilopedia entry, except on chooser rows and tech cards, where Shift+click queues (UI-470, UI-510) and only their unlock icons open the Civilopedia.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-068-AC1 — Package outcome.** Verify the documented lens IDs, visibility filters and the exact Breakdown ordering.
2. **WP-068-AC2 — `ARCH-860`, `UI-790`, `UI-800`, `UI-810`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lens and right click (UI-790, UI-090). With a Settler selected (settler lens on), right click on a reachable tile sends `MoveUnit` and the lens stays on; Esc then clears the lens, and a second Esc clears the selection.
3. **WP-068-AC3 — `UI-820`, `UI-830`, `UI-840`, `UI-850`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-068-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-068-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-068-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-068` and, when its browser fixture is available, `npm run e2e -- --grep WP-068`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-068.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
