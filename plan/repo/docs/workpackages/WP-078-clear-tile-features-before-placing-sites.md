# WP-078: Clear tile features before placing sites

| Field | Value |
|---|---|
| Milestone | M2 |
| Lane | A |
| Type / size | rules / M |
| Depends on | [WP-014](WP-014-build-tile-yields-and-movement-costs.md), [WP-053](WP-053-transcribe-empire-ruleset-data.md) |
| Unblocks | [WP-054](WP-054-place-districts-and-lock-construction-costs.md) |
| Human checkpoint | PT-2 |
| Owned rules | `TILE-780` |

## Scope and deliverables

Check clearing a district or wonder site preserves floodplains and strategic or luxury resources and does not grant chop or harvest yields.

- **Owns in the game repo:** `src/rules/tiles/**/!(slice|commands|events).ts`, `tests/unit/rules/tiles/**/!(slice|commands|events).test.ts`, `tests/acceptance/wp-078-clear-tile-features-before-placing-sites.test.ts`, `docs/progress/log/WP-078.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/tiles-improvements.md](../design/tiles-improvements.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.8 Removing features and harvesting resources

Canonical input: [tiles-improvements.md](../design/tiles-improvements.md#28-removing-features-and-harvesting-resources).

- **TILE-780** Creating a district or wonder site on a tile (DIST-270, DIST-770) removes, with no yield, a removable feature (`feat.woods`, `feat.rainforest`, `feat.marsh`; `feat.floodplains` stays), a bonus resource and any improvement. Founding a city (CITY-030 step 4) removes the same features and any improvement but keeps the resource. Both go through the exported function `clearTileForSite(state: GameState, ctx: RulesContext, tile: TileIndex, keepResource: boolean): ('feature' | 'resource' | 'improvement' | 'pillaged')[]`, which makes these removals (setting `Tile.pillaged` to false, TILE-500), emits nothing and returns the changed fields (`'feature'`, `'resource'`, `'improvement'`, `'pillaged'`) so that the caller lists them in its own `TileChanged`. Sites pass `keepResource: false`, founding passes `true`. The placement screen offers to remove or harvest first.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-078-AC1 — Package outcome.** Check clearing a district or wonder site preserves floodplains and strategic or luxury resources and does not grant chop or harvest yields.
2. **WP-078-AC2 — `TILE-780`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-078-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-078-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-078-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-078-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-078` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-078.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
