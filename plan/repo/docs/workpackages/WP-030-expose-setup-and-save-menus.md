# WP-030: Expose setup and save menus

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-028](WP-028-expose-cities-production-and-basic-research.md), [WP-029](WP-029-persist-reload-and-inspect-games.md) |
| Unblocks | [WP-031](WP-031-enable-vertical-slice-browser-smoke.md) |
| Human checkpoint | PT-1 |
| Owned rules | `UI-130..UI-170`, `UI-960..UI-985` |

## Scope and deliverables

Start the same seed twice, round-trip a save, and check the no-save case and invalid setup messaging.

The Free City offer portion of UI-970 moves to [WP-113](WP-113-revolt-and-rejoin-through-free-cities.md), alongside its hard blocker.
The capture choice portion of UI-970 moves to [WP-030a](WP-030a-resolve-captured-cities-in-the-browser.md).

- **Owns in the game repo:** `src/client/ui/**/!(freeCityPrompt.tsx|capturePrompt.tsx)`, `src/client/state/**/!(signals.ts)`, `tests/unit/client/ui/**`, `tests/unit/client/state/**/!(signals.ts)`, `tests/acceptance/wp-030-expose-setup-and-save-menus.test.ts`, `docs/progress/log/WP-030.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Main menu, setup and loading

Canonical input: [ui-ux.md](../design/ui-ux.md#23-main-menu-setup-and-loading).

- **UI-130** **Main menu** (`mainMenu`): buttons Continue, New game, Load, Hall of Fame, Civilopedia, Options, Credits. Continue loads the newest save of any kind (ARCH-670), disabled with "No saved games" when none exists. Bottom-left: ruleset version and build ID. The ARCH section 5 storage banner shows here when IndexedDB is unavailable. The game's display title is the single string key `UI_GAME_TITLE` (table 3.18; placeholder English text until a name is chosen), shown on the main menu, on the credits screen (UI-980) and as `document.title`; no other place spells the title. It is never used for storage names, which stay the permanent namespace `game4x` (ruling E6).
- **UI-140** **Setup** (`setup`), fields in order; Advanced is a collapsed group:
- **UI-150** **Loading** (`loading`): leader medallion, civilization, ability and unique; a tip (a random lesson's first step, from the host's non-deterministic random source); stages ticked as they finish: "Loading rules", "Starting the AI", "Creating the world", "Drawing the map". At `__game.ready` a new game shows **Begin** (Enter); a loaded game begins at once, and a loaded save with `phase = 'ended'` opens `endGame` (VIC-930). Failures show ARCH section 7's error page.
- **UI-160** **Welcome back** (`welcomeBack`, modal, dismissible) after any load of a save whose `phase` is not `'ended'` shows VIC-310 exactly: the newest `RESUME_EVENTS` entries of `state.log` whose `seenBy` contains the human and whose Table 3.10 consumers include N, newest first, each with jump-to; the current research and its turns left; the human's city item completing soonest with its turns left; one progress line per enabled victory (VIC-670). It opens under UI-775 (`player-feedback.md` 3.3).
- **UI-170** **Map info** (`mapInfo`): seed with copy button, size, type, the layout sentence and counts of map.md section 7, start quality (`setup.startQuality`, with map.md section 7's tooltip), difficulty, enabled victories, turn, ruleset version. Start positions are never shown.

### 2.18 End of game, saving and menus

Canonical input: [ui-ux.md](../design/ui-ux.md#218-end-of-game-saving-and-menus).

- **UI-960** **Hall of Fame** (`hallOfFame`): the top `HALL_OF_FAME_MAX` finished games by `hofScore` from the `hallOfFame` store (ARCH-670, VIC-800): leader, civilization, result, victory type, turn, difficulty, map size, score, date; filters by victory type and difficulty; retired games marked "Retired".
- **UI-970** **Hard-blocker dialogs** open when their blocker appears on the human's turn and from the blocker jump; they have no cancel, and Esc minimises them to their blocker card. **Capture** (`captureChoice`): city, population after capture, and per option (Keep, Raze, Liberate) cities.md's and loyalty.md's section 7 previews (`captureOptions`, `captureLoyaltyPreview`); Keep focused; barred options disabled with their CITY-830 or CITY-840 reason; sends `ResolveCapture`. **Village reward** (`villageReward`): one card per offered reward of `world.villageOffers[civ]` with its exact amount now ("+75 gold", "+1 population in Antium", world.md section 7); keys 1, 2 (and 3 when `VILLAGE_OPTIONS` is 3) select a card at modal priority (ARCH Table 3.14 priority 2); a line names the reward excluded as the last one given (`lastVillageReward`); sends `ChooseVillageReward`. **Free City offer** (`freeCityOffer`): loyalty.md section 7's contents, Accept or Reject; sends `AnswerFreeCity`. **Dedications**: UI-570.
- **UI-980** **Game menu** (`gameMenu`, Esc): a header with the seed and a copy button (ARCH section 7); Resume, Save, Quicksave (F5), Load, Quickload (F6), Options, Map info, Civilopedia, End screen (after a victory), Retire ("Retiring counts as a defeat", sends `Retire`), Main menu (confirmed when no save holds the current turn). **Save and load** (`saveLoad`): Save tab with a name (default "{leader}, turn {turn}") and the named saves (overwrite confirmed); Load tab with autosaves, quicksave and named saves showing `SaveMeta`, newest first, with Load, Delete (confirmed), Export (`.civsave`) and Import; storage usage (`navigator.storage.estimate()`); ARCH section 5's storage, quota and ruleset warnings. F5 quicksaves; F6 quickloads after confirmation. **Credits** (`credits`): `src/generated/credits.json` in sections Map art (Kenney, CC0), Icons (game-icons.net authors used, CC BY 3.0, "recoloured and rasterised"), Music (per track, CC BY 4.0), Sounds, Fonts (OFL-1.1), Code and design.
- **UI-985** **Natural-wonder card** (`naturalWonder`, modal, dismissible): on the human's `NaturalWonderDiscovered` (WORLD-670; one per wonder, since each civilization discovers a wonder once) a full-screen card shows the wonder's name and glyph, its yields and effects, passability, "First in the world: +{gold} gold" when `first` is true (the amount of the WORLD-680 gold grant in the same command's events), and the era score of the same command's `MomentEarned`. It opens at once during the player phase, or under UI-775 when the discovery came from a standing move. "Show on map" centres the camera on the wonder and closes the card.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-030-AC1 — Package outcome.** Start the same seed twice, round-trip a save, and check the no-save case and invalid setup messaging.
2. **WP-030-AC2 — `UI-130`, `UI-140`, `UI-150`, `UI-160`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Welcome back (UI-160). After loading a save whose `state.log` holds 8 events with consumer N seen by the human, Welcome back lists the newest 5 (`RESUME_EVENTS`), newest first, with the current research and its turns, the city item completing soonest and one progress line per enabled victory.
3. **WP-030-AC3 — `UI-170`, `UI-960`, `UI-970`, `UI-980`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
4. **WP-030-AC4 — `UI-985`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
5. **WP-030-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-030-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-030` and, when its browser fixture is available, `npm run e2e -- --grep WP-030`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-030.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
