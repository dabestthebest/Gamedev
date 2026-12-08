# WP-196: Review screenshot coverage and update baselines

| Field | Value |
|---|---|
| Milestone | M5 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-165](WP-165-mix-game-audio-and-music.md), [WP-192](WP-192-play-deterministic-map-animations.md) |
| Unblocks | — |
| Human checkpoint | RC |
| Owned rules | `UI-990`, `TEST-860..TEST-880` |

## Scope and deliverables

Verify screenshot name and fixture matrix across required resolutions, record visible differences and update via the approved command only.

- **Owns in the game repo:** `tests/e2e/screens.spec.ts`, `tests/e2e/__screenshots__/**`, `tests/acceptance/wp-196-review-screenshot-coverage-and-update-baselines.test.ts`, `docs/progress/log/WP-196.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md), [docs/design/testing-balance.md](../design/testing-balance.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.19 Screenshot tests

Canonical input: [ui-ux.md](../design/ui-ux.md#219-screenshot-tests).

- **UI-990** Every row of table 3.1 has the screenshots it names, `<screen>-<fixture>`, stored as `<screen>-<fixture>-<720|1080>.png` (TEST-860). Playwright loads `/?fixture=<fixture>&ruleset=fixture&debug=1&noanim=1&noaudio=1` (fixture `none`: no `fixture` parameter), calls `__game.waitIdle()`, then sets the scene through `__game.openScreen(id, params)` and `__game.select(...)` (ARCH Table 3.15), at 1280 x 720 and 1920 x 1080, and compares with `toHaveScreenshot` (ARCH-980, TEST-860). Screenshots of notifications, the turn summary and the log are taken after `__game.endTurn(1)` from their fixture, so that events exist. Nightly, every screenshot repeats with `locale=pseudo` and fails on clipped text, and screenshots marked "a11y" also repeat with the Deuteranopia mode and with high contrast. The fixtures are testing-balance.md table 3.4's states, with their seeds, recipes and facts (ruling E10); table 3.19 lists the names used here. A UI work package adds the screenshots of what it builds.

### 2.14 End-to-end and screenshot tests

Canonical input: [testing-balance.md](../design/testing-balance.md#214-end-to-end-and-screenshot-tests).

- **TEST-860** A `screens.spec.ts` screenshot is stored as `<screen>-<fixture>-<720|1080>.png`, where `<screen>-<fixture>` is its ui-ux.md table 3.1 name (UI-990) and `<fixture>` is a table 3.4 state or `none`. Each is taken after loading `/?fixture=<fixture>&ruleset=fixture&debug=1&noanim=1&noaudio=1` (fixture `none`: no `fixture` parameter), then `__game.waitIdle()`, then `__game.endTurn(1)` where UI-990 asks for it (notifications, turn summary, notification log), then the camera, selection, setting and screen calls it needs (`setCamera`, `select`, `setSetting`, `openScreen`). Screenshots are compared with `maxDiffPixels: 200` and `threshold: 0.2`. The nightly job repeats every screenshot with `locale=pseudo` (`<screen>-<fixture>-pseudo-<720|1080>.png`), and every screenshot marked a11y in table 3.1 once with the setting `colourBlind` Deuteranopia (`<screen>-<fixture>-deuteranopia-<720|1080>.png`) and once with `highContrast` on (`<screen>-<fixture>-contrast-<720|1080>.png`), each against its own baselines. `art-calibration.spec.ts` takes its one screenshot, `art-calibration.png`, as ART-710 says (1280 x 720 only, no nightly repeats); its baseline follows TEST-870.
- **TEST-870** Baselines in `tests/e2e/__screenshots__/` change only through `npm run e2e:update`, in a PR with the `test-change-approved` label that lists every changed baseline with its reason.
- **TEST-880** UI PRs attach their new and changed screenshots, and the agent writes one line per screenshot describing what it shows (ARCH-990). A human judges the look at AR-1 and AR-2.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-196-AC1 — Package outcome.** Verify screenshot name and fixture matrix across required resolutions, record visible differences and update via the approved command only.
2. **WP-196-AC2 — `UI-990`, `TEST-860`, `TEST-870`, `TEST-880`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-196-AC3.** Run the package checks twice on the same fixture or input; outputs must agree.
4. **WP-196-AC4.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
5. **WP-196-AC5.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.
6. **WP-196-AC6.** Run the owning suite on a clean branch and confirm it discovers the new criterion IDs.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-196` and, when its browser fixture is available, `npm run e2e -- --grep WP-196`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-196.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
