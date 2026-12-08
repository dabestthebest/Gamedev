# WP-160: Connect Civilopedia and settings

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-158](WP-158-present-victory-progress-and-game-end.md), [WP-159](WP-159-ship-civilopedia-lesson-and-interface-text.md) |
| Unblocks | [WP-165](WP-165-mix-game-audio-and-music.md) |
| Human checkpoint | PT-4 |
| Owned rules | `UI-890..UI-940` |

## Scope and deliverables

Search entries, resolve lesson links, persist settings and verify shortcuts and accessibility modes with visible fixtures.

- **Owns in the game repo:** `src/client/ui/**`, `src/client/input/**`, `src/client/state/**/!(signals.ts)`, `tests/unit/client/ui/**`, `tests/unit/client/input/**`, `tests/unit/client/state/**/!(signals.ts)`, `tests/acceptance/wp-160-connect-civilopedia-and-settings.test.ts`, `docs/progress/log/WP-160.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.16 Onboarding and Civilopedia

Canonical input: [ui-ux.md](../design/ui-ux.md#216-onboarding-and-civilopedia).

- **UI-890** **Lessons** (table 3.15) are one-time cards shown when their trigger fires while Tutorial lessons is on: the title and 1 to 3 steps of table 3.15's Text column (each step at most `LESSON_WORDS_MAX` words), a highlight, "Open in Civilopedia" and "Got it". Every HUD part (UI-180), screen root (table 3.1), top-bar item (table 3.2), action button (table 3.3) and city tab (table 3.5) carries its ID as the attribute `data-ui-id`; the highlight is a 2 px `--active` outline with a pulsing ring (no pulse with reduce motion) around each element whose `data-ui-id` is one of the row's Highlight IDs. An element not on screen when the card opens (for example `foundCity` before a Settler is selected, or a closed tab) is outlined as soon as it appears while the card is open; the outlines go when the card closes. Event triggers fire on their event; state triggers (a city's growth `capped`, amenity surplus below 0, loyalty below 75, great-person points above 0, the first district or wonder unlocked) are evaluated at `TurnStarted` and after each human command. At most `LESSONS_PER_TURN_MAX` per turn; later triggers queue as a badge on the card corner and show one per turn in trigger order; never during the AI phase, never while a modal is open (UI-775), never covering the end-turn button. The one exception is `capture`, which shows while its capture dialog is open, above the modal dim layer, so that its highlight (`captureChoice`) exists. Seen lessons live in settings (`lessonsSeen`), not the save; Options has "Reset lessons". There is no scripted tutorial.
- **UI-900** **Civilopedia** (`civilopedia`, full; F9, main menu, "?" and Shift+click): a section tree (table 3.16) and a search field (names and article titles, case-insensitive, results grouped by section) on the left; the entry on the right. Content entries are generated from `data/rules`: data fields, era, "Unlocked by" (link), "Unlocks", "Replaces", "Upgrades to", the fields the owning document's section 7 names, and "Show on map" for items the human owns (jumps to the lowest-ID instance). Concept articles are i18n strings (`PEDIA_CONCEPT_<NAME>`) of at most 300 words that state at least the facts of table 3.16a. A number the ruleset holds enters an article or a lesson only through a placeholder, resolved from the ruleset at render time: `{<file>.<contentId>.<field>}` for a record field of `data/rules/<file>.json` (for example `{units.unit.warrior.cost}`) or `{constants.<PREFIX>.<NAME>}` for a design-document constant (ARCH-760; for example `{constants.CITY.HOUSING_CAPPED_BAND}`), rendered by its kind with no "+" sign and no "%" (the text supplies them): amounts in whole units with one decimal when fractional (table 3.17 `rate` without the prefix), `moves` as table 3.17 `move`, `pct` and `int` as integers; a negative value keeps U+2212. Numbers written into a rule's text rather than held in the ruleset (CITY-410's 100%, 25% and 0%; loyalty 0) may be written out. Back and forward keep `CIVILOPEDIA_HISTORY` entries.
- **UI-910** A CI test fails if a ruleset record of a covered category has no Civilopedia entry, a concept-article or lesson placeholder does not resolve, a lesson's Civilopedia link names no entry, a lesson step has more than `LESSON_WORDS_MAX` words (a placeholder counts as one), or a lesson's Highlight ID is not an ID of UI-180's HUD table, table 3.1, table 3.2, table 3.3 or table 3.5 (the client exports these IDs as one generated list, which the test reads). Covered categories (REG-040; table 3.16): `ter`, `feat`, `res`, `imp`, `unit`, `promo`, `dist`, `bld`, `won`, `proj`, `nw`, `tech`, `ptree`, `pol` (every policy), `bel`, `gp` and each `person`, `civ`, `ldr`, `cs`, `era`, `ded`, `diff`. Exempt categories have no entry and are not checked: `abl`, `uclass`, `faction`, `mapsize`, `maptype`, `religion` (the name pool), `moment`, `reward`, `quest`, `attitude`, `promise`, `casus`; their texts appear where their owning screens show them.

### 2.17 Settings and accessibility

Canonical input: [ui-ux.md](../design/ui-ux.md#217-settings-and-accessibility).

- **UI-920** **Options** (`options`, full; main and game menus) has tabs Gameplay, Guidance, Display, Audio, Controls with the settings of table 3.14. Changes apply at once and persist in localStorage under `SETTINGS_KEY` inside try/catch (ARCH-670); each tab has "Restore defaults". Settings are never saved in a game. `animSpeed`, `quickMovement` and `quickCombat` set the animation queue's speed and make move or combat steps instant (ARCH-840); `aiMovesShown` filters AI playback (ARCH-850); `autosaveInterval` drives the host's autosave (VIC-910) and `autosaveKeep` the number of autosaves kept across all games (VIC-910, ARCH-670); the audio settings drive art-audio.md's buses (ART-870) and `ownerEmblems` its emblems (ART-400).
- **UI-930** **Accessibility**: (1) no colour-only cues (UI-060); (2) colour-blind modes (table 3.13): Deuteranopia and Protanopia change only the lens ramp; Tritanopia changes the lens ramp and switches `--info` to its Tritanopia value; any mode other than Off turns on owner emblems while `ownerEmblems` is Auto (ART-400: unit badges and border emblems, ARCH Table 3.13 layer 2); (3) text size Normal, Large, Largest (`TEXT_SIZE_PX`, before UI scale); (4) high-contrast panels with text contrast of at least 7:1 and every control outlined; (5) reduce motion (default from `prefers-reduced-motion`) makes camera glides and animation steps instant and removes pulses and shakes (ARCH-840); (6) full keyboard play: every screen is reachable by keyboard (HUD screens by their hotkey, menu screens such as `options`, `saveLoad`, `mapInfo`, `credits` and `hallOfFame` through Esc, which opens the game menu, and Tab), Tab moves focus in visual order, Enter activates, Esc backs out (UI-090), the tile cursor covers the map (UI-870); (7) DOM controls are semantic buttons with `aria-label`s and a visible 2 px focus outline; (8) HP bars show numbers on hover and damage numbers carry a sign.
- **UI-940** Contrast: body text on panels at least 4.5:1 (7:1 in high contrast); the state tokens of table 3.13 (including `--info`'s Tritanopia value) and every lens-ramp colour of table 3.13, in every colour-blind mode, at least 3:1 against `--panel`. A CI check computes the ratios (WCAG relative luminance) from art-audio.md's ART-060 tokens and table 3.13's ramps.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-160-AC1 — Package outcome.** Search entries, resolve lesson links, persist settings and verify shortcuts and accessibility modes with visible fixtures.
2. **WP-160-AC2 — `UI-890`, `UI-900`, `UI-910`, `UI-920`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lesson throttle (UI-890, UI-775). With lessons on, `CivsMet` with the human and the first `CityStateMet` on one turn show `diplomacy` once the first-contact message is closed and queue `cityStates`; nothing shows during the AI phase or while a modal is open; after reload with `lessonsSeen` containing `diplomacy` it never shows again.
3. **WP-160-AC3 — `UI-930`, `UI-940`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-160-AC4.** Run the package checks twice on the same fixture or input; outputs must agree.
5. **WP-160-AC5.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.
6. **WP-160-AC6.** Confirm the integration input/output uses the existing consumer interface and names from the linked source.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-160` and, when its browser fixture is available, `npm run e2e -- --grep WP-160`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-160.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
