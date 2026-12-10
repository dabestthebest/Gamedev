# WP-026: Build screens, map HUD and input routing

| Field | Value |
|---|---|
| Milestone | M1 |
| Lane | F |
| Type / size | ui / M |
| Depends on | [WP-021](WP-021-own-the-main-thread-game-controller.md), [WP-025](WP-025-render-the-board-units-and-camera.md) |
| Unblocks | [WP-027](WP-027-expose-unit-selection-and-combat-preview.md), [WP-027a](WP-027a-activate-great-people-in-the-browser.md), [WP-068](WP-068-expose-map-lenses.md) |
| Human checkpoint | PT-1 |
| Owned rules | `ARCH-150`, `ARCH-830`, `ARCH-870`, `UI-010..UI-120`, `UI-180..UI-240`, `UI-860..UI-880` |

## Scope and deliverables

Open and close panels from mouse and keyboard, prove focus and hotkey priority and confirm HUD bindings update without mutating rules.

- **Owns in the game repo:** `src/client/ui/**`, `src/client/state/**/!(signals.ts)`, `src/client/input/**`, `tests/unit/client/ui/**`, `tests/unit/client/state/**/!(signals.ts)`, `tests/unit/client/input/**`, `tests/acceptance/wp-026-build-screens-map-hud-and-input-routing.test.ts`, `docs/progress/log/WP-026.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/ui-ux.md](../design/ui-ux.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.3 Modules and import boundaries

Canonical input: [architecture.md](../architecture.md#23-modules-and-import-boundaries).

- **ARCH-150** `src/client` is the browser presentation: `state` (shared Preact signals), `render` (PixiJS map), `anim` (animation queue and display state), `ui` (Preact screens, tooltips, notifications, turn summary, i18n), `input` (keymap, routing, map modes), `audio` (Web Audio engine), `debug` (`window.__game`, overlays). Client code reads game state only through rules selectors on the controller's current state and changes it only by dispatching commands through the controller.

### 2.13 Client architecture

Canonical input: [architecture.md](../architecture.md#213-client-architecture).

- **ARCH-830** UI state uses Preact signals in `src/client/state/signals.ts`: `gameVersion` (incremented by the controller after every applied command or batch), `selection` (unit, city or tile), `mapMode` (the modes that take clicks, UI-790: `'normal' | 'move' | 'attack' | 'cityStrike' | 'encampmentStrike' | 'pillage' | 'swapUnits' | 'placement' | 'tilePurchase' | 'pin' | 'swapTile' | 'cursor'`, with the mode's parameters), `lens` (the active lens of ui-ux.md table 3.10, or null; lenses are not map modes and consume no pointer events), `openScreen` and its parameters, `modalStack`, `hoverTile`, `settings`. Panels read game data through `useGame(selector)`, which subscribes to `gameVersion` and memoises the selector result per version and arguments; panels never clone or store game state. Each screen is a directory `client/ui/screens/<name>/` with a `screen.ts` descriptor (`{ id, hotkeyAction, component, modal }`); `gen` composes the screen registry, so a UI work package adds a screen without editing a router.
- **ARCH-870** Input routing (Table 3.14): one `InputRouter` receives every keyboard event and every pointer event that reaches the canvas and offers it, in order, to: a focused text field; the top modal; the open screen; the current map mode; global hotkeys from the keymap. The first handler that consumes the event stops it. Hotkeys and buttons call the same action functions (`src/client/input/actions/<name>.ts`, composed by `gen`: `{ id, labelKey, defaultKeys, available(state, selection), toCommands(state, selection) }`). The default keymap follows `tech-arch.md` 3.10 as specified in UI; every key is rebindable and stored in settings.

### 2.1 Conventions for every screen

Canonical input: [ui-ux.md](../design/ui-ux.md#21-conventions-for-every-screen).

- **UI-010** Every screen, panel and dialog of table 3.1 is a Preact component in `src/client/ui/screens/<id>/` with a `screen.ts` descriptor `{ id, hotkeyAction, component, modal }` (ARCH-830); HUD parts live in `src/client/ui/hud/<id>/`. IDs are the camelCase names of table 3.1. Screen IDs, notification kinds, lesson IDs, setting keys and action IDs are client identifiers, not content IDs, and never appear in `data/rules`.
- **UI-020** Screens read game data only through `useGame(selector)` (ARCH-830) and change it only by dispatching commands built by input actions (ARCH-870); they never store game state between renders. Every panel re-renders on `gameVersion`; table 3.1's "Events" column lists the events that additionally open, badge, flash or scroll it.
- **UI-030** Every number on screen is rendered by `<Num>` (ARCH-860) from a `Breakdown` or a plain integer, in the format of its kind (table 3.17). `<Num>` takes a required prop `kind: 'rate' | 'stock' | 'cost' | 'part' | 'int' | 'pct' | 'move' | 'turns'`, because a `Breakdown`'s `unit` (`'T10' | 'Q4' | 'int' | 'pct'`, ARCH 3.5) cannot tell a rate, a stock and a cost apart: per-turn yields and adjacency (`rate`) show one decimal when the tenths value is not a multiple of 10; stockpiles (`stock`) show `floor(v / 10)`; costs, thresholds and prices (`cost`) show `ceil(v / 10)`, so a shown price is never below the real one; movement (`move`) shows quarters as fractions. `purchasePrice`, `tilePrice`, `levyPrice`, `policyCost`, `itemCost` and `districtCost` are read as `T10` (whole gold x 10 where the owning rule states whole gold: CITY-190, CITY-700, CITY-710, CS-710) and rendered with kind `cost`. Values of 1,000 or more use `Intl.NumberFormat('en')` grouping; negatives use U+2212.
- **UI-040** Every control that sends a command is an `<ActionButton>` (ARCH-860): its disabled state and tooltip come from `validateCommand` on the exact command it would send (the `ERR_*` key with params), and it shows its current hotkey. During the AI phase every such button is disabled with `ERR_TURN_AI_IN_PROGRESS` (ARCH-520).
- **UI-050** All text comes from i18n keys (ARCH-780); UI-owned keys use the prefixes of table 3.18; JSX in `client/ui` has no string literals outside `t()` (lint). Every layout tolerates text `PSEUDO_LOCALE_EXPANSION_PCT` (35%) longer than English by wrapping or scrolling, never clipping.
- **UI-060** No state is conveyed by colour alone: every state of tables 3.4, 3.10 and 3.13 also has an icon, outline style, pattern or text. State colours are art-audio.md's ART-060 tokens in the roles of table 3.13; this document sets no token value. Panel surfaces and fonts are art-audio.md's.
- **UI-070** Every rules timer is shown with its turns left wherever its subject appears: growth, production, research, next policy, next border tile, great-person recruitment, next envoy, era countdown, quests, deals, treaties, peace treaty, alliance notice, next alliance level (DIP-555), promises, route lock and trading post, loyalty revolt or join. A timer that cannot complete shows "-" with the reason in its tooltip ("No science"); 0 turns shows "now". Production turns are never 0 (UI-460, UI-470), so a production timer never shows "now".

### 2.2 Screen model and navigation

Canonical input: [ui-ux.md](../design/ui-ux.md#22-screen-model-and-navigation).

- **UI-080** Kinds (table 3.1): **full** screens cover map and HUD except the top bar; **side** panels cover the right 440 CSS px under the top bar and leave the map usable; **modal** dialogs dim everything and take all input (ARCH Table 3.14 priority 2); **HUD** parts are present during play. At most one full or side screen is open (`openScreen`); opening another replaces it. Modals stack (`modalStack`).
- **UI-090** Esc closes, in order: the top modal if cancellable (hard-blocker dialogs minimise instead, UI-970); the turn summary if open (UI-710); the open screen; the map mode; the lens (UI-790); the selection; otherwise it opens the game menu. Every full and side screen has a 32 x 32 close button top-right, and its hotkey toggles it.
- **UI-100** Every screen opens during the AI phase read-only (UI-040) and stays open when the human's turn starts. When an open screen's subject stops existing or changes owner (city lost or razed, unit killed, civilization eliminated, a Free City accepted by `AnswerFreeCity`), the screen closes, the selection clears and a toast names the cause ("Antium was captured by England"). If this happens during the player phase (for example razing through `ResolveCapture`, or an own unit killed in its own attack), the screen closes at once; if it happens during the AI phase, it closes at the start of the human's turn.
- **UI-120** Layout reference is 1280 x 720 CSS px at 100% UI scale (ruling D8). Every screen also lays out without clipping (scrolling inside panels allowed) at the effective viewport `UI_MIN_EFFECTIVE_WIDTH x UI_MIN_EFFECTIVE_HEIGHT` (1024 x 600), the window size divided by the UI scale. A scale whose effective viewport would be smaller is disabled in Options with "Window too small for this scale"; if the window shrinks below the current scale's minimum, the largest allowed scale applies for the session and the stored setting is kept.

### 2.4 Map HUD

Canonical input: [ui-ux.md](../design/ui-ux.md#24-map-hud).

- **UI-180** HUD layout at 100% scale (CSS px, scaled with the UI scale):
- **UI-185** **Fit at the minimum viewport** (UI-120):
- **UI-190** The **top bar** is table 3.2; each item is a `<Num>` with its `Breakdown` tooltip and opens its screen on click. **Research chip**: current research, bar `progress / effectiveCost` with the eureka marker (hollow notch at the share a eureka would give now, TECH-410; filled when boosted), turns left (TECH section 7); "Choose research" pulses on an empty queue; click opens `techTree`. **Culture chip** (culture-policies.md section 7): culture pool against the next policy cost ("pool / next cost"), "Next policy in N turns" or, while `canAdopt`, "Policy available" (highlighted; a reminder, never a blocker, POL-340), unspent free policies, "x / 30 adopted" and "x / 20 for victory"; click opens `policies`. **Reminder row**: buttons with counts, shown only while true: great person recruitable (`greatPeople`), unspent envoys (`cityStates`), promotions available (cycles those units), idle Traders (`trade`).
- **UI-200** **Diplomacy ribbon**: a 48 px medallion per other major, CivId order. Met: leader glyph in civ colours, attitude band icon and number (diplomacy.md), a status icon (war, alliance, pact, friendship, denounced), a badge while its proposal is pending; hover lists treaties with turns left; click opens `leader`. Unmet: grey "?". Last: the city-states button with the number met.
- **UI-210** **Minimap**: the strategic-view renderer (ARCH-810) at `MINIMAP_W x MINIMAP_H`, aspect preserved; unexplored tiles black; toggle Political (owner colours) or Terrain; cities as 4 px squares in owner colour; the viewport as a white rectangle. Click centres the camera there; drag pans. It redraws on `VisibilityChanged`, owner `TileChanged` and camera moves.
- **UI-220** All HUD parts except the top bar hide while a full screen is open. "Hide interface" (action `toggleHud`, Shift+H or its `mapControls` button) hides every HUD part and banner until pressed again, leaving only a 30 x 30 "Show interface" button at the top of `mapControls`' position.
- **UI-230** **AI phase** (ARCH-520, ARCH-850): the end-turn button shows "AI turns... k / n" (UI-750) with a "Skip playback (Esc or Space)" link button below it; command buttons are disabled (UI-040); selection, hover, tooltips, lenses and every screen keep working; the camera stays where the player left it.
- **UI-240** Below `STRATEGIC_ZOOM` banners use UI-360's Strategic column; overlay numbers keep their fixed screen size (UI-820).

### 2.15 Input

Canonical input: [ui-ux.md](../design/ui-ux.md#215-input).

- **UI-860** The default keymap is table 3.11 and the mouse table 3.12. Each key is an input action (ARCH-870) that also has a visible button showing it, and is rebindable in Options; binding a key already used in the same context is refused with "Already used by Fortify" and offers "Swap". The buttons: unit actions on the action bar (table 3.3); zoom, Home, End, next and previous unit, keyboard cursor and hide interface on `mapControls` (UI-180); lenses and toggles on the lens bar; screens on the top bar (table 3.2), ribbon and chips; quicksave and quickload in the game menu (UI-980); Undo on the unit panel; force end on the end-turn button (right click or Shift+click); city switching in the city header. Exempt from the button requirement (and from testing-balance.md's `input.spec` check): the pan keys (arrows, W A S D), Tab and Shift+Tab, Esc, Enter, and digit keys inside screens (city tabs, village choices). Bound keys call `preventDefault`; a key the browser does not deliver (F6 in some browsers) leaves the action reachable by button and rebinding.
- **UI-870** **Keyboard tile cursor** (map mode `cursor`, K toggles): a highlighted cursor starts on the selection or the camera centre; Q, E, A, D, Z, C (numpad 7, 9, 4, 6, 1, 3) move it north-west, north-east, west, east, south-west, south-east, the camera keeping it in view and its tile tooltip shown; Enter selects what is there or, with an own unit selected, previews the UI-320 action on the cursor tile and applies it on a second Enter (Esc cancels); Space selects the tile only. While the mode is on these keys shadow the global hotkeys bound to them (ARCH Table 3.14 priority 4); all other hotkeys work.
- **UI-880** Pointer events over DOM panels never reach the map (ARCH Table 3.14). A map drag pans once the pointer moves `DRAG_THRESHOLD_PX` and never counts as a click. Double-clicking an own city tile that holds own units opens the city screen.

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-026-AC1 — Package outcome.** Open and close panels from mouse and keyboard, prove focus and hotkey priority and confirm HUD bindings update without mutating rules.
2. **WP-026-AC2 — `ARCH-150`, `ARCH-830`, `ARCH-870`, `UI-010`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
3. **WP-026-AC3 — `UI-020`, `UI-030`, `UI-040`, `UI-050`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Formats (UI-030). Given a civ science total of 77 tenths, the top bar shows "+7.7"; 80 shows "+8". A treasury of 12345 tenths shows "1,234". A tech with effective cost 652 tenths shows "66" on its card and "65.2" as the cost tooltip total. A unit with 5 of 8 quarter movement points shows "1¼ / 2".
4. **WP-026-AC4 — `UI-060`, `UI-070`, `UI-080`, `UI-090`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lens and right click (UI-790, UI-090). With a Settler selected (settler lens on), right click on a reachable tile sends `MoveUnit` and the lens stays on; Esc then clears the lens, and a second Esc clears the selection.
5. **WP-026-AC5 — `UI-100`, `UI-120`, `UI-180`, `UI-185`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Lost subject (UI-100). With the city screen open on city 41, `CityTransferred {city: 41, from: 0}` in the AI phase closes it at the start of the human's turn, clears the selection and toasts the captor. With the city screen open on a just-captured city 52 and its capture dialog on top (UI-390), `ResolveCapture` with the Raze option closes the dialog and the city screen at once, during the player phase, clears the selection and toasts the cause.
6. **WP-026-AC6 — `UI-190`, `UI-200`, `UI-210`, `UI-220`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
7. **WP-026-AC7 — `UI-230`, `UI-240`, `UI-860`, `UI-870`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.
8. **WP-026-AC8 — `UI-880`.** Given the linked rule’s stated preconditions, exercise each listed contract and assert its exact result, event, refusal or generated output. Use the canonical constants and table rows above rather than substituted values.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-026` and, when its browser fixture is available, `npm run e2e -- --grep WP-026`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-026.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
