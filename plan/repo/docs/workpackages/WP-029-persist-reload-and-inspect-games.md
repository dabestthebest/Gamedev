# WP-029: Persist, reload and inspect games

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | H |
| Type / size | infra / M |
| Depends on | [WP-023](WP-023-integrate-worker-planning-and-replay-checks.md) |
| Unblocks | [WP-030](WP-030-expose-setup-and-save-menus.md) |
| Human checkpoint | PT-1 |
| Owned rules | `ARCH-660..ARCH-680`, `ARCH-700..ARCH-720`, `VIC-900..VIC-950` |

## Scope and deliverables

Exercise manual and auto saves, invalid input, command-log reproduction and one-step undo with headless and browser stores.

- **Owns in the game repo:** `src/host/controller.ts`, `src/host/persistence/**`, `src/host/commandLog.ts`, `src/host/settings.ts`, `tools/replay.ts`, `tests/unit/host/controller.test.ts`, `tests/unit/host/persistence/**`, `tests/unit/host/commandLog.test.ts`, `tests/unit/host/settings.test.ts`, `tests/acceptance/wp-029-persist-reload-and-inspect-games.test.ts`, `docs/progress/log/WP-029.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/victory-flow.md](../design/victory-flow.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.11 Saves and load

Canonical input: [architecture.md](../architecture.md#211-saves-and-load).

- **ARCH-660** A save file is gzip-compressed canonical JSON (`CompressionStream('gzip')`, available in browsers and Node 24+) of:
- **ARCH-670** Saves are stored in IndexedDB database `SAVE_DB_NAME`, object store `saves`, records `{ id, kind: 'auto' | 'quick' | 'named', meta: SaveMeta, data: Blob }` where `SaveMeta = { name, civType, leader, turn, savedAt, schemaVersion, rulesetVersion, seed, difficulty, mapSize, gameId, ended, playSeconds }` (`ended`: `meta.phase = 'ended'`) so lists render without decompressing. Record IDs follow victory-flow.md table 3.14 (`auto-<gameId>-<turn>-<tag>-<tabSession>`, `quick`, `named-<gameId>-<savedAt in ms>`). Autosave timing and retention follow victory-flow.md VIC-910 (settings `autosaveInterval` and `autosaveKeep`, the latter defaulting to `AUTOSAVE_SLOTS`, counted across all games); spectator games write none. Quicksave (F5) and quickload (F6) use one `quick` record. Named saves are unlimited. A second store `hallOfFame` holds finished-game records (`HallOfFameRecord`, victory-flow.md table 3.11), keyed by `gameId` (VIC-800). Settings, lesson flags and keybindings are in localStorage under `SETTINGS_KEY`, read and written inside try/catch with defaults on failure. On the first save the host calls `navigator.storage.persist()`; the save screen shows usage from `navigator.storage.estimate()` and offers file export (Safari evicts script storage after 7 days without interaction, `tech-arch.md` 1.4).
- **ARCH-680** Persistence is behind `interface SaveStore { list(): Promise<SaveRecordMeta[]>; read(id): Promise<Uint8Array>; write(record): Promise<void>; remove(id): Promise<void> }` with `IdbSaveStore` (browser) and `MemorySaveStore` (Node tests, and the fallback when IndexedDB is unavailable, with a visible "saves will not persist" warning and the export button highlighted). The codec in `src/host/persistence/codec.ts` is `encodeSave(state, name, session?): Promise<Uint8Array>` with `session = { gameId, playSeconds }` (default `{ gameId: '', playSeconds: 0 }`; builds the `SaveFile`, canonical JSON, gzip), `decodeSaveFile(bytes): Promise<{ state: GameState; gameId: string; playSeconds: number }>` (gunzip, parse, `migrateSave`; a missing or malformed `gameId` is returned as `''` and the host draws a new one, VIC-050) and `decodeSave(bytes): Promise<GameState>` (the `state` of `decodeSaveFile`).
- **ARCH-700** Load replaces the controller's state with the migrated state, sets `meta.rulesetVersion` and `meta.rulesetHash` to the running build's values, rebuilds the `DerivedCache` from the state, clears the animation queue, cancels any in-flight AI plan, and resumes in the saved phase: a save made during the AI phase (only possible through the debug API) resumes the AI phase at `meta.activeCiv`.
- **ARCH-710** Undo: the controller keeps one snapshot (`structuredClone`) taken before each human `MoveUnit`. `undo()` restores it only if the last applied human command was that `MoveUnit` and its events contain none of `TilesRevealed`, `CombatResolved`, `UnitCaptured`, `UnitRemoved`, `VillageEntered`, `CivsMet`, `CityStateMet`, `NaturalWonderDiscovered`, and the stored RNG streams are unchanged. Undo is a controller operation, not a command; one level only.
- **ARCH-720** Command logs: the controller records `{ setup, rulesetHash, buildId, commands: Command[] }` for the session (undone commands removed). The debug API exports it; `npm run replay <file>` re-runs it with the current build and reports the first round whose hash differs from the log's recorded hashes. Replays are a development tool and are only guaranteed within one build; the player-facing replay map uses `history` (VIC).

### 2.13 Saves, load and autosave

Canonical input: [victory-flow.md](../design/victory-flow.md#213-saves-load-and-autosave).

- **VIC-900** Saving is allowed while `phase` is `'player'` or `'ended'` and no AI plan is in flight (during the AI phase only through the debug API, ARCH-700). Format and codec: ARCH-660, ARCH-680, with `gameId` and `playSeconds` in `SaveFile` and `SaveMeta` (VIC-050, VIC-940); records: table 3.14.
- **VIC-910** **Autosave** (kind `auto`) after `createGame`; after every `processRound`, or `ContinueAfterVictory` that ran step 25 (VIC-720), that starts human turn `t` with `(t - 1) mod autosaveInterval = 0`; and once per `GameEnded`. `autosaveInterval` is a setting with choices 1, 2 and 5 (default `AUTOSAVE_INTERVAL_DEFAULT`, ui-ux.md table 3.14). After a successful write, autosaves beyond the setting `autosaveKeep` (choices 3, 5, 10 and 20; default `AUTOSAVE_SLOTS`), counted across all games, are deleted oldest `savedAt` first. A failed autosave shows a toast and never blocks play. Spectator games write none (VIC-105).
- **VIC-920** **Quicksave and quickload** (F5, F6) use the single record `quick`; quickload without one shows "No quicksave". **Named saves** need a trimmed name of 1 to `SAVE_NAME_MAX` characters (`ERR_SAVE_NAME_LENGTH`); the default is the leader's name and "Turn n". Saving under the name of an existing named save (chosen in the Save tab's list, or typed exactly; the newest by `savedAt` if several share it) asks for confirmation (UI-980) and then replaces that record: it is deleted and the new one written. Otherwise a new record is created; names repeat only through import (VIC-950).
- **VIC-930** **Load** refuses with `ERR_SAVE_CORRUPT` (gzip or JSON failure, wrong `format`), `ERR_SAVE_NEWER`, `ERR_SAVE_UNKNOWN_CONTENT` (ARCH-690) or `ERR_SAVE_INVALID` (invariant failure, naming the first). Success follows ARCH-700, restores `gameId` (VIC-050) and `playSeconds` (VIC-940) from the file, then shows the resume summary; a save with `phase = 'ended'` opens the end screens. **Continue** (main menu) loads the newest save by `savedAt` and is disabled when there is none.
- **VIC-940** **Play time:** whole seconds counted by the host while a game is open and the tab visible, stored in `SaveFile.playSeconds` and `SaveMeta.playSeconds`, restored on load; never in `GameState`.
- **VIC-950** **Export and import:** any save exports as a `.civsave` file; an imported file is decoded as in VIC-930 and, on success, stored as a new named save named after the file (truncated to `SAVE_NAME_MAX`), keeping the file's `gameId`, and loaded.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-029-AC1 — Package outcome.** Exercise manual and auto saves, invalid input, command-log reproduction and one-step undo with headless and browser stores.
2. **WP-029-AC2 — `ARCH-660`, `ARCH-670`, `ARCH-680`, `ARCH-700`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-029-AC3 — `ARCH-710`, `ARCH-720`, `VIC-900`, `VIC-910`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: T13 (ARCH-710) Undo only for harmless moves. Given a human Warrior that moves one tile without revealing a tile, `undo()` restores a state whose hash equals the hash before the move. Given a move that emits `TilesRevealed`, `canUndo` is false.
4. **WP-029-AC4 — `VIC-920`, `VIC-930`, `VIC-940`, `VIC-950`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Load errors (VIC-930). Bytes that are not gzip, and a file whose `format` is not `'game4x-save'`, fail `ERR_SAVE_CORRUPT`; a file with `schemaVersion = CURRENT_SCHEMA_VERSION + 1` fails `ERR_SAVE_NEWER`; a file whose state has a unit outside the map fails `ERR_SAVE_INVALID` naming that invariant; nothing changes on any failure. A valid file restores its `gameId` and `playSeconds`, and one saved with `phase = 'ended'` opens the end screens.
5. **WP-029-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-029-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-029` and the unit/property checks for the touched module.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-029.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
