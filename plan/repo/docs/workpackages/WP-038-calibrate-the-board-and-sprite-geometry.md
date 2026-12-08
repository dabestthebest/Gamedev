# WP-038: Calibrate the board and sprite geometry

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | E |
| Type / size | art / M |
| Depends on | [WP-025](WP-025-render-the-board-units-and-camera.md) |
| Unblocks | [WP-031](WP-031-enable-vertical-slice-browser-smoke.md), [WP-191](WP-191-qualify-the-final-palette-and-emblem-rendering.md) |
| Human checkpoint | PT-1 |
| Owned rules | `ART-700..ART-730` |

## Scope and deliverables

Compare tile and sprite alignment across the stated zooms; establish the required gate for subsequent renderer work.

- **Owns in the game repo:** `src/client/render/**`, `tests/unit/art/calibration.test.ts`, `tests/e2e/art-calibration.spec.ts`, `tests/e2e/__screenshots__/art-calibration.png`, `tests/unit/client/render/**`, `tests/acceptance/wp-038-calibrate-the-board-and-sprite-geometry.test.ts`, `docs/progress/log/WP-038.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/art-audio.md](../design/art-audio.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.10 Calibration test

Canonical input: [art-audio.md](../design/art-audio.md#210-calibration-test).

- **ART-700** `tests/unit/art/calibration.test.ts` measures the vendored `grass_N`, `sand_N`, `dirt_N`, `stone_N` and `water_N` renders with sharp (pixels with alpha of at least 128): centre x = (leftmost + rightmost opaque x) / 2; top vertex y0 = first opaque row; widest row = first row whose opaque span is at least 182 px. It fails unless, for each render, centre x is 255.5 ± `CALIBRATION_TOLERANCE_PX`, y0 + `HEX_SIZE_Y` - 176 is the anchor's 167 (land) or 183 (water) ± the tolerance, the widest row lies 26.6 ± the tolerance below y0, and the widest span is 184 ± the tolerance.
- **ART-710** `tests/e2e/art-calibration.spec.ts` opens `/?fixture=art-calibration&ruleset=fixture&debug=1&noanim=1&noaudio=1` at 1280 x 720 and device pixel ratio 1, sets `__game.setSetting('debugHexOutlines', true)` and `__game.setCamera(3, 2, 1.0)`, and takes the screenshot `art-calibration.png` (ARCH-980 thresholds). The fixture (`tests/fixtures/states/art-calibration.json`, 7 x 5 tiles, all ocean except five flat probe tiles: grassland at (1, 1), plains at (3, 1), desert at (5, 1), tundra at (2, 3), snow at (4, 3), all visible) is probed at `p = __game.hexToScreen(t)` with `v = round(p.y - HEX_SIZE_Y)`: the pixel (p.x, v + 3) must match the tile's top colour (table 3.5 terrain fill, each channel within 24) and (p.x, v - 3) must not.
- **ART-720** With `debugHexOutlines` on, the `overlay` layer draws every tile's top-face hexagon at its world point as a 1 px #ff00ff line.
- **ART-730** No map-rendering work package after the renderer core may merge while ART-700 or ART-710 fails; two consecutive failed fixes go to the human checkpoint, which decides on ART-050.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-038-AC1 — Package outcome.** Compare tile and sprite alignment across the stated zooms; establish the required gate for subsequent renderer work.
2. **WP-038-AC2 — `ART-700`, `ART-710`, `ART-720`, `ART-730`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-038-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-038-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-038-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-038-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-038` and, when its browser fixture is available, `npm run e2e -- --grep WP-038`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-038.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
