# WP-068: Expose map lenses

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-026](WP-026-build-screens-map-hud-and-input-routing.md), [WP-055](WP-055-build-district-buildings-and-projects.md), [WP-057](WP-057-connect-roads-and-read-resource-stocks.md), [WP-066](WP-066-run-trade-routes-yields-and-posts.md), [WP-067a](WP-067a-expose-policy-trees-and-culture-progress.md) |
| Unblocks | [WP-068a](WP-068a-explain-numbers-content-and-actions.md) |
| Human checkpoint | PT-2 |
| Owned rules | `UI-790..UI-820` |

## Scope and deliverables

Verify the documented lens IDs, fog-safe founding and yields, Settler site value, colour-blind ramps and legends.

- **Owns in the game repo:** `src/client/ui/mapLenses.*`, `src/client/state/tileMark.ts`, `src/client/render/board.tsx`, `src/client/main.tsx`, `src/client/boot/slice.css`, `src/host/controller.ts`, `src/rules/trade/paths.ts`, `src/rules/api.ts`, `tests/e2e/smoke.spec.ts`, `tests/unit/client/ui/mapLenses.*`, `tests/unit/client/state/tileMark.test.ts`, `tests/unit/client/render/board.tsx`, `tests/unit/client/main.tsx`, `tests/unit/client/boot/slice.css`, `tests/unit/host/controller.test.ts`, `tests/unit/rules/trade/paths.test.ts`, `tests/unit/rules/api.test.ts`, `tests/acceptance/wp-068-expose-map-lenses.test.ts`, `docs/progress/log/WP-068.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.13 Lenses and map overlays

Canonical input: [ui-ux.md](../design/ui-ux.md#213-lenses-and-map-overlays).

- **UI-790** The lens bar holds the lens picker (every lens of table 3.10 with hotkey and legend) and toggles for yield icons (Y), resource icons (Q), grid (G) and strategic view (Backslash). The active lens is held in a separate `lens` signal, not in `mapMode` (ARCH-830), and lenses consume no pointer events: with any lens on, clicks and right clicks reach the map mode or the map default (ARCH Table 3.14 priorities 4 and 6). `mapMode` holds only the modes that take clicks: `normal`, `move`, `attack`, `cityStrike`, `encampmentStrike`, `pillage`, `swapUnits`, `placement`, `tilePurchase`, `pin`, `swapTile`, `cursor`. At most one numbered lens is active; 0 or Esc (UI-090) clears it; the toggles are independent and stored in settings. Lenses never open by themselves, with one exception: the settler lens turns on while a Settler is selected and off when it is deselected, unless the player chose another lens.
- **UI-800** Lenses draw in the overlay layer only on tiles the human has explored, with the `lensLegend` card (UI-180) listing every colour and pattern used. Tints use the current colour-blind mode's ramp (table 3.13), always paired with a pattern.
- **UI-810** Arrow lenses draw owner-coloured, dark-outlined arrows from source to target city, width by amount bucket: below the first bucket 2 px, then 4, 6, and 8 px at or above the last (`LENS_ARROW_PX`). The loyalty lens draws `loyaltyLens` (LOY-830): cities tinted by level with the change, arrows bucketed by `LOYALTY_ARROW_BUCKETS` with the comparison `LensArrow.amount >= bucket x 10` (amount in tenths; no division), and with a Settler selected, tiles tinted by band with the change. The religion lens draws majority tint and symbol per city, the follower pie on hover, the selected city's range-10 outline and pressure arrows into the hovered city (religion.md section 7): one arrow per part of the hovered city's `pressureBreakdown(city)` that names a source city (`BD_REL_CITY`, `BD_REL_ROUTE`, with the source `CityId` in `params.city`, religion.md REL-595), from that city, in its owner's colour, with amount = the part value (whole pressure, REL-500) bucketed by `RELIGION_ARROW_BUCKETS` with `amount >= bucket`.
- **UI-820** Overlay numbers (yields, adjacency, prices, path turns, loyalty changes) are drawn at a fixed 12 px with a dark outline at every zoom and follow UI-030.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-068-AC1 — Package outcome.** Verify the documented lens IDs, fog-safe founding and yields, Settler site value, colour-blind ramps and legends.
2. **WP-068-AC2 — `UI-790`, `UI-800`, `UI-810`, `UI-820`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lens and right click (UI-790, UI-090). With a Settler selected (settler lens on), right click on a reachable tile sends `MoveUnit` and the lens stays on; Esc then clears the lens, and a second Esc clears the selection.
3. **WP-068-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-068-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-068-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-068-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-068` and, when its browser fixture is available, `npm run e2e -- --grep WP-068`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-068.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
