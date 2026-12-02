# User interface and experience (UI)

Every screen, panel, dialog and map mode of the game, with layout, contents, controls and states; the HUD; notifications and the turn summary; the end-turn button; lenses; tooltips and the `Breakdown` display; mouse and keyboard input; onboarding and the Civilopedia; settings and accessibility; end screens, saving and credits; and the screenshot fixtures that test them. Commands, events, signals, `Num`, `ActionButton`, input routing and the debug API are architecture.md's (ARCH). Art, fonts, panel surfaces, sprites and sounds are art-audio.md's. Game numbers are always read from the owning document's selectors, never restated or recomputed here.

## 1. Purpose and player experience

The interface decides whether a 200-turn game with every system succeeds: the research ranks "DON'T port full Civ rules onto a thin UI" (Unciv 56% positive against Polytopia 95%, `research/player-feedback.md`) and Civ VII's launch UI ("doesn't tell you things you need to know", `research/tech-arch.md` 2) as the clearest failures. The player should always know what is happening, why each number is what it is, and what to do next, one click from any prompt to its cause.

| Player complaint (source) | Answer in this document |
|---|---|
| Opaque numbers: "My kingdom for a tooltip"; adjacency, amenities, housing unexplained (PC Gamer #1 to #3, #14) | `Breakdown` tooltip on every number (UI-030, UI-830); adjacency and its changes shown before placing (UI-490); every housing, amenity and loyalty source listed (UI-400) |
| Micromanagement: tile juggling, re-picking production, late traders (`player-feedback.md` 2.1) | Governor focus (UI-420); queue of 5 with repeat (UI-470); trade Auto (UI-550); "Upgrade all", "Repair all" (UI-290, UI-440) |
| Slog: AI turns of 30 s to 4 min | AI phase never blocks camera or screens, plays visible events at 2x, skippable (UI-230); turn summary (UI-710) |
| Surprise endings; a two-line victory screen | Victory progress in the top bar (UI-580); warnings never below toast (UI-700); end screen with graphs, replay, timeline (UI-950) |
| Hidden-unit stalls; lost inputs (PC Gamer #13) | End-turn button names and jumps to its blocker (UI-750); disabled buttons say why (UI-040) |
| Camera snaps (PC Gamer #6) | Camera moves only on a jump or for an off-screen selected unit (UI-260) |
| Notification spam; missed invasions (CFC 688671, 698158) | Grouped per kind and turn; per-kind levels; war and invasion alerts have a floor (UI-690, UI-700) |
| No deals during AI proposals; no turns left on deals (CFC "Let's talk UI") | Minimisable proposals (UI-670); turns left on every timer (UI-070) |
| "So many keys" (jam feedback) | Every action is a visible button showing its hotkey (UI-040, UI-860) |
| Colour-only cues; almost no accessibility options (CFC 691300) | No colour-only state; colour-blind modes, text size, contrast, reduce motion, keyboard play (UI-930) |

Binding principles: read through selectors only; change state only by commands; never move the camera unasked; never hide an action a unit or city could take, only disable it with a reason; keep defaults uncluttered (dense UIs split players, `research/tech-arch.md` 2).

## 2. Rules

### 2.1 Conventions for every screen

- **UI-010** Every screen, panel and dialog of table 3.1 is a Preact component in `src/client/ui/screens/<id>/` with a `screen.ts` descriptor `{ id, hotkeyAction, component, modal }` (ARCH-830); HUD parts live in `src/client/ui/hud/<id>/`. IDs are the camelCase names of table 3.1. Screen IDs, notification kinds, lesson IDs, setting keys and action IDs are client identifiers, not content IDs, and never appear in `data/rules`.
- **UI-020** Screens read game data only through `useGame(selector)` (ARCH-830) and change it only by dispatching commands built by input actions (ARCH-870); they never store game state between renders. Every panel re-renders on `gameVersion`; table 3.1's "Events" column lists the events that additionally open, badge, flash or scroll it.
- **UI-030** Every number on screen is rendered by `<Num>` (ARCH-860) from a `Breakdown` or a plain integer, in the format of its kind (table 3.17). `<Num>` takes a required prop `kind: 'rate' | 'stock' | 'cost' | 'part' | 'int' | 'pct' | 'move' | 'turns'`, because a `Breakdown`'s `unit` (`'T10' | 'Q4' | 'int' | 'pct'`, ARCH 3.5) cannot tell a rate, a stock and a cost apart: per-turn yields and adjacency (`rate`) show one decimal when the tenths value is not a multiple of 10; stockpiles (`stock`) show `floor(v / 10)`; costs, thresholds and prices (`cost`) show `ceil(v / 10)`, so a shown price is never below the real one; movement (`move`) shows quarters as fractions. `purchasePrice`, `tilePrice`, `levyPrice`, `policyCost`, `itemCost` and `districtCost` are read as `T10` (whole gold x 10 where the owning rule states whole gold: CITY-190, CITY-700, CITY-710, CS-710) and rendered with kind `cost`. Values of 1,000 or more use `Intl.NumberFormat('en')` grouping; negatives use U+2212.
- **UI-040** Every control that sends a command is an `<ActionButton>` (ARCH-860): its disabled state and tooltip come from `validateCommand` on the exact command it would send (the `ERR_*` key with params), and it shows its current hotkey. During the AI phase every such button is disabled with `ERR_TURN_AI_IN_PROGRESS` (ARCH-520).
- **UI-050** All text comes from i18n keys (ARCH-780); UI-owned keys use the prefixes of table 3.18; JSX in `client/ui` has no string literals outside `t()` (lint). Every layout tolerates text `PSEUDO_LOCALE_EXPANSION_PCT` (35%) longer than English by wrapping or scrolling, never clipping.
- **UI-060** No state is conveyed by colour alone: every state of tables 3.4, 3.10 and 3.13 also has an icon, outline style, pattern or text. State colours are art-audio.md's ART-060 tokens in the roles of table 3.13; this document sets no token value. Panel surfaces and fonts are art-audio.md's.
- **UI-070** Every rules timer is shown with its turns left wherever its subject appears: growth, production, research, next policy, next border tile, great-person recruitment, next envoy, era countdown, quests, deals, treaties, peace treaty, alliance notice, promises, route lock and trading post, loyalty revolt or join. A timer that cannot complete shows "-" with the reason in its tooltip ("No science"); 0 turns shows "now". Production turns are never 0 (UI-460, UI-470), so a production timer never shows "now".

### 2.2 Screen model and navigation

- **UI-080** Kinds (table 3.1): **full** screens cover map and HUD except the top bar; **side** panels cover the right 440 CSS px under the top bar and leave the map usable; **modal** dialogs dim everything and take all input (ARCH Table 3.14 priority 2); **HUD** parts are present during play. At most one full or side screen is open (`openScreen`); opening another replaces it. Modals stack (`modalStack`).
- **UI-090** Esc closes, in order: the top modal if cancellable (hard-blocker dialogs minimise instead, UI-970); the turn summary if open (UI-710); the open screen; the map mode; the lens (UI-790); the selection; otherwise it opens the game menu. Every full and side screen has a 32 x 32 close button top-right, and its hotkey toggles it.
- **UI-100** Every screen opens during the AI phase read-only (UI-040) and stays open when the human's turn starts. When an open screen's subject stops existing or changes owner (city lost or razed, unit killed, civilization eliminated, a Free City accepted by `AnswerFreeCity`), the screen closes, the selection clears and a toast names the cause ("Antium was captured by England"). If this happens during the player phase (for example razing through `ResolveCapture`, or an own unit killed in its own attack), the screen closes at once; if it happens during the AI phase, it closes at the start of the human's turn.
- **UI-120** Layout reference is 1280 x 720 CSS px at 100% UI scale (ruling D8). Every screen also lays out without clipping (scrolling inside panels allowed) at the effective viewport `UI_MIN_EFFECTIVE_WIDTH x UI_MIN_EFFECTIVE_HEIGHT` (1024 x 600), the window size divided by the UI scale. A scale whose effective viewport would be smaller is disabled in Options with "Window too small for this scale"; if the window shrinks below the current scale's minimum, the largest allowed scale applies for the session and the stored setting is kept.

### 2.3 Main menu, setup and loading

- **UI-130** **Main menu** (`mainMenu`): buttons Continue, New game, Load, Hall of Fame, Civilopedia, Options, Credits. Continue loads the newest save of any kind (ARCH-670), disabled with "No saved games" when none exists. Bottom-left: ruleset version and build ID. The ARCH section 5 storage banner shows here when IndexedDB is unavailable.
- **UI-140** **Setup** (`setup`), fields in order; Advanced is a collapsed group:

| Field | Values | Default | Rule |
|---|---|---|---|
| Civilization | 6 civilizations or Random | last used, else Random | Card (civilizations.md section 7): leader medallion, leader and civilization names, ability, unique with its stats and "Replaces X", agenda text, start bias in words ("Usually starts near hills"), "Usually pursues: {victory}" (the highest `focusPref`, CIV-920) |
| Opponents | 1 to 3 | Small 1, Medium 2, Large 3 | Values outside the size's majors range (map.md) disabled: "Small maps hold 2 to 3 civilizations" |
| Opponent civilizations | Random or chosen, per slot | Random | A civilization taken in one slot is disabled in the others |
| Map size / Map type | Small, Medium, Large / Continents, Pangaea, Random | Medium / Continents | Size shows "44 x 26, 2 to 3 civilizations" |
| Difficulty | Chieftain, Prince, King, Emperor | Prince | Tooltip shows the AI multipliers and human barbarian bonus from `difficulties.json` (victory-flow.md) |
| Seed | text, 1 to 32 characters | random 8-character base-36 (ARCH-620) | Copy button; "Regenerate" |
| Advanced: Start quality | Balanced, Standard, Legendary | Balanced | map.md section 7 tooltip |
| Advanced: City-states | 0 to the size's maximum | 3 / 5 / 6 for 2 / 3 / 4 civilizations (ruling B7) | Follows the opponent count until edited |
| Advanced: Barbarians; Tribal villages | Off, Normal, Raging; On, Off | Normal; On | |
| Advanced: Victories | Domination, Science, Culture | all on | The last checked box cannot be cleared: "At least one victory must stay on" |
| Advanced: Religions | Standard limit, One per civilization | Standard | |
| Advanced: Tutorial lessons; Advisor warnings | On, Off; All, Important, Off | the Options values (first launch On, All) | Writes the Options settings |

Buttons: **Start** (builds `GameSetup`, ARCH 3.6, and calls `AIHost.create`), **Quick start** (last setup, new random seed), **Learn to play** (Small, 1 opponent, Chieftain, Continents, lessons On, advisor All), **Back**. The last setup is stored in settings (`lastSetup`).
- **UI-150** **Loading** (`loading`): leader medallion, civilization, ability and unique; a tip (a random lesson's first step, from the host's non-deterministic random source); stages ticked as they finish: "Loading rules", "Starting the AI", "Creating the world", "Drawing the map". At `__game.ready` a new game shows **Begin** (Enter); a loaded game begins at once, and a loaded save with `phase = 'ended'` opens `endGame` (VIC-930). Failures show ARCH section 7's error page.
- **UI-160** **Welcome back** (`welcomeBack`, modal, dismissible) after any load of a save whose `phase` is not `'ended'` shows VIC-310 exactly: the newest `RESUME_EVENTS` entries of `state.log` whose `seenBy` contains the human and whose Table 3.10 consumers include N, newest first, each with jump-to; the current research and its turns left; the human's city item completing soonest with its turns left; one progress line per enabled victory (VIC-670). It opens under UI-775 (`player-feedback.md` 3.3).
- **UI-170** **Map info** (`mapInfo`): seed with copy button, size, type, the layout sentence and counts of map.md section 7, difficulty, enabled victories, turn, ruleset version. Start positions are never shown.

### 2.4 Map HUD

- **UI-180** HUD layout at 100% scale (CSS px, scaled with the UI scale):

| ID | Anchor and size | Contents |
|---|---|---|
| `topBar` | top, full width, height 36 | table 3.2 |
| `diploRibbon` | top-right under the top bar, height 56 | UI-200 |
| `researchChip`, `cultureChip` | left 8, top 44, 280 x 48; left 8, top 96, 280 x 40 | UI-190 |
| `reminderRow` | left 8, top 140, height 32 | UI-190 |
| `notifications` | right 8, top 104, width 300; cards 44 high with a 4 px gap (UI-185) | UI-690 |
| `turnSummary` | right 8, top 104, width 300, height up to `viewportH − 376` (over the notification stack) | UI-710 |
| `unitPanel` | left 8, bottom 8, 400 x 176 | UI-270 |
| `endTurn` | right 8, bottom 208, 256 x 56 | UI-750 |
| `lensBar` | right 8, bottom 172, 256 x 32 | UI-790 |
| `minimap` | right 8, bottom 8, 256 x 160 | UI-210 |
| `mapControls` | right 272, bottom 8, 36 x 256: eight 30 x 30 buttons at a 32 px pitch, top to bottom zoom in, zoom out, centre on capital, centre on selection, previous unit, next unit, keyboard cursor, hide interface (each showing its table 3.11 hotkey) | UI-860 |
| `lensLegend` | right 316, bottom 8, width 240, growing upward; shown while a lens is active | UI-800 |
| `lessonCard` | left 8, bottom 192, width 360 | UI-890 |
| `combatPreview` | top centre, top 44, height 240, width per UI-185 | UI-330 |

While a side panel is open (it covers the right 440 CSS px under the top bar), `unitPanel`, `diploRibbon`, `notifications`, `lensBar`, `lensLegend` and `minimap` are hidden (new cards still enter the stack and the log and appear when the panel closes); `endTurn` moves to right 448, bottom 8, which at 1024 px effective width spans x 320 to 576; `mapControls` moves to right 712, bottom 8; `turnSummary` opens at right 448, top 104, `min(300, viewportW − 744)` px wide. `viewportW` and `viewportH` are the effective viewport (UI-120).
- **UI-185** **Fit at the minimum viewport** (UI-120):
  - Below 1280 px effective width, the strategic-resource items of the top bar (table 3.2 item 8) collapse into one "Strategic" item whose tooltip lists every type ("Iron 5 / 8") and which takes the warning style while any type is short; items 9 to 11 show icons only, with their numbers in the tooltips.
  - `combatPreview` is `min(560, viewportW − 632)` px wide and centred, so it clears the chips (right edge 288) and the notification stack (left edge `viewportW − 308`).
  - The notification stack has `k = min(NOTIF_STACK_MAX, floor((viewportH − 376) / 48))` slots of 48 px (a 44 px card and a 4 px gap; 376 is the stack's top, 104, plus the 272 px that `endTurn`, at bottom 208 with height 56, and an 8 px margin take from the bottom). When more cards exist than `k`, the last slot shows "+N more" (UI-700).
- **UI-190** The **top bar** is table 3.2; each item is a `<Num>` with its `Breakdown` tooltip and opens its screen on click. **Research chip**: current research, bar `progress / effectiveCost` with the eureka marker (hollow notch at the share a eureka would give now, TECH-410; filled when boosted), turns left (TECH section 7); "Choose research" pulses on an empty queue; click opens `techTree`. **Culture chip** (culture-policies.md section 7): culture pool against the next policy cost ("pool / next cost"), "Next policy in N turns" or, while `canAdopt`, "Policy available" (highlighted; a reminder, never a blocker, POL-340), unspent free policies, "x / 30 adopted" and "x / 20 for victory"; click opens `policies`. **Reminder row**: buttons with counts, shown only while true: great person recruitable (`greatPeople`), unspent envoys (`cityStates`), promotions available (cycles those units), idle Traders (`trade`).
- **UI-200** **Diplomacy ribbon**: a 48 px medallion per other major, CivId order. Met: leader glyph in civ colours, attitude band icon and number (diplomacy.md), a status icon (war, alliance, pact, friendship, denounced), a badge while its proposal is pending; hover lists treaties with turns left; click opens `leader`. Unmet: grey "?". Last: the city-states button with the number met.
- **UI-210** **Minimap**: the strategic-view renderer (ARCH-810) at `MINIMAP_W x MINIMAP_H`, aspect preserved; unexplored tiles black; toggle Political (owner colours) or Terrain; cities as 4 px squares in owner colour; the viewport as a white rectangle. Click centres the camera there; drag pans. It redraws on `VisibilityChanged`, owner `TileChanged` and camera moves.
- **UI-220** All HUD parts except the top bar hide while a full screen is open. "Hide interface" (action `toggleHud`, Shift+H or its `mapControls` button) hides every HUD part and banner until pressed again, leaving only a 30 x 30 "Show interface" button at the top of `mapControls`' position.
- **UI-230** **AI phase** (ARCH-520, ARCH-850): the end-turn button shows "AI turns... k / n" (UI-750) with a "Skip playback (Esc or Space)" link button below it; command buttons are disabled (UI-040); selection, hover, tooltips, lenses and every screen keep working; the camera stays where the player left it.
- **UI-240** Below `STRATEGIC_ZOOM` banners use UI-360's Strategic column; overlay numbers keep their fixed screen size (UI-820).

### 2.5 Selection, unit panel and unit actions

- **UI-250** `selection` is none, own unit, foreign unit, own city, foreign city or tile. Left click follows ARCH Table 3.14 priority 6: military unit first, a second click selects the civilian; a city tile with no own unit selects the city and opens `city` for an own city; foreign units and cities show read-only panels. On the map Tab cycles own units needing orders, then own cities, by ID (Shift+Tab reverses); in screens and modals Tab moves focus.
- **UI-260** **Camera rule**: the camera moves only on an explicit jump (minimap, notification, blocker, Home, End, list row), centring the target over `CAMERA_GLIDE_MS` (instant with reduce motion); when a newly selected unit is outside the viewport, centring on it; when the city screen opens, centring the city in the map area left of the panel (UI-380); and when the keyboard cursor moves out of view, keeping it in view (UI-870). With `autoCycleUnits` (default off), when a unit's movement is spent or it receives an order, the next unit needing orders by ID is selected.
- **UI-270** **Unit panel**: badge, name, class; HP "73 / 100"; movement "1¼ / 2"; CS, RS or bombard, range; sight (map.md sight `Breakdown`); XP "18 / 30" to the next threshold; promotions; charges as pips; upkeep; resource and "Unsupplied (−10)" (units-combat.md section 7); Trader home and route; great person name, era and ability (great-people.md section 7); Missionary religion, strength, spreads (religion.md section 7). Foreign units show it read-only without XP, upkeep and actions. "All units (n)" opens `reports` Units.
- **UI-280** **Action bar**: one 40 x 40 button per action of table 3.3 that the unit type can ever take, in table order; actions the type can never take are omitted, actions not valid now are disabled with the reason. Builders get a second row with one button per unlocked improvement whose terrain or resource rule can apply to the tile, each previewing its result (tiles-improvements.md section 7: "+1 P, +0.5 housing", "Replaces Farm"). Hover previews every action's effect from its owning document (pillage loot, chop yield, spread result, activation grants, upgrade cost `Breakdown`). Table 3.3 row "Remove feature, Harvest, Repair" is three buttons, each disabled with its reason when its tile rule does not apply. **Pillage** (P): when the unit's own tile holds a pillageable target, the button sends `Pillage {unit, tile}` for that tile at once; a naval melee unit whose tile holds none enters `pillage` mode instead: the adjacent land tiles with a valid target are outlined, left click on one sends `Pillage {unit, tile}`, right click or Esc cancels.
- **UI-290** **Promotion picker** (`promotion`, modal): the class's promotions (units-combat.md table 3.5) as taken, available or locked; click sends `Promote`. **Upgrade all** (`reports` Units) first shows "Upgrade n units for g gold" ("Upgrade 4 units for 310 gold"), where n and g are the count and total `upgradeCost` of the longest prefix of the eligible units in UNIT-910 order (highest XP first, ties lowest ID) whose cumulative cost is at most the treasury; on confirmation it sends `UpgradeUnit` for each unit in that order until the gold no longer covers the next one. A unit whose `UpgradeUnit` is refused for any other reason (for example a strategic-resource slot) is skipped; the final toast states what was done and names the skipped units with their reasons.
- **UI-300** Ctrl+Z calls the controller's `undo()` (ARCH-710) when `canUndo`; otherwise it toasts "Cannot undo: the move revealed tiles" (or "...: combat happened"). The unit panel shows Undo only while `canUndo`.

### 2.6 Movement, targeting and the combat preview

- **UI-310** With an own unit selected the overlay layer (ARCH Table 3.13 layer 4) draws: tiles reachable this turn (`reachable`) filled and outlined; enemy zone-of-control tiles hatched; attackable targets with an outcome icon from `predict` (full swords: kill certain; half: possible; empty: impossible); ranged and strike range as a dashed outline. Hover draws the `findPath` path with a numbered circle at each turn's end and total turns at the target; an unreachable tile shows a red X with the reason ("Ocean needs Navigation"); hovering a path step shows its movement-cost `Breakdown` (tiles-improvements.md section 7).
- **UI-320** Right click with an own unit selected (with or without a lens, UI-790): a reachable tile sends `MoveUnit` with the full path (the remainder becomes a `goto`, ARCH 3.9); an adjacent tile holding an own unit of the same slot (military or civilian) sends `SwapUnits {unit, other}` when valid, otherwise it toasts the validation reason; a valid target in reach sends `MeleeAttack` or `RangedAttack` at once (the preview showed on hover); an enemy beyond reach sends `MoveUnit` to the last path tile before it; a unit or city of a civilization at peace sends nothing and toasts "At peace with England" with "Declare war..." (opens `warPreview`). Keys: M enters `move` mode, R `attack` mode (melee or ranged by class); the Swap action enters `swapUnits` mode (left click on an adjacent own unit of the same slot sends `SwapUnits`); left click or Enter applies, right click or Esc cancels (ARCH Table 3.14 priority 4). The banner's strike icon or the city screen's Strike enters `cityStrike` mode (`CityStrike`). An own Encampment for which some `EncampmentStrike` is valid shows a strike-ready badge on its tile (overlay layer); clicking the badge, or its Strike button on the city screen Buildings tab (UI-430), enters `encampmentStrike` mode: valid targets within range are outlined, left click on one sends `EncampmentStrike {district, target}`, and right click or Esc cancels.
- **UI-330** **Combat preview**, shown while hovering a valid target, from `predict` (UNIT-560), drawing no randomness. Left the attacker, right the defender: name, glyph, HP bar with the remaining-HP range shaded between the roll-110 and roll-90 results, strength total in 28 px digits, every strength `Breakdown` line in UNIT-470 order with units-combat.md section 7's labels. Centre: damage dealt "41 (37–45)" (roll 100, then rolls 90 to 110; a single number when all three are equal), damage taken likewise or "No retaliation", walls "Walls −8 (50%)", tags "Kills", "May kill", "Captures city", "Breaches walls", XP per side, and when a capture is possible the `captureOptions` list ("Capture: Keep / Raze / Liberate", `_check-completeness.md` G2).
- **UI-340** **Tile tooltip** (hover, after the tooltip delay): terrain, relief, feature, river, fresh water, resource (only if visible to the human), improvement and "Pillaged", road and tier, owner and city, district or wonder with DIST section 7's tooltip, units, natural wonder; the yield `Breakdown`s per yield type (tiles-improvements.md section 7); on a fogged tile the snapshot and "Last seen on turn N" (map.md section 7); with a unit selected, the cost of entering.
- **UI-350** Selecting a great person highlights its valid activation tiles and draws General and Admiral aura rings (great-people.md section 7). Activate or Retire sends `ActivateGreatPerson`; off a valid tile it is disabled with the reason and offers "Go to nearest" (`MoveUnit` along `findPath` to the nearest valid tile).

### 2.7 City banner and city screen

- **UI-360** **City banner** (DOM, ARCH Table 3.13 layer 8), one per city whose tile the human has explored:

| Owner | Full zoom (>= `BANNER_ZOOM_FULL`) | Compact (`STRATEGIC_ZOOM` to `BANNER_ZOOM_FULL`) | Strategic |
|---|---|---|---|
| Own | row 1: capital star, name, population with growth ring and turns ("Stagnant", "Starving: N turns", cities.md section 7), production icon and turns; row 2: "pop / housing" with the cities.md table 3.5 icon, amenity level icon, strength, HP and wall bars when damaged, loyalty bar and "64 (−7)" when below 100 or falling, "Revolts in N" while N <= `BANNER_REVOLT_SHOW_TURNS` (pulsing at `LOYALTY_WARN_TURNS`), religion symbol, badges occupied, besieged, strike ready, Unrest | name, population, HP, strength | name, population |
| Foreign major | owner colours, name, population, strength, HP and walls, loyalty when below 100 or falling (public, LOY-840), religion symbol | name, population, HP | name |
| City-state | type glyph and colour, name, suzerain colour stripe, the human's envoys, quest marker | name, glyph | name |
| Free City | emblem and "Independence 32 (−5): joins England in 7" (loyalty.md section 7) | name | name |

Click: own opens `city`; foreign major opens `leader`; city-state opens `cityStates` at its card; the strike icon enters strike mode. At most 60 banners are attached (ARCH-910): the 60 cities nearest the viewport centre. Banners update on `CityGrew`, `CityStarved`, `ItemProduced`, `CityConverted`, `LoyaltyWarning`, `CombatResolved` and `WallsDestroyed` for their city.
- **UI-380** **City screen** (`city`, side panel): the camera centres on the city once when it opens. Header: previous and next own city ("[" and "]", by ID), name (click opens `renameCity`: `RenameCity`), population, capital star, close. Tabs Overview, Production, Citizens, Buildings, Religion, Loyalty (table 3.5), switched by click or by 1 to 6 while the panel is open (it takes digit keys before the lens hotkeys, ARCH Table 3.14 priority 3). The map shows the city overlay: work radius, a citizen icon on each worked tile, a padlock on locked tiles, an empty circle on workable unworked tiles, yield icons on every radius tile, and the next culture claim with "Next tile in N turns" (cities.md section 7).
- **UI-390** A city with a pending `captureChoice` opens with the capture dialog on top (UI-970); its production and citizen controls are disabled with the reason until the choice is made (CITY-580).
- **UI-400** **Overview tab**: six yields with CITY-540 `Breakdown`s; growth "food / foodToGrow", turns and growth `Breakdown`; housing with cities.md table 3.5's text and `Breakdown`; amenities with surplus, level, effects in words and `Breakdown` (each luxury and its source); loyalty value, level, change; majority religion; "Districts 2 / 3", "Next district slot at population 7" (`districtCapacity`); trade routes; great-person points. All labels are the owning documents' (section 7).
- **UI-420** **Citizens tab**: focus selector with the seven `CityFocus` values (`SetCityFocus`); worked tiles with yields and lock toggles (`LockTile`); per district with slots: specialists, slots, "−", "+" (`SetSpecialists` with the new count) and "Unlock" (`SetSpecialists` with −1); unemployed count; "3 of 7 locked". Clicking a radius tile on the map toggles its lock. "Buy tile" enters tile-purchase mode (UI-480); "Swap tile" outlines the tiles of other own cities that `SwapTile` accepts and sends it on click.
- **UI-430** **Buildings tab**: a card per district, City Center first: state (complete; site with progress, locked cost, turns; pillaged with repair cost), adjacency `Breakdown`, buildings (built, pillaged, buildable), slots, maintenance, great-person points; Great Works per building (culture-policies.md section 7); wonders. An Encampment's card has a Strike button that enters `encampmentStrike` mode (UI-320); it is enabled while `validateCommand` accepts `EncampmentStrike {district, target}` for at least one tile within range, and otherwise disabled with the reason returned for the nearest visible enemy unit's tile, or "No target in range" when there is none.
- **UI-440** "Repair all" (shown while anything is pillaged) sends one `SetQueue` inserting every repair at the front, district first, then buildings in build order (DIST section 7); entries pushed past `MAX_QUEUE_ITEMS` are dropped and named in the toast. "Pin mode" (map mode): click a tile, choose a district or wonder from a radial list (`SetPin`); right click a pin removes it (`SetPin {kind: null}`). "Suggest layout" runs DIST-960 through `AIHost.suggestLayout(state, city)` (ai.md's `planCity` in the worker; section 6) and shows the returned `{tile, kind}` list as ghost pins with "Accept all" (one `SetPin` each) and "Dismiss"; while the promise is pending the button shows a spinner and is disabled.

### 2.8 Production chooser, purchase and placement

- **UI-450** The **Production tab** shows the queue above the chooser. The chooser lists every item the civilization has unlocked (TECH-500, REG-110) in the groups of table 3.6, ruleset `order` within a group (ARCH-770). Unlocked items not buildable here (CITY-590) sit under "Not available (n)", collapsed, at the end of their group, each with its reason. Items not unlocked are not listed.
- **UI-460** A chooser row shows: icon; name (uniques with "Replaces X"); cost (`itemCost` or `districtCost` with its `Breakdown` and the "Under-built type" tag when discounted); turns `max(1, ceil((cost − progress − overflow) / P))` as if it were `queue[0]`, where `P` is the city's production toward the item (CITY-610, with `q` the `production.pct` of the item's class, as `turnsToComplete` computes it; "-" when `P = 0`), so stored production that already covers the cost still reads 1 turn, the next production step (CITY-620); a progress bar when progress is stored; gold and faith price buttons when that currency may buy it (`purchasePrice`, CITY-700, CITY-710), disabled with the reason when short ("Not enough gold: 280 needed"); for a district "Best adjacency +3" (highest `adjacency` over its valid placements); for a wonder "Built by England (turn 84)", "Built by an unknown civilization" or "In progress by 2 civilizations". Hover shows description and effects.
- **UI-470** Clicking a unit, building or project replaces `queue[0]` (`SetQueue`; the replaced item's progress is kept, CITY-680); Shift+click appends; Ctrl+click (Cmd+click on macOS, where Ctrl+click opens the context menu) inserts at the front; a full queue disables append and insert with "Queue full (5 / 5)". A district or wonder enters placement mode (UI-490) and applies the same rule with the modifier held at the click. The queue lists up to `MAX_QUEUE_ITEMS` entries with icon, name, blocked badge and reason (CITY-670), remove button and drag handle (drag sends `SetQueue` in the new order), cumulative turns `T0 = max(1, ceil((remaining0 − overflow) / P0))`, `Tk = T(k−1) + max(1, ceil(remainingk / Pk))` with `remaining = cost − progress` and `Pk` the city's production toward item k (CITY-610 with item k's class, as in UI-460; "-" from the first `P = 0`), the repeat toggle (`SetQueue` `repeat`) and "Overflow +12".
- **UI-480** **Tile-purchase mode**: every tile `PurchaseTile` accepts shows its `tilePrice` in a coin badge, hatched when unaffordable; ring-4 tiles say "claim only" (cities.md section 7); click sends `PurchaseTile`; right click or Esc leaves.
- **UI-490** **Placement mode** implements DIST section 7. Every tile within `DIST_PLACE_RADIUS` is valid or invalid per `districtPlacements` or `wonderPlacements`. Valid tiles show the `adjacency` value with its yield icon (wonders a check mark); the valid tile with the highest adjacency (ties: lower TileIndex) carries a star. Invalid tiles are hatched and show the reason key's text on hover. An unowned tile in range that `PurchaseTile` accepts and for which `districtPlacements(city, type, {assumeOwned: true})` (or `wonderPlacements(city, wonder, {assumeOwned: true})`, the DIST-930 option of section 6) reports `valid` shows "Buy N gold" (N = `tilePrice`). Clicking it opens one dialog, "Buy this tile for N gold and place {district}? Districts are permanent." (never skipped by `confirmDistrictPlacement`); Confirm sends `PurchaseTile`, then `SetQueue`; if `SetQueue` is refused, the tile stays bought and the reason is toasted. Hover on a valid tile lists the matched adjacency rows, removals (feature, bonus resource with "Harvest first", improvement) and `adjacencyDelta` per neighbouring district, site or pin ("Campus 2.5 → 3"). Click on a valid tile opens "Districts are permanent." (skippable via "Don't ask again", setting `confirmDistrictPlacement`), then sends `SetQueue`. Moving an existing wonder site states the progress lost (DIST-770). Pins and sites stay visible.

### 2.9 Empire screens

- **UI-500** **Tech tree** (`techTree`, full): technology.md table 3.3's 13 columns and 7 rows in six labelled era bands; cards 180 x 72 at pitches 220 and 96; straight prerequisite lines; Future Tech in a fourteenth column. Cards show TECH section 7's contents in table 3.4's states. Header: current research, turns, eureka text, the queue and "Clear queue". It opens centred on the current research, else the leftmost available tech. Search highlights techs whose name or an unlock's name contains the text (case-insensitive) and dims the rest.
- **UI-510** Tech tree input: click on an unknown tech sends `SetResearch {queue: researchPath(civ, target)}`; Shift+click on a card outside its unlock icons appends the path (TECH-120); right click on a queued tech sends the queue without it and without every later queued tech that has it as an ancestor; "Clear queue" sends `[queue[0]]`. With the tree complete the controls are disabled with TECH-720's reason. Shift+click on an unlock icon opens its Civilopedia entry.
- **UI-520** **Policies** (`policies`, full): culture-policies.md section 7's header; six tree cards in a 3 x 2 grid (Tradition, Liberty, Honor; Piety, Commerce, Rationalism), each with the opener on top, branch A above C on the left, B above D on the right, the finisher below, in the states of table 3.4; clicking an adoptable policy opens "Adopt Republic? Policies are permanent." (skippable, `confirmPolicy`) and sends `AdoptPolicy`; a bottom strip shows `cultureVictoryProgress`.
- **UI-530** **Religion** (`religion`, full): faith and rate with `Breakdown`; the human's pantheon or "Choose a pantheon" (`pantheon` dialog, `FoundPantheon`); a card per founded religion; slots left; prophet race; "Found religion" while the human is in `ReligionSlice.foundable` (`foundReligion`, `FoundReligion`); "Enhance" when allowed (`enhanceReligion`, `EnhanceReligion`); the faith purchase list with, per item and eligible city, the price and a buy button (`PurchaseItem`, faith). Screen and dialog contents are religion.md section 7's.
- **UI-540** **Great people** (`greatPeople`, full): one row per class with great-people.md section 7's contents; Recruit, Pass and Patronize (gold or faith) send `RecruitGreatPerson`, `PassGreatPerson`, `PatronizeGreatPerson`; a Recruited tab lists person, owner, turn and city.
- **UI-550** **Trade** (`trade`, full): capacity with `Breakdown`; idle Traders first with "Choose route"; a row per route with trade.md section 7's contents and Change (`ChangeTradeRoute` via the picker), Reassign (`RehomeTrader` via a city list), Auto (`SetUnitOrder automate`). **Route picker** (`routePicker`, modal, also a Trader action): every destination of `routeOptions(unit)` with trade.md section 7's columns, sortable by any yield; hovering a row draws its path; invalid rows greyed with reasons; click sends `StartTradeRoute` (or `ChangeTradeRoute`).
- **UI-560** **City-states** (`cityStates`, full): unspent envoys, influence and "Next envoy in N turns", then a card per met city-state with city-states.md section 7's contents; "+1" sends `SendEnvoy {count: 1}`, "+N" opens a field (1 to unspent) for `SendEnvoy {count}`; "Levy military" shows `levyPrice` and sends `LevyMilitary` (CS-700).
- **UI-570** **Eras** (`eras`, full) has tabs **Era** (eras-ages.md section 7's era panel) and **Timeline** (world-era bands and every `history.moments` entry with turn, icon, name, subject and points; click centres the map on the tile). `WorldEraStarted` opens the **era transition** (`eraTransition`, modal) at the start of the human's turn (UI-775) with eras-ages.md's transition contents, then, while `dedicationChoice > 0`, the **dedication picker** (`dedication`, modal): four dedications, exactly `dedicationChoice` to select, Confirm sends `ChooseDedication`.
- **UI-580** **Victory progress** (`victory`, full; F8 or the top-bar icon, available at all times including the AI phase and after the end) renders `victoryProgress(state, 0)` (VIC-670): one row per major, the human included, ordered by score descending, ties by CivId. A row of a major the human has not met is labelled "Unmet civilization" and shows its numbers without its name, cities or capital holders; a row of an eliminated major is greyed with "Eliminated on turn n". Columns (victory-flow.md section 7):
  - **Score**: `<Num kind="int">` with the `score` `Breakdown` (VIC-760; display only).
  - **Domination**: "Original capitals held n / N" and each capital's current holder ("?" while the human has not explored it; "Unmet civilization" for an unmet holder).
  - **Science**: "Techs n / 40"; each of the three components as done (city), in production (city, "progress / cost", turns left) or not started; cities the human has not explored read "?".
  - **Culture**: "Policies n / 20", Industrial era reached, Utopia (city, "progress / 450", turns left) (POL-820).
  Switched-off types are greyed with "Switched off in setup". A row with an issued warning (`victory.warnings`) carries its badge in that column. While `victory.continued` is true a banner on top reads "Decided: {civilization}, {type} victory, turn n".
- **UI-590** **Reports** (`reports`, full; F3): tabs **Cities** (sortable: name, population, yields, growth turns, production and turns, housing, amenities, loyalty; click opens `city`), **Units** (sortable list with type, location, HP, order; filter "Needs orders"; "Upgrade all"; click selects and jumps), **Resources** (each luxury: sources, receiving cities under CITY-450, traded; each strategic: sources, slots, used, shortage), **Gold** (`goldBalance` with upkeep by unit type), **Wonders** (all 18 with era, cost, placement rule, effect and DIST section 7's state: locked, available, in progress here with progress and turns, in progress by n met civilizations, built by a met civilization or "an unknown civilization" with turn), **Deals** (every deal, treaty, promise and peace treaty with turns left).

### 2.10 Diplomacy

- **UI-620** **Diplomacy overview** (`diplomacy`, full; F1): a row per met major with medallion, status, attitude band and number, grievances both ways, treaties and deals with turns left, peace-treaty turns, war score at war, and an Untrustworthy flag (icon and "Untrustworthy: n turns") while that civilization holds the human Untrustworthy (DIP-750); and a matrix of the public statuses war, friendship, defensive pact, alliance and denunciation for every pair of majors the human has met (diplomacy.md section 7). Click opens `leader`.
- **UI-630** **Leader screen** (`leader`, full): medallion, agenda text with its stance and reason and the personality words (civilizations.md section 7); attitude band and number with every modifier line (label, value, decay arrow, turns left) from diplomacy.md's attitude `Breakdown`; grievances both ways; treaties, deals, promises with turns left; the Untrustworthy flag (UI-620); "Last stated war reason: {reason}" from the newest `WarDeclared` of this civilization in `state.log` whose `reason` is not null (the line is absent when there is none); at war, war score, the AI's peace tier and occupied cities. Actions, each an `ActionButton` disabled with its reason:
  - Make deal (`deal` in trade mode); Gift (`deal` in gift mode).
  - Declare friendship, Defensive pact, Alliance (`Propose` with that kind).
  - Joint war (`deal` in jointWar mode, UI-640).
  - Ask for a promise: opens a list of the three `promise.*` kinds of diplomacy.md table 3.10 with their asked text, each disabled with its reason (`ERR_DIP_NO_TRIGGER`, `ERR_DIP_COOLDOWN`, `ERR_DIP_DENOUNCED`) and sending `Propose {to, terms: {kind: 'promise', promise}}` (DIP-810).
  - Demand (`deal` in demand mode, UI-640).
  - Denounce (`Denounce` after a confirmation listing its consequences); Declare war (`warPreview`); Make peace (`deal` in peace mode, UI-650).
  - Cancel friendship, Cancel defensive pact, Cancel alliance: each shown only while that treaty's record with this civilization is in force (a defensive pact implied by an alliance has no record and shows no button), labelled with the end turn the notice would set ("ends on turn 80", DIP-580), disabled with `ERR_DIP_ALREADY` while under notice, and sending `CancelTreaty {target, kind: 'friendship' | 'defensivePact' | 'alliance'}`.
  The answer arrives within the command (ARCH-410) and shows under the buttons as the leader's reply with `ProposalAnswered`'s reason.
- **UI-640** **Deal screen** (`deal`, full): the human's tradables left, the other's right (gold with field and slider, gold per turn, each luxury with "you have N", strategics, open borders; cities in peace mode), the offer in the centre. Items that cannot be offered are greyed with the reason ("Hostile: gifts and peace only"). Modes:
  - **trade**: both sides; Propose sends `Propose {to, terms: {kind: 'deal', give, take}}`.
  - **gift**: the human's side only; `{kind: 'deal', give, take: []}`.
  - **peace**: UI-650; `{kind: 'peace', give, take}`.
  - **jointWar**: a target picker listing the majors met by both, each disabled with DIP-600's reasons, and the human's give side holding at most one lump gold item (DIP-600); `{kind: 'jointWar', target, give}`.
  - **demand**: the other's side only, holding one lump gold item (at most DIP-850's cap) or one luxury; `{kind: 'demand', take}`.
  In trade and peace modes an acceptance meter shows the gap in gold (diplomacy.md valuation, `dealValue`), and "What would you want?" and "What would you give?" fill the AI side from `dealSuggest`. Active deals with this civilization are listed with turns left.
- **UI-650** **War preview** (`warPreview`, modal): casus belli, grievances added with the target and third parties, attitude changes, treaties and deals that end (refund owed, and whether "Broke a deal" and Untrustworthy apply), promises broken (UI-655), units expelled, every civilization and city-state joining each side and who stays out and why, the war-weariness hint (diplomacy.md's war-consequence data, `warPreview`); "Declare war" sends `DeclareWar`. **Peace**: "Make peace" opens `deal` in peace mode with the war-score bar, the tier the AI accepts or demands preset as the offer and the cities eligible for cession; Propose sends `Propose {kind: 'peace'}`.
- **UI-655** **Promise warning** (DIP-830): before the human sends `FoundCity` or `SpreadReligion`, the client calls diplomacy.md's selector `promiseBreaks(state, cmd)` (section 6), which returns every active promise of the human that the command would break by diplomacy.md table 3.10's break events. If it returns any, a confirm dialog lists, per promise, "This breaks your promise to {leader}: {asked text}. Grievance +{G_PROMISE_BROKEN}, attitude {value of `attitude.broke_promise`} 'Broke a promise'" (values from the ruleset: +40 and −10), and the command is sent only on "Break the promise"; Cancel sends nothing. For `DeclareWar` the same lines appear in the war preview (UI-650), with no second dialog.
- **UI-670** **Proposals to the human** (`proposal`, modal, minimisable): opens for each pending `Proposal`, oldest first, under UI-775 at the start of the human's turn and after a load, and on `ProposalMade` to the human: leader medallion and a layout per terms kind, read-only:
  - `deal`, `peace`: the deal layout (UI-640), the human's side left.
  - `friendship`, `defensivePact`, `alliance`: the treaty name, its duration (no end until notice; at least `TREATY_MIN_TURNS`, DIP-580) and its effects (DIP-520 to DIP-560).
  - `jointWar`: the target and the gold offered.
  - `promise`: the asked text, "for `PROMISE_TURNS` turns", and the cost of refusing: grievance +{G_PROMISE_REFUSED} and attitude {value of `attitude.refused_promise`} 'Refused our request' (DIP-820).
  - `demand`: the demanded items and the consequence of refusing (`attitude.made_demands` applies either way, DIP-850).
  Buttons: Accept and Reject (`RespondProposal`); "Counter-offer" only for `deal`, `peace` and `demand` (rejects, then opens `deal` in trade or peace mode preset with its items). "Later" minimises it to a sticky card; every screen then works and the `proposal` blocker remains (Table 3.11b). A proposal still pending when the human ends the turn expires as rejected (ARCH-410); the next turn summary lists "Proposal from Trajan expired".
- **UI-680** **Leader messages** (`leaderMessage`, modal, dismissible) for first contact (`CivsMet`, with agenda), `WarDeclared` on the human (with casus belli), `Denounced`, `PromiseBroken` and `TroopsMassing` against the human: medallion, a line keyed by event and personality (civilizations.md), "Open diplomacy"; those from the AI phase open when the human's turn starts, under UI-775.

### 2.11 Notifications, turn summary and advisors

- **UI-690** Notifications come from events whose `seenBy` contains the human (ARCH-390), from the derived alerts of UI-730 and from the checks of tables 3.7 and 3.8; table 3.7 gives each kind's class, group key, jump target and its Sound and Urgent flags (art-audio.md ART-820, section 6). Levels: **popup** (sticky card until clicked or dismissed), **toast** (card fading after `TOAST_MS`), **log** (notification log only), **off** (nowhere). A kind with Sound = yes requests art-audio.md's `ui.notify` when its card is shown as popup or toast (rate-limited there by `NOTIFY_SOUND_GAP_MS`), unless one of the card's events, or the generic event emitted with it for the same change (ARCH 3.10, for example `CityTransferred` after `CityRevolted`), played an art-audio.md event-table sound; event sounds such as `sfx.bell_war` come from art-audio.md's event table regardless of level. A kind with Urgent = yes pulses its card outline (ART-820). Blockers also drive the end-turn button. Every notification not at level off goes to the notification log (`notificationLog`, F7), which keeps `NOTIF_LOG_TURNS` turns. Checks marked "check" in table 3.7 run at `TurnStarted` and once when a new game begins (Begin, UI-150) or a save is loaded.
- **UI-700** Within one turn, notifications of one kind and group key merge into one card with a count and an expandable list ("3 cities grew"); a deal's ending merges its items. Click jumps to the target and dismisses; right click dismisses; the card menu has "Dismiss all of this kind". The stack shows its UI-185 slots, newest on top; when cards exceed the slots the last slot shows "+N more" (opens the log). Each kind's level is a setting; defaults by class: blocker and alert popup, info toast, log log, except `unitsNeedOrders`, whose default is log because the end-turn button already shows it (blockers always also show on the end-turn button). Kinds marked "floor" in table 3.7 never go below toast: a stored log or off acts as toast.
- **UI-710** **Turn summary** (`turnSummary`, HUD panel, UI-180): when the human's turn starts, "Since your last turn" lists every event emitted from the first standing-move command dispatched at the human's last turn end (or from that `EndTurn` itself if there were none, ARCH-510) up to and including `TurnStarted`, whose `seenBy` contains the human and which maps to a table 3.7 kind not at level off, plus the derived alerts (UI-730), expired proposals and the `TurnStarted` checks; grouped by kind in table 3.7 order, each group collapsing after `TURN_SUMMARY_GROUP_MAX` rows, each row with jump-to. It is not shown when empty. It closes with its button, Esc (UI-090), or the first map command; the log's "Since your last turn" reopens it. victory-flow.md VIC-300 defers to this rule for scope, filter and grouping (section 6).
- **UI-720** **Advisor warnings** (table 3.8) are evaluated for the human at `TurnStarted`, once when a new game begins or a save is loaded, and after each human command, except rows that table 3.8 restricts to `TurnStarted`; each shows at most once per subject per turn as an info card with "Don't remind me again" (setting `advisorMuted`, keyed by the table 3.8 ID). The setting All shows every row, Important only rows marked important, Off none.
- **UI-730** Derived alerts are computed from events and the current state, never by diffing states (ARCH-380):
  - "Enemy near your city" (`enemyNearCity`) fires for a `UnitMoved` seen by the human whose unit is a military unit of a civilization at war with the human (barbarians and Free Cities included) and whose path ends in the human's territory or within `ALERT_ATTACK_RADIUS` tiles of a human city, at most once per unit per turn.
  - "Your city attacked" (`cityAttacked`) fires for the first `CombatResolved` per human city per war in which that city or one of its Encampments defends, and for a `DistrictCaptured` of an own Encampment.
  - "Class closed" (`gpClassClosed`) fires for a `GreatPersonRecruited` event, whatever its `seenBy`, after which the recruited person's class is closed for the human (GP-150, read on the state after the command or batch): "Great Scientists: none left for you; their points become faith".
  - "Free unit not created" (`grantNoSpace`) fires for an own `PolicyAdopted` of a policy with a unit `grant` (POL-580) when the events of the same command hold no `UnitCreated` (cause `reward`) of that unit type; text `POL_GRANT_NO_SPACE`.
  - "Barbarian camp spotted" (`campSpotted`) fires for a `CampCreated` seen by the human, and for any `CampCreated` on a tile the human has explored while the human's `honorCampAlert` effect is active (POL-560).
  - "Captives" (`civEagleCaptives`) fires by civilizations.md section 7's condition.

### 2.12 End-turn button and blockers

- **UI-750** **End-turn button** states, first applicable shown:

| State | Text | Click or Enter |
|---|---|---|
| Game ended | "Game over" | opens `endGame` |
| AI phase | "AI turns... k / n": `n` = the living non-human civilizations that take a turn this round (AI majors, city-states, the Free Cities civilization and the barbarians, ARCH-500); `k` = those whose `EndTurn` has been applied on the main thread | nothing; Esc or Space skips playback |
| Standing moves | "Moving units..." while goto and automation commands are dispatched (ARCH-510) | nothing |
| Blocker | table 3.9's text for the first blocker of `getBlockers` (Table 3.11b order), with a count when several of one kind | jumps to table 3.9's target |
| Ready | "Next turn" | sends `EndTurn {force: false}` |

- **UI-760** **Force end**: Shift+Enter, Shift+click or right click on the button. If any current blocker is hard, the gesture jumps to the first hard blocker and sends nothing. Otherwise, with `confirmForceEnd` on (default), a dialog lists every soft blocker ("Units need orders (2)", "Choose research") and "End turn anyway" sends `EndTurn {force: true}`; with it off the command is sent at once. If standing moves create a blocker, the button shows it and the turn does not end (ARCH-510).
- **UI-770** Once `EndTurn` is accepted the button shows the AI phase; when the human's turn starts it shows "Next turn" or the new first blocker and the turn summary opens. No dialog or animation ever delays `EndTurn`.
- **UI-775** **Turn-start presentation.** At the start of the human's turn, and after a load, modals open one at a time, each after the previous one closes or is minimised, in this order: (1) the victory banner (UI-950); (2) Welcome back (UI-160; after a load only); (3) the era transition, then the dedication picker (UI-570); (4) the other hard-blocker dialogs in Table 3.11b order (capture, village reward, Free City offer; UI-970); (5) natural-wonder cards in discovery order (UI-985); (6) leader messages in event `seq` order (UI-680); (7) proposals, oldest first (UI-670). The turn summary panel opens at once beneath them (it is not modal). Lessons wait until the modal stack is empty (UI-890). During the player phase a modal opens when its trigger occurs and stacks on top of any open one.
- **UI-780** The `unitsNeedOrders` target is the lowest-ID unit with movement left and no order (ARCH-510), selected and centred under UI-260. Space on it sends `SetUnitOrder skip` and the button moves on to the next unit.

### 2.13 Lenses and map overlays

- **UI-790** The lens bar holds the lens picker (every lens of table 3.10 with hotkey and legend) and toggles for yield icons (Y), resource icons (Q), grid (G) and strategic view (Backslash). The active lens is held in a separate `lens` signal, not in `mapMode` (ARCH-830, section 6), and lenses consume no pointer events: with any lens on, clicks and right clicks reach the map mode or the map default (ARCH Table 3.14 priorities 4 and 6). `mapMode` holds only the modes that take clicks: `normal`, `move`, `attack`, `cityStrike`, `encampmentStrike`, `pillage`, `swapUnits`, `placement`, `tilePurchase`, `pin`, `swapTile`, `cursor`. At most one numbered lens is active; 0 or Esc (UI-090) clears it; the toggles are independent and stored in settings. Lenses never open by themselves, with one exception: the settler lens turns on while a Settler is selected and off when it is deselected, unless the player chose another lens.
- **UI-800** Lenses draw in the overlay layer only on tiles the human has explored, with the `lensLegend` card (UI-180) listing every colour and pattern used. Tints use the current colour-blind mode's ramp (table 3.13), always paired with a pattern.
- **UI-810** Arrow lenses draw owner-coloured, dark-outlined arrows from source to target city, width by amount bucket: below the first bucket 2 px, then 4, 6, and 8 px at or above the last (`LENS_ARROW_PX`). The loyalty lens draws `loyaltyLens` (LOY-830): cities tinted by level with the change, arrows bucketed by `LOYALTY_ARROW_BUCKETS` with the comparison `LensArrow.amount >= bucket x 10` (amount in tenths; no division), and with a Settler selected, tiles tinted by band with the change. The religion lens draws majority tint and symbol per city, the follower pie on hover, the selected city's range-10 outline and pressure arrows into the hovered city (religion.md section 7): one arrow per part of the hovered city's `pressureBreakdown(city)` that names a source city (`BD_REL_CITY`, `BD_REL_ROUTE`, section 6), from that city, in its owner's colour, with amount = the part value (whole pressure, REL-500) bucketed by `RELIGION_ARROW_BUCKETS` with `amount >= bucket`.
- **UI-820** Overlay numbers (yields, adjacency, prices, path turns, loyalty changes) are drawn at a fixed 12 px with a dark outline at every zoom and follow UI-030.

### 2.14 Tooltips and the Breakdown display

- **UI-830** A `Breakdown` tooltip shows: a header (label and total in its kind's format); one line per part, label and signed value with one decimal where fractional; a `pct` part as "{label} +10% (+1.2)"; a `clamp` part as "{label} (minimum 0)" with its value; a rule and "Total" with one decimal where fractional; then the owning document's hint lines (for example loyalty hints). Parts with value 0 are hidden unless they are `pct` parts with a non-zero percentage. A part whose params name a city shows a disclosure arrow and expands, one level only, into that city's `Breakdown` of the same quantity. A part with a `source` shows "?" opening its Civilopedia entry (ARCH-860).
- **UI-840** Tooltips appear after `tooltipDelayMs` (default `TOOLTIP_DELAY_MS`, 300), stay open while the pointer is on the anchor or reaches the tooltip within `TOOLTIP_BRIDGE_MS`, are at most `TOOLTIP_MAX_WIDTH_PX` wide, sit below-right of the pointer, flip and then clamp to stay in the viewport, and close on leave, Esc or scroll. Keyboard focus shows the focused element's tooltip at once.
- **UI-850** Every content name shown (unit, building, district, wonder, tech, policy, belief, resource, great person) carries its tooltip (icon, era, short description, "Unlocked by"); Shift+click on it or on any `<Num>` opens its Civilopedia entry, except on chooser rows and tech cards, where Shift+click queues (UI-470, UI-510) and only their unlock icons open the Civilopedia.

### 2.15 Input

- **UI-860** The default keymap is table 3.11 and the mouse table 3.12. Each key is an input action (ARCH-870) that also has a visible button showing it, and is rebindable in Options; binding a key already used in the same context is refused with "Already used by Fortify" and offers "Swap". The buttons: unit actions on the action bar (table 3.3); zoom, Home, End, next and previous unit, keyboard cursor and hide interface on `mapControls` (UI-180); lenses and toggles on the lens bar; screens on the top bar (table 3.2), ribbon and chips; quicksave and quickload in the game menu (UI-980); Undo on the unit panel; force end on the end-turn button (right click or Shift+click); city switching in the city header. Exempt from the button requirement (and from testing-balance.md's `input.spec` check): the pan keys (arrows, W A S D), Tab and Shift+Tab, Esc, Enter, and digit keys inside screens (city tabs, village choices). Bound keys call `preventDefault`; a key the browser does not deliver (F6 in some browsers) leaves the action reachable by button and rebinding.
- **UI-870** **Keyboard tile cursor** (map mode `cursor`, K toggles): a highlighted cursor starts on the selection or the camera centre; Q, E, A, D, Z, C (numpad 7, 9, 4, 6, 1, 3) move it north-west, north-east, west, east, south-west, south-east, the camera keeping it in view and its tile tooltip shown; Enter selects what is there or, with an own unit selected, previews the UI-320 action on the cursor tile and applies it on a second Enter (Esc cancels); Space selects the tile only. While the mode is on these keys shadow the global hotkeys bound to them (ARCH Table 3.14 priority 4); all other hotkeys work.
- **UI-880** Pointer events over DOM panels never reach the map (ARCH Table 3.14). A map drag pans once the pointer moves `DRAG_THRESHOLD_PX` and never counts as a click. Double-clicking an own city tile that holds own units opens the city screen.

### 2.16 Onboarding and Civilopedia

- **UI-890** **Lessons** (table 3.15) are one-time cards shown when their trigger fires while Tutorial lessons is on: title, 1 to 3 steps of at most `LESSON_WORDS_MAX` words, a highlight outline on the named control, "Open in Civilopedia" and "Got it". Event triggers fire on their event; state triggers (a city's growth `capped`, amenity surplus below 0, loyalty below 75, great-person points above 0, the first district or wonder unlocked) are evaluated at `TurnStarted` and after each human command. At most `LESSONS_PER_TURN_MAX` per turn; later triggers queue as a badge on the card corner and show one per turn in trigger order; never during the AI phase, never while a modal is open (UI-775), never covering the end-turn button. Seen lessons live in settings (`lessonsSeen`), not the save; Options has "Reset lessons". There is no scripted tutorial.
- **UI-900** **Civilopedia** (`civilopedia`, full; F9, main menu, "?" and Shift+click): a section tree (table 3.16) and a search field (names and article titles, case-insensitive, results grouped by section) on the left; the entry on the right. Content entries are generated from `data/rules`: data fields, era, "Unlocked by" (link), "Unlocks", "Replaces", "Upgrades to", the fields the owning document's section 7 names, and "Show on map" for items the human owns (jumps to the lowest-ID instance). Concept articles are i18n strings of at most 300 words whose numbers enter only through placeholders such as `{units.unit.warrior.cost}`, resolved from the ruleset at render time. Back and forward keep `CIVILOPEDIA_HISTORY` entries.
- **UI-910** A CI test fails if a ruleset record of a covered category has no Civilopedia entry, a concept-article placeholder does not resolve, or a lesson's Civilopedia link names no entry. Covered categories (REG-040; table 3.16): `ter`, `feat`, `res`, `imp`, `unit`, `promo`, `dist`, `bld`, `won`, `proj`, `nw`, `tech`, `ptree`, `pol` (every policy), `bel`, `gp` and each `person`, `civ`, `ldr`, `cs`, `era`, `ded`, `diff`. Exempt categories have no entry and are not checked: `abl`, `uclass`, `faction`, `mapsize`, `maptype`, `religion` (the name pool), `moment`, `reward`, `quest`, `attitude`, `promise`, `casus`; their texts appear where their owning screens show them.

### 2.17 Settings and accessibility

- **UI-920** **Options** (`options`, full; main and game menus) has tabs Gameplay, Guidance, Display, Audio, Controls with the settings of table 3.14. Changes apply at once and persist in localStorage under `SETTINGS_KEY` inside try/catch (ARCH-670); each tab has "Restore defaults". Settings are never saved in a game. `animSpeed`, `quickMovement` and `quickCombat` set the animation queue's speed and make move or combat steps instant (ARCH-840); `aiMovesShown` filters AI playback (ARCH-850); `autosaveInterval` drives the host's autosave (VIC-910), which keeps `AUTOSAVE_SLOTS` autosaves counted across all games (ARCH-670; there is no keep-count setting); the audio settings drive art-audio.md's buses (ART-870) and `ownerEmblems` its emblems (ART-400).
- **UI-930** **Accessibility**: (1) no colour-only cues (UI-060); (2) colour-blind modes (table 3.13): Deuteranopia and Protanopia change only the lens ramp; Tritanopia changes the lens ramp and switches `--info` to its Tritanopia value; any mode other than Off turns on owner emblems while `ownerEmblems` is Auto (ART-400: unit badges and border emblems, ARCH Table 3.13 layer 2); (3) text size Normal, Large, Largest (`TEXT_SIZE_PX`, before UI scale); (4) high-contrast panels with text contrast of at least 7:1 and every control outlined; (5) reduce motion (default from `prefers-reduced-motion`) makes camera glides and animation steps instant and removes pulses and shakes (ARCH-840); (6) full keyboard play: every screen is reachable by keyboard (HUD screens by their hotkey, menu screens such as `options`, `saveLoad`, `mapInfo`, `credits` and `hallOfFame` through Esc, which opens the game menu, and Tab), Tab moves focus in visual order, Enter activates, Esc backs out (UI-090), the tile cursor covers the map (UI-870); (7) DOM controls are semantic buttons with `aria-label`s and a visible 2 px focus outline; (8) HP bars show numbers on hover and damage numbers carry a sign.
- **UI-940** Contrast: body text on panels at least 4.5:1 (7:1 in high contrast); the state tokens of table 3.13 (including `--info`'s Tritanopia value) and every lens-ramp colour of table 3.13, in every colour-blind mode, at least 3:1 against `--panel`. A CI check computes the ratios (WCAG relative luminance) from art-audio.md's ART-060 tokens and table 3.13's ramps.

### 2.18 End of game, saving and menus

- **UI-950** On `VictoryAchieved` or `GameEnded` everything closes and the **victory banner** (`victoryBanner`, modal) shows for `VICTORY_BANNER_MS` or until clicked: "Victory" or "Defeat", victory type, the winner's medallion, turn, a quote line per victory type. Then the **end screen** (`endGame`, full) shows `endGameSummary(state)` (VIC-880) in tabs per `_check-completeness.md` G4: **Summary** (result, victory type, winner's civilization and leader, turn, difficulty, map size and type, seed, play time, final score `Breakdown`, `hofScore`, rank title; then the **Final table**, one row per major: result (winner, living, "Eliminated on turn n"), last recorded score, cities, population, techs, policies, wonders, great people recruited, military power, lifetime science and culture), **Graphs** (a line per civilization by turn; the series picker offers each `HISTORY_STATS` series plus cumulative era score from `history.moments`), **Replay** (ownership by turn from `history` in the strategic view, play and pause at `REPLAY_SPEEDS`, scrubber, markers for cities founded, captured or razed, wonders, wars, peace, religions, great people, eras), **Timeline** (as UI-570; click moves the replay), **Hall of Fame**. Buttons: "Keep playing" (shown while `ContinueAfterVictory` is valid; sends it), "Load a save" (opens `saveLoad` on its Load tab, autosaves first), "Main menu", "New game". After "Keep playing" the end screen stays reachable from the game menu.
- **UI-960** **Hall of Fame** (`hallOfFame`): the top `HALL_OF_FAME_MAX` finished games by `hofScore` from the `hallOfFame` store (ARCH-670, VIC-800): leader, civilization, result, victory type, turn, difficulty, map size, score, date; filters by victory type and difficulty; retired games marked "Retired".
- **UI-970** **Hard-blocker dialogs** open when their blocker appears on the human's turn and from the blocker jump; they have no cancel, and Esc minimises them to their blocker card. **Capture** (`captureChoice`): city, population after capture, and per option (Keep, Raze, Liberate) cities.md's and loyalty.md's section 7 previews (`captureOptions`, `captureLoyaltyPreview`); Keep focused; barred options disabled with their CITY-830 or CITY-840 reason; sends `ResolveCapture`. **Village reward** (`villageReward`): one card per offered reward of `world.villageOffers[civ]` with its exact amount now ("+75 gold", "+1 population in Antium", world.md section 7); keys 1, 2 (and 3 when `VILLAGE_OPTIONS` is 3) select a card at modal priority (ARCH Table 3.14 priority 2); a line names the reward excluded as the last one given (`lastVillageReward`); sends `ChooseVillageReward`. **Free City offer** (`freeCityOffer`): loyalty.md section 7's contents, Accept or Reject; sends `AnswerFreeCity`. **Dedications**: UI-570.
- **UI-980** **Game menu** (`gameMenu`, Esc): a header with the seed and a copy button (ARCH section 7); Resume, Save, Quicksave (F5), Load, Quickload (F6), Options, Map info, Civilopedia, End screen (after a victory), Restart (shown only while `meta.turn = 1`; after a confirmation the host discards the game and starts a new one as VIC-070 describes), Retire ("Retiring counts as a defeat", sends `Retire`), Main menu (confirmed when no save holds the current turn). **Save and load** (`saveLoad`): Save tab with a name (default "{leader}, turn {turn}") and the named saves (overwrite confirmed); Load tab with autosaves, quicksave and named saves showing `SaveMeta`, newest first, with Load, Delete (confirmed), Export (`.civsave`) and Import; storage usage (`navigator.storage.estimate()`); ARCH section 5's storage, quota and ruleset warnings. F5 quicksaves; F6 quickloads after confirmation. **Credits** (`credits`): `src/generated/credits.json` in sections Map art (Kenney, CC0), Icons (game-icons.net authors used, CC BY 3.0, "recoloured and rasterised"), Music (per track, CC BY 4.0), Sounds, Fonts (OFL-1.1), Code and design.
- **UI-985** **Natural-wonder card** (`naturalWonder`, modal, dismissible): on the human's `NaturalWonderDiscovered` (WORLD-670; one per wonder, since each civilization discovers a wonder once) a full-screen card shows the wonder's name and glyph, its yields and effects, passability, "First in the world: +{gold} gold" when `first` is true (the amount of the WORLD-680 gold grant in the same command's events), and the era score of the same command's `MomentEarned`. It opens at once during the player phase, or under UI-775 when the discovery came from a standing move. "Show on map" centres the camera on the wonder and closes the card.

### 2.19 Screenshot tests

- **UI-990** Every row of table 3.1 has the screenshots it names, `<screen>-<fixture>`, stored as `<screen>-<fixture>-<720|1080>.png` (TEST-860). Playwright loads `/?fixture=<fixture>&ruleset=fixture&debug=1&noanim=1&noaudio=1` (fixture `none`: no `fixture` parameter), calls `__game.waitIdle()`, then sets the scene through `__game.openScreen(id, params)` and `__game.select(...)` (ARCH Table 3.15), at 1280 x 720 and 1920 x 1080, and compares with `toHaveScreenshot` (ARCH-980, TEST-860). Screenshots of notifications, the turn summary and the log are taken after `__game.endTurn(1)` from their fixture, so that events exist. Nightly, every screenshot repeats with `locale=pseudo` and fails on clipped text, and screenshots marked "a11y" also repeat with the Deuteranopia mode and with high contrast. The fixtures are testing-balance.md table 3.4 states (table 3.19, section 6). A UI work package adds the screenshots of what it builds.

## 3. Data tables

### 3.1 Screen registry

Kind: F full, S side, M modal, H HUD, mode = map mode (`mapMode`, UI-790). "Rules" are this document's rules plus the owning document's section that supplies the data and selectors. Screenshot names follow UI-990 (`<screen>-<fixture>`; fixtures in table 3.19); "a11y" marks the nightly colour-blind and high-contrast repeats.

| ID | Kind | Opens by | Rules | Commands | Events | Screenshots (fixture in the name) |
|---|---|---|---|---|---|---|
| `mainMenu` | F | start | UI-130 | none | none | `main-menu-none` |
| `setup` | F | New game | UI-140; MAP 7, CIV 7, VIC | none (`AIHost.create`) | none | `setup-none`, `setup-advanced-none` a11y |
| `loading` | F | Start, Load | UI-150 | none | none | `loading-ui-start` |
| `welcomeBack` | M | load | UI-160; VIC-310 | none | none | `welcome-back-ui-city` |
| `topBar`, `researchChip`, `cultureChip`, `reminderRow`, `mapControls` | H | always | UI-180 to UI-190; table 3.2 owners; TECH 7, POL 7 | none | `TechResearched`, `EurekaTriggered`, `PolicyAffordable`, `GreatPersonAvailable`, `EnvoysEarned`, `PromotionAvailable` | `hud-ui-early`, `hud-ui-victory` a11y |
| `diploRibbon`, `minimap`, `lensBar`, `lensLegend` | H | always | UI-200, UI-210, UI-790, UI-800; DIP 7 | none | `CivsMet`, `WarDeclared`, `PeaceMade`, `TreatySigned`, `ProposalMade`, `VisibilityChanged` | `hud-ui-city` |
| `endTurn` | H | always | UI-750 to UI-780; ARCH-510 | `EndTurn` | blocker events (table 3.7) | `end-turn-blockers-ui-blockers`, `end-turn-city-panel-ui-city` (city screen open, button left of the panel) |
| `unitPanel` | H | unit selected | UI-270 to UI-300, UI-350; UNIT 7, TILE 7, GP 7, REL 7 | table 3.3 | `UnitPromoted`, `PromotionAvailable`, `UnitHealed` | `unit-warrior-ui-early`, `unit-builder-ui-early` |
| `promotion` | M | Promote | UI-290; UNIT 3.5 | `Promote` | none | `promotion-ui-war` |
| `combatPreview` | H | hover target | UI-330; UNIT-560 | `MeleeAttack`, `RangedAttack`, `CityStrike`, `EncampmentStrike` | none | `combat-preview-ui-war`, `combat-preview-city-ui-war` a11y |
| `tileTooltip` | H | hover | UI-340; TILE 7, MAP 7 | none | none | `tooltip-tile-ui-city`, `tooltip-fog-ui-city` |
| `cityBanner` | H | map | UI-360; CITY 7, LOY 7, UNIT 7, CS 7 | `CityStrike` (mode) | UI-360 list | `banners-full-ui-city`, `banners-compact-ui-city` a11y |
| `city` | S | banner, Tab, reports | UI-380 to UI-440; CITY 7, DIST 7, LOY 7, REL 7, POL 7 | `SetQueue`, `PurchaseItem`, `PurchaseTile`, `LockTile`, `SetSpecialists`, `SetCityFocus`, `SwapTile`, `RenameCity`, `SetPin`, `LaunchInquisition`, `EncampmentStrike` (mode) | `ItemProduced`, `QueueEmpty`, `CityGrew`, `BuildingCompleted`, `DistrictCompleted` | `city-ui-city` (Overview) a11y, `production-ui-city`, `purchase-ui-city`, `city-citizens-ui-city`, `city-buildings-ui-city`, `city-religion-ui-city`, `city-loyalty-ui-city` |
| `renameCity` | M | city header | UI-380 | `RenameCity` | none | none |
| placement, tile purchase, swap tile, pin, swap units, pillage, strikes | mode | chooser, city screen, action bar, banner | UI-280, UI-320, UI-440, UI-480, UI-490; DIST-930, CITY-570 | `SetQueue`, `PurchaseTile`, `SwapTile`, `SetPin`, `SwapUnits`, `Pillage`, `CityStrike`, `EncampmentStrike` | `TileClaimed` | `district-placement-ui-city` a11y, `tile-purchase-ui-early` |
| `techTree` | F | T, chip | UI-500, UI-510; TECH 7 | `SetResearch` | `TechResearched`, `EurekaTriggered` | `tech-tree-mid-large-4`, `tech-tree-ui-early`, `tech-tree-search-ui-early` a11y, `tech-tree-ui-victory` |
| `policies` | F | C, chip | UI-520; POL 7, POL-820 | `AdoptPolicy` | `PolicyAffordable`, `PolicyAdopted` | `policies-mid-large-4` a11y |
| `religion`, `pantheon`, `foundReligion`, `enhanceReligion` | F, M | L, blockers | UI-530; REL 7 | `FoundPantheon`, `FoundReligion`, `EnhanceReligion`, `PurchaseItem` | `PantheonAvailable`, `ReligionFoundable`, `ReligionFounded` | `religion-mid-large-4`, `pantheon-ui-early` |
| `greatPeople` | F | O, reminder | UI-540; GP 7 | `RecruitGreatPerson`, `PassGreatPerson`, `PatronizeGreatPerson` | `GreatPersonAvailable`, `GreatPersonOffered` | `great-people-mid-large-4` |
| `trade`, `routePicker` | F, M | F4, Trader | UI-550; TRADE 7, TRADE 8 selectors | `StartTradeRoute`, `ChangeTradeRoute`, `RehomeTrader`, `SetUnitOrder` | `TradeRouteEnded`, `TradingPostEstablished` | `trade-routes-mid-large-4`, `route-picker-ui-city` |
| `cityStates` | F | F2, ribbon | UI-560; CS 7, CS selectors | `SendEnvoy`, `LevyMilitary` | `EnvoysEarned`, `SuzerainChanged`, `QuestIssued` | `city-states-mid-large-4` |
| `eras`, `eraTransition`, `dedication` | F, M | `/`, top bar, event | UI-570; ERA 7, ERA-730 | `ChooseDedication` | `WorldEraStarted`, `DedicationChoiceRequired`, `MomentEarned` | `eras-mid-large-4`, `eras-timeline-mid-large-4`, `era-transition-ui-era`, `dedication-ui-era` |
| `victory` | F | F8, top bar | UI-580; VIC-670, VIC 7, POL-820 | none | `VictoryWarning`, `TreeCompleted`, `ProjectCompleted`, `SpaceComponentLost` | `victory-ui-victory` a11y |
| `reports` | F | F3 | UI-590, UI-290; CITY-570, UNIT 8 | `UpgradeUnit` | `ResourceShortage` | `reports-mid-large-4`, `reports-units-ui-city`, `reports-resources-ui-city`, `reports-wonders-ui-city` |
| `diplomacy`, `leader` | F | F1, ribbon | UI-620, UI-630, UI-655; DIP 7, CIV 7 | `Propose`, `Denounce`, `CancelTreaty` | `CivsMet`, `Denounced`, `TreatySigned`, `TreatyEnded`, `WarDeclared` | `diplomacy-ui-diplomacy`, `leader-ui-diplomacy` a11y, `leader-war-ui-war` |
| `deal`, `warPreview` | F, M | leader, proposal, at-peace toast | UI-640, UI-650; DIP 7 | `Propose`, `DeclareWar` | `ProposalAnswered`, `DealConcluded` | `deal-ui-diplomacy`, `deal-peace-ui-war`, `war-preview-ui-diplomacy` |
| `proposal`, `leaderMessage` | M | pending proposal, events | UI-670, UI-680, UI-775 | `RespondProposal` | `ProposalMade`, `CivsMet`, `WarDeclared`, `Denounced` | `proposal-ui-blockers`, `leader-message-ui-war` |
| `notifications`, `turnSummary`, `notificationLog` | H, H, F | always, F7 | UI-690 to UI-730 | none | table 3.7 | `notifications-ui-war`, `turn-summary-ui-war`, `notification-log-ui-war` (each after `__game.endTurn(1)`, UI-990) |
| lenses | (`lens` signal) | 1 to 8, Y, lens bar | UI-790 to UI-820; table 3.10 owners | none | `VisibilityChanged` | `lens-<lens>-ui-city` for lenses 2 to 8, loyalty a11y; `lens-settler-ui-early` a11y |
| `captureChoice`, `villageReward`, `freeCityOffer` | M | blocker | UI-970; CITY 7, LOY 7, WORLD 7 | `ResolveCapture`, `ChooseVillageReward`, `AnswerFreeCity` | `CaptureChoiceRequired`, `VillageOfferMade`, `FreeCityOffer` | `capture-ui-capture`, `village-ui-blockers`, `free-city-ui-freecity` |
| `naturalWonder` | M | the human's `NaturalWonderDiscovered` | UI-985, UI-775; WORLD 7 | none | `NaturalWonderDiscovered` | `natural-wonder-ui-early` (opened with a wonder of the map and `first: true`) |
| `civilopedia` | F | F9, "?", Shift+click | UI-900, UI-910; REG 6 | none | none | `civilopedia-none` (on `unit.warrior`), `civilopedia-concept-none` |
| `options` | F | menus | UI-920 to UI-940 | none | none | `options-none` (Display tab) a11y, `options-controls-none` |
| `gameMenu`, `saveLoad`, `mapInfo` | M, F, M | Esc | UI-170, UI-980 | `Retire` | none | `game-menu-ui-city`, `saves-none`, `map-info-ui-city` |
| `victoryBanner`, `endGame`, `hallOfFame` | M, F, F | `VictoryAchieved`, `GameEnded`, menus | UI-950, UI-960; VIC-880 | `ContinueAfterVictory` | `VictoryAchieved`, `GameEnded` | `victory-banner-ui-ended`, `end-ui-ended` (Summary), `end-graphs-ui-ended`, `end-replay-ui-ended`, `hall-of-fame-none` |
| `credits` | F | main menu | UI-980 | none | none | `credits-none` |
| `lessonCard` | H | trigger | UI-890; table 3.15 | none | table 3.15 triggers | `lesson-card-ui-start` |

### 3.2 Top bar items (left to right)

| # | Item | Shows | Tooltip (owner) | Click |
|---|---|---|---|---|
| 1 | Science | "+S" per turn | civ science (CITY-550, TECH 7) | `techTree` |
| 2 | Culture | "+C" per turn | civ culture per city (POL 7) | `policies` |
| 3 | Gold | treasury and net "(+12)" | `goldBalance` with warnings (CITY 7) | `reports` Gold |
| 4 | Faith | stock and "+F" | civ faith (REL 7) | `religion` |
| 5 | Trade routes | "3 / 4" | capacity (TRADE 7) | `trade` |
| 6 | Influence | "points / `CS_ENVOY_COST`", unspent badge | `influenceRate`, next envoy (CS 7) | `cityStates` |
| 7 | Era score | laurel "score / goldenAt" (score alone in the Modern era), projected-age icon, countdown ring | era score and thresholds (ERA 7) | `eras` |
| 8 | Strategic resources | per revealed type "Iron 5 / 8", warning style when short; one "Strategic" item below 1280 px effective width (UI-185) | sources and slots (UNIT 7) | `reports` Resources |
| 9 | Luxuries | number of available types | each type, sources, receiving cities (CITY-450) | `reports` Resources |
| 10 | Turn | "Turn 57" (no calendar years) | turn, world era | `mapInfo` |
| 11 | Victory | three icons with the human's progress; warning dot while any warning is issued | leading civilization per victory | `victory` |
| 12 | Buttons | Diplomacy, Great people, Reports, Notification log, Civilopedia, Menu (icons) | name and hotkey | `diplomacy`, `greatPeople`, `reports`, `notificationLog`, `civilopedia`, `gameMenu` |

### 3.3 Unit actions (action-bar order)

| # | Action | Key | Command | Shown for |
|---|---|---|---|---|
| 1 | Move | M | `MoveUnit` (mode `move`) | every unit |
| 2 | Swap | none | `SwapUnits` (mode `swapUnits`: click an adjacent own unit of the same slot, UI-320) | every unit (disabled for Traders, `ERR_UNITS_TRADER_NO_MOVE`) |
| 3 | Attack | R | `MeleeAttack` or `RangedAttack` (mode `attack`) | military |
| 4 | Found city | B | `FoundCity` (after the UI-655 warning when it breaks a promise) | Settler |
| 5 | Build improvement (second row) | none | `BuildImprovement` | Builder, units with build charges |
| 6 | Remove feature; Harvest; Repair (three buttons, UI-280) | none | `RemoveFeature`; `HarvestResource`; `RepairImprovement` | Builder |
| 7 | Build road | none | `BuildRoad` | Builder with `abl.build_road`, Legion |
| 8 | Choose route | none | opens `routePicker` | Trader |
| 9 | Spread religion | none | `SpreadReligion` (after the UI-655 warning when it breaks a promise) | Missionary |
| 10 | Activate / Retire | none | `ActivateGreatPerson` | great person |
| 11 | Pillage | P | `Pillage` on the unit's tile, or mode `pillage` for a naval coastal raid (UI-280) | land military, naval melee |
| 12 | Fortify (Sleep where the class cannot fortify) | F | `SetUnitOrder fortify` / `sleep` | every unit |
| 13 | Alert / Heal | V / H | `SetUnitOrder alert` / `heal` | military |
| 14 | Explore / Automate | E | `SetUnitOrder explore` (recon, ships) / `automate` (Builder, Trader) | recon, ships, Builder, Trader |
| 15 | Skip | Space | `SetUnitOrder skip` | every unit |
| 16 | Promote / Upgrade | Shift+U / U | opens `promotion` / `UpgradeUnit` | military of a major |
| 17 | Clear order | Backspace | `SetUnitOrder none` | units with an order |
| 18 | Delete | Delete | `DisbandUnit` after confirmation | every unit |

### 3.4 Card states (UI-060)

| Screen | State | Token | Marker |
|---|---|---|---|
| Tech | known | `--done` | check mark, solid outline |
| Tech | current | `--active` | gear icon, thick outline |
| Tech | queued | `--info` | queue-number badge, dashed outline |
| Tech | available | panel | solid outline |
| Tech | locked | panel at 50% | padlock |
| Tech | boosted (with any of the above) | none | lightning icon, filled eureka section |
| Policy | adopted | `--done` | check mark |
| Policy | adoptable now | `--active` | pulsing outline, "Adopt" |
| Policy | affordable later | panel | culture icon with turns |
| Policy | locked by prerequisite / by era | panel at 50% | padlock and "Requires X" / hourglass and "Unlocks in the Medieval era" |

### 3.5 City screen tabs

| Tab | Contents | Commands |
|---|---|---|
| 1 Overview | UI-400 | none |
| 2 Production | UI-450 to UI-470 with purchase buttons | `SetQueue`, `PurchaseItem` |
| 3 Citizens | UI-420 | `SetCityFocus`, `LockTile`, `SetSpecialists`, `PurchaseTile`, `SwapTile` |
| 4 Buildings | UI-430, UI-440 | `SetQueue` (repairs), `SetPin` |
| 5 Religion | followers bar, majority, per-religion stock and per-turn `Breakdown`, turns to majority, Inquisition button with price, cooldown and immunity (REL 7) | `LaunchInquisition` |
| 6 Loyalty | value, level and effects, change `Breakdown`, `pressureDetails` own and foreign, turns to revolt, hints (LOY 7) | none |

### 3.6 Production chooser groups

| # | Group | Order inside |
|---|---|---|
| 1 | Districts | ruleset order; uniques replace their base type |
| 2 | Buildings | by district, City Center first; repairs under their district as "Repair X" |
| 3 | Wonders | ruleset (era) order |
| 4 | Military units | by class in `uclass` order |
| 5 | Civilian units | Settler, Builder, Trader |
| 6 | Projects | space components and Utopia first, then district projects |

### 3.7 Notification kinds

Class: B blocker, A alert (default popup), I info (default toast), L log; "A / I" rows take the class the Source column gives per event. "Floor": never below toast (UI-700). Group key merges within a turn ("count" = one card with a count). Sound: yes = requests art-audio.md's `ui.notify` when shown as popup or toast (UI-690); Urgent: yes = the card's outline pulses (art-audio.md ART-820); "when A" = only for events that take class A. "Check" sources run at `TurnStarted` and once when a new game begins or a save is loaded (UI-690). Kind IDs are setting keys (`notif.<kind>`) and i18n keys (`NOTIF_<KIND>`); kinds named by an owning document keep that document's name.

| Kind | Source | Class | Group | Jump | Sound | Urgent |
|---|---|---|---|---|---|---|
| `captureChoice` | `CaptureChoiceRequired` | B | city | capture dialog | yes | yes |
| `villageReward` | `VillageOfferMade` | B | none | village dialog | yes | yes |
| `freeCityOffer` | `FreeCityOffer` | B | city | Free City dialog | yes | yes |
| `dedication` | `DedicationChoiceRequired` | B | none | dedication picker | yes | yes |
| `chooseResearch` | blocker | B | none | `techTree` | yes | yes |
| `chooseProduction` | blocker; `QueueEmpty` | B | city | `city` Production | yes | yes |
| `pantheon` | `PantheonAvailable` | B | none | `pantheon` | yes | yes |
| `foundReligion` | `ReligionFoundable` | B | none | `foundReligion` | yes | yes |
| `proposal` | `ProposalMade` to the human | B | proposal | `proposal` | yes | yes |
| `unitsNeedOrders` | blocker (default level log, UI-700) | B | none | first unit | no | yes |
| `warDeclaredOnYou` | `WarDeclared` targeting the human | A floor | aggressor | `leader` | yes | yes |
| `warJoined` | `WarDeclared` with the human in `joined`, or on an ally or pact partner | A | war | `leader` | yes | no |
| `cityAttacked` | UI-730 (including `DistrictCaptured` of an own Encampment) | A floor | city | city | yes | yes |
| `enemyNearCity` | UI-730 | A floor | count | first unit | yes | yes |
| `cityLost` | `CityTransferred` from the human; `CityRazed` of a city whose last `CityTransferred` had `from` = the human ("Antium was razed by England") | A floor | city | city tile | yes | yes |
| `rebels` | `UnitCreated` cause `rebel` whose `world.homes` entry is an own city (WORLD-280) | A | city | unit | yes | no |
| `cityRevolted` | `CityRevolted` from the human | A | city | city tile | yes | no |
| `loyaltyWarning` | `LoyaltyWarning` own | A | city | `city` Loyalty | yes | no |
| `victoryWarning` | `VictoryWarning` | A floor | civ and kind | `victory` | yes | yes |
| `spaceComponentLost` | `SpaceComponentLost`: A floor when `civ` is the human, I otherwise (victory-flow.md section 7) | A / I | civ | `victory` | when A | when A |
| `treeCompleted` | `TreeCompleted` another civ | A | civ | `victory` | yes | no |
| `wonderRace` / `wonderLost` | `WonderRaceWarning` / `WonderLost` own | A | wonder | `city` Production | yes | no |
| `unitLost` | `UnitRemoved` killed own; `UnitCaptured` from the human | A | count | tile | yes | no |
| `wallsDestroyed`, `citySacked` | `WallsDestroyed`, `CitySacked` own | A | city | city | yes | no |
| `pillagedOwn` | `Pillaged` on an own tile, except those that make a `sourceLost` card | A | count | tile | yes | no |
| `sourceLost` | `Pillaged` of the improvement on an own tile holding a luxury or strategic resource: the source is lost until repaired (TILE-440; tiles-improvements.md section 7) | A | resource | tile | yes | no |
| `barbarianApproaching` | `BarbarianApproaching` | A | count | unit | yes | no |
| `campSpotted` | UI-730 (POL-560) | A | count | tile | yes | no |
| `troopsMassing`, `denounced`, `promiseBroken` | `TroopsMassing`, `Denounced`, `PromiseBroken` against the human | A | civ | `leader` | yes | no |
| `capitalMoved` | `CapitalMoved` own | A | none | city | yes | no |
| `shortfall` | `TreasuryShortfall` own; `UnitRemoved` cause deficit | A | none | `reports` Gold | yes | no |
| `resourceShortage` | `ResourceShortage` own | A | resource | `reports` Resources | yes | no |
| `cityStarved` | `CityStarved` own | A | count | city | yes | no |
| `routeEnded` | `TradeRouteEnded`, `TraderPlundered` own | A | count | `trade` | yes | no |
| `religionFounded` | `ReligionFounded` (text adds "the last religion slot" when none remains) | A | religion | `religion` | yes | no |
| `cityConverted` | `CityConverted` of an own city to a foreign religion, or own Holy City losing its majority | A | count | city | yes | no |
| `newEraOrAge` | `WorldEraStarted`; `AgeStarted` own | A | none | `eras` | yes | no |
| `eraCountdown` | `WorldEraCountdown` (eras-ages.md 3.5) | A | none | `eras` | yes | no |
| `greatPersonAvailable` | `GreatPersonAvailable` own | A | class | `greatPeople` | yes | no |
| `questResult` | `QuestCompleted`, `QuestEnded` own | A | city-state | `cityStates` | yes | no |
| `suzerainLost` | `SuzerainChanged` from the human | A | city-state | `cityStates` | yes | no |
| `civEliminated` | `CivEliminated` | A | civ | `victory` | yes | no |
| `dealEndsSoon` | check: a deal or treaty with `end = turn + DEAL_ENDING_WARN_TURNS` | A | deal | `leader` | yes | no |
| `dealEnded` | `DealEnded` involving the human: A when `cause` is `broken` or `resourceLost`, I otherwise | A / I | deal | `leader` | when A | no |
| `deliveryMissed` | check: a running deal involving the human in which a party's `missingTurns >= 1` (DIP-680): "You could not deliver to Rome: the deal breaks after 2 more missed turns" or "Rome did not deliver Silk" | A | deal | `leader` | yes | no |
| `cityGrew`, `itemProduced` | `CityGrew`, `ItemProduced` own (own `ProjectCompleted` follows `ItemProduced`, CITY-630, and makes no card of its own) | I | count | city | no | no |
| `cityFounded` | `CityFounded` own | I | none | city | no | no |
| `techResearched` | `TechResearched`, `FutureTechResearched` own | I | none | `techTree` | no | no |
| `eureka` | `EurekaTriggered` own (percent from `boosted`) | I | count | `techTree` | no | no |
| `civEra` | `CivEraEntered` own | I | none | `eras` | no | no |
| `eraLastTurn` | check: a world-era countdown with `startsTurn = turn + 1` (eras-ages.md 3.5) | I | none | `eras` | no | no |
| `moment` | `MomentEarned` own, one card per turn with the total (ERA-620) | I | none | `eras` | no | no |
| `policyAffordable`, `policyTree` | `PolicyAffordable` own; `PolicyTreeCompleted` own or met | I | civ | `policies` | no | no |
| `civFreePolicy` | civilizations.md section 7 | I | none | `policies` | no | no |
| `grantNoSpace` | UI-730 (POL-580) | I | none | `policies` | no | no |
| `districtDone` | `DistrictCompleted`, `BuildingCompleted`, `DistrictRepaired`, `ImprovementRepaired` own | I | count | city | no | no |
| `wonderCompleted` | `WonderCompleted`: A when the human had a site, I otherwise | A / I | wonder | tile | when A | no |
| `spaceComponentBuilt` | `ProjectCompleted` of a space component by another civilization | I | civ | `victory` | no | no |
| `greatPersonRecruited` | `GreatPersonRecruited` by any met civ; `GreatPersonOffered`; `GreatPersonActivated` by another met civ | I | class | `greatPeople` | no | no |
| `gpClassClosed` | UI-730 (GP-150) | I | class | `greatPeople` | no | no |
| `greatWork` | `GreatWorkCreated` own | I | none | city | no | no |
| `pantheonFounded` | `PantheonFounded` by a known civ; `ReligionEnhanced` | I | civ | `religion` | no | no |
| `missionaryEntered` | `UnitMoved` of a foreign Missionary into own territory, once per entry | I | count | unit | no | no |
| `postEstablished` | `TradingPostEstablished` own; plunder gold gained | I | count | `trade` | no | no |
| `levy` | `LevyStarted`, `LevyEnded` with `civ` = the human (CS-720, CS-740) | I | city-state | `cityStates` | no | no |
| `cityStateNews` | `CityStateMet`, `EnvoysEarned`, `QuestIssued`; `SuzerainChanged` gained, or a rival gaining a met one; `UnitCreated` cause levy; `CityTransferred` of a city-state's city; city-states in `WarDeclared.joined` (one card); check: a rival is 1 envoy from tying the human's suzerainty (`suzerainMargin`) | I | city-state | `cityStates` | no | no |
| `diplomacyNews` | `CivsMet`, `DealConcluded`, `TreatySigned`, `TreatyEnded`, `AllianceLevelUp`, `PeaceMade`, `ProposalAnswered`, `PromiseMade` involving the human; `PromiseBroken` by the human | I | civ | `leader` | no | no |
| `attitudeChanged` | `AttitudeModifierApplied` with `to` = the human ("Rome: −15 Denounced us", diplomacy.md section 7) | I | civ | `leader` | no | no |
| `discovery` | `VillageRewardGranted` own; `CampDestroyed` by the human; the human's `NaturalWonderDiscovered` (shown as the `naturalWonder` card, UI-985, never as a popup or toast card; listed in the log and the turn summary) | I | count | tile | no | no |
| `civEagleCaptives` | UI-730 (civilizations.md section 7) | I | none | the Builder | no | no |
| `promotionAvailable`, `unitUpgraded` | `PromotionAvailable`, `UnitUpgraded` own | I | count | unit | no | no |
| `unitWoke` | `UnitOrderChanged` to `none` for an own unit whose previous order (`from`, section 6) was alert, heal or goto (a cleared `goto` reads "Path blocked", UNIT-240; units-combat.md section 7); `UnitMoved` cause expelled own | I | count | unit | no | no |
| `freeCityJoined` | `FreeCityJoined` to the human | I | city | city | no | no |
| `inquisitionReady` | check: an own city's `inquisitionReadyTurn` equals the turn | I | count | city | no | no |
| `routeStarted` | `TradeRouteStarted`, `TradeRouteChanged` own (turn summary and log only, trade.md section 7) | L | count | `trade` | no | no |
| `tileClaimed` | `TileClaimed` own | L | count | tile | no | no |
| `rivalAge`, `rivalEraEntered`, `rivalFirst` | a met major's `AgeStarted`, `CivEraEntered`, `MomentEarned` of a "first" moment (eras-ages.md 3.5) | L | civ | `eras` | no | no |
| `worldNews` | `WarDeclared`, `PeaceMade`, `Denounced`, `TreatySigned`, `CityRevolted`, `CityTransferred` (cities of majors), `CityRazed` between or by other civilizations; `FreeCityRejected` | L | civ pair | none | no | no |

Events with an N consumer (ARCH Table 3.10) that make no card by themselves, deliberately: `TurnStarted` (it runs the checks); `UnitCreated` other than causes `rebel` and `levy` and table 3.7's Eagle Warrior case (the source events notify); `CombatResolved` (only through UI-730); `UnitRemoved` other than `killed` and `deficit`; `CityFounded`, `ProjectCompleted` (other than space components) and `CivsMet` of other civilizations; `ProjectStarted` and `WonderPlaced` (wonder races notify through `WonderRaceWarning`, the Utopia warning through `VictoryWarning`); `PolicyAdopted` (except through UI-730); `InquisitionLaunched` by anyone; `GreatPersonActivated` by the human; `CityRazed` by the human.

### 3.8 Advisor warnings

| ID | Warning | Condition (human) | Important |
|---|---|---|---|
| `starvesNextTurn` | Starves next turn | a city's food total `S` < 0 and `food + S < 0` | yes |
| `housingStopped` | Growth stopped: housing | a city's growth state is `stopped` by housing (CITY-260) | no |
| `amenitiesLow` | Amenities low | a city's surplus is −1 or worse | no |
| `unrest` | Unrest | a city's amenity level is Unrest (no growth, no Settlers, rebels; cities.md table 3.6) | yes |
| `goldNegative` | Gold negative next turn | `goldBalance` projects a negative treasury | yes |
| `deficitDisband` | "A unit will be disbanded in N turns" (cities.md section 7) | `deficitTurns >= 1` and `goldBalance` projects a negative treasury; `N = max(1, DEFICIT_DISBAND_TURNS − deficitTurns)` (CITY-770, CITY-780) | yes |
| `dealGoldShort` | "Your deal payments exceed your treasury: a payment will fall short" | the gold per turn the human gives under running deals, summed, exceeds its treasury `Civ.gold` (deal payments are made in round step 3, before the gold step, from the treasury as the human leaves it, DIP-680); diplomacy.md's "the advisor warns a turn ahead" | yes |
| `builderIdle` | Builder idle | a Builder with charges and no order while a city works an unimproved resource tile | no |
| `unitInDanger` | Unit in danger | the visible enemy military units (of civilizations at war with the human, barbarians and Free Cities included) for which `reachable(enemy)` (UNIT-230; enemies hold their full movement during the human's turn, UNIT-250) contains a tile from which they could attack the unit (melee and naval melee: a tile adjacent to it; ranged, siege and naval ranged: a tile within their range of it), with the sum of their roll-100 `predict` damage against the unit (each attack evaluated from the enemy's current tile, UNIT-560) at least the unit's HP | yes |
| `strategicShortage` | Strategic shortage | any strategic resource short of slots (units-combat.md) | yes |
| `loyaltyWavering` | Loyalty wavering | a city's level is lower than the level of `value − lastDelta` (loyalty.md section 7) | yes |
| `techBehind` | Behind in technology | from turn `ADVISOR_TECH_BEHIND_FROM_TURN`, a met civilization knows at least `ADVISOR_TECH_BEHIND_COUNT` more techs | no |
| `eraNearThreshold` | ERA-630: `ERA_WARN_DARK` or `ERA_WARN_GOLDEN` (eras-ages.md 3.5) | at `TurnStarted` only (and once on a new game or load), while a world-era countdown runs: `score < darkBelow` (the Dark text, shown alone when both hold) or `0 < goldenAt − score <= ERA_WARN_MARGIN` (the Golden or Heroic text) | yes |

### 3.9 Blockers on the end-turn button (Table 3.11b order)

| Blocker | Hard | Text | Jump |
|---|---|---|---|
| `captureChoice` | yes | "Decide the fate of {city}" | capture dialog |
| `villageReward` | yes | "Choose a village reward" | village dialog |
| `freeCityOffer` | yes | "Answer {city}" | Free City dialog |
| `dedication` | yes | "Choose dedications" | dedication picker |
| `chooseResearch` | no | "Choose research" | `techTree` |
| `chooseProduction` | no | "Choose production: {city}", or "Choose production ({n})" | `city` Production of the lowest-ID city with an empty queue |
| `pantheon` | no | "Choose a pantheon" | `pantheon` |
| `foundReligion` | no | "Found a religion" | `foundReligion` |
| `proposal` | no | "Answer {leader}" | `proposal` |
| `unitsNeedOrders` | no | "Unit needs orders", or "Units need orders ({n})" | lowest-ID unit (UI-780) |

### 3.10 Lenses

| Key | Lens | Contents | Legend |
|---|---|---|---|
| 1 | Settler | `foundingPreview` per explored land tile: invalid hatched bad (reason on hover); valid by fresh water (good), coast (medium), neither (no tint); `siteValue` and the `foundingLoyalty` band on hover | ramp and patterns |
| 2 | Adjacency | on each owned tile within radius 3 of an own city, the highest `adjacency` among the district types the human can place there, as a number with that type's glyph; a type selector restricts it to one type | numbers, glyphs |
| 3 | Resources | every visible resource with class ring; check mark when an owned source | class rings |
| 4 | Builder | own tiles where an available improvement can be built, with its glyph; unimproved resources highlighted; pillaged improvements marked | glyphs |
| 5 | Borders | territory of every met owner in owner colour at 35% with emblem pattern; city-states in type colour | owners |
| 6 | Trade | known route paths in owner colour; own trading posts; the selected Trader's range | owners |
| 7 | Religion | UI-810 | symbols |
| 8 | Loyalty | UI-810 | levels, bands, widths |
| Y | Yields (toggle, combines with any lens) | yield icons on every explored tile | yield glyphs |
| Q, G | Resource icons (default on), grid | resource badges; hex outlines | none |

### 3.11 Default keymap

| Key | Action | Key | Action |
|---|---|---|---|
| Enter | end-turn button action | Shift+Enter | force end (UI-760) |
| `.` / `,` | next / previous unit needing orders (`mapControls`) | Tab / Shift+Tab | cycle units, then cities (map); focus (screens) |
| Esc | back (UI-090) | Ctrl+Z | undo last move |
| T / C | tech tree / policies | L / O | religion / great people |
| F1 / F2 | diplomacy / city-states | F3 / F4 | reports / trade |
| F7 / F8 | notification log / victory | F9 / `/` | Civilopedia / eras |
| F5 / F6 | quicksave / quickload (game menu) | Shift+H | hide interface (`mapControls`) |
| 1 to 8, 0 | lenses, clear lens | Y, Q, G | yields, resource icons, grid |
| Backslash | strategic view | Home / End | centre on capital / selection (`mapControls`) |
| Arrows, W A S D | pan (ARCH-820; no button, UI-860) | `=` / `-` | zoom in / out (`mapControls`) |
| K | keyboard cursor (`mapControls`) | `[` / `]` | previous / next city (city screen) |
| M R B P F V H E U, Shift+U, Space, Backspace, Delete | unit actions (table 3.3) | 1 to 6 | city screen tabs while it is open |

### 3.12 Mouse controls

| Input | Effect |
|---|---|
| Left click | select (UI-250); in a map mode apply it |
| Right click | move, swap or attack with the selected unit (UI-320; lenses do not intercept it, UI-790); cancel a map mode; dismiss a notification; force end on the end-turn button; remove a queued tech |
| Left or middle drag | pan after `DRAG_THRESHOLD_PX` |
| Wheel | zoom about the cursor (ARCH-820) |
| Hover | tile tooltip, path preview or combat preview |
| Shift+click on a number or name | Civilopedia |
| Shift+click / Ctrl+click (Cmd+click on macOS) on a chooser row | append / insert first (UI-470) |
| Double click own city with units | city screen |
| Minimap click / drag | centre / pan |

### 3.13 Colour roles and colour-blind modes

State colours are art-audio.md's ART-060 tokens; this table assigns their roles and paired markers only, and the values live in ART-060 (one value per token; the values this document needs are requested in section 6).

| Role | Token (ART-060) | Paired marker |
|---|---|---|
| gains, surplus | `--positive` | "+", up triangle |
| losses, deficits | `--negative` | "−", down triangle |
| warnings, unaffordable | `--warning` | exclamation glyph |
| queued, information | `--info` | "i" glyph or number badge |
| current, adoptable | `--active` | thick or pulsing outline |
| known, adopted | `--done` | check mark |
| culture victory | `--gold` | laurel glyph |

Lens ramps (lens tints are this document's; each colour is at least 3:1 on `--panel`, UI-940); patterns are good solid, medium dotted, bad diagonal hatch in every mode:

| Mode | Good | Medium | Bad | Token change |
|---|---|---|---|---|
| Off | #009E73 | #F0E442 | #D55E00 | none |
| Deuteranopia, Protanopia | #5AA0FF | #CCCCCC | #E69F00 | none (only the ramp changes) |
| Tritanopia | #009E73 | #CCCCCC | #D55E00 | `--info` takes its Tritanopia value (ART-060; #CC79A7 requested, section 6) |

Any mode other than Off also turns owner emblems on while `ownerEmblems` is Auto (ART-400).

### 3.14 Settings

| Tab | Key | Values | Default |
|---|---|---|---|
| Gameplay | `animSpeed` | 1, 2, 3, labelled "Normal (1x)", "Fast (2x)", "Fastest (3x)" (ART-750) | 1 |
| Gameplay | `quickMovement`, `quickCombat` | on, off | off |
| Gameplay | `aiMovesShown` | all visible, combat only, none | all visible |
| Gameplay | `autoCycleUnits`, `edgeScroll` | on, off | off |
| Gameplay | `confirmForceEnd`, `confirmDistrictPlacement`, `confirmPolicy` | on, off | on |
| Gameplay | `autosaveInterval` | every 1, 2, 5 or 10 turns (VIC-910) | `AUTOSAVE_INTERVAL_DEFAULT` (1) |
| Guidance | `lessons`; `advisor` | on, off; all, important, off | on (first launch); all |
| Guidance | `notif.<kind>` | popup, toast, log, off | by class (UI-700) |
| Display | `uiScale` | `UI_SCALE_OPTIONS` | 100 |
| Display | `textSize` | Normal, Large, Largest | Normal |
| Display | `colourBlind` | Off, Deuteranopia, Protanopia, Tritanopia | Off |
| Display | `ownerEmblems` | Auto, On, Off (ART-400) | Auto (on while `colourBlind` is not Off) |
| Display | `highContrast`; `reduceMotion` | on, off | off; from `prefers-reduced-motion` |
| Display | `tooltipDelayMs` | 0 to 1,000 in steps of 100 | 300 |
| Display | `yieldIcons`, `resourceIcons`, `grid` | on, off | off, on, off |
| Audio | `volMaster`, `volMusic`, `volSfx`, `volUi`, `volAmbience` (ART-870) | 0 to 100 in steps of 5 | 80, 60, 80, 70, 60 |
| Audio | `muteMaster`, `muteMusic`, `muteSfx`, `muteUi`, `muteAmbience` (ART-870) | on, off | off |
| Audio | `muteWhenHidden` (ART-910) | on, off | on |
| Controls | `keymap` | overrides of table 3.11 | none |

The `volAmbience` and `muteAmbience` controls are hidden while no row of art-audio.md table 3.8 uses the `ambience` bus (none does in version 1, ART-870). Settings also hold `lessonsSeen`, `advisorMuted` (table 3.8 IDs) and `lastSetup`; the "Don't ask again" choices are `confirmDistrictPlacement` and `confirmPolicy`.

### 3.15 Lessons

| ID | Trigger (human) | Teaches | Civilopedia |
|---|---|---|---|
| `start` | the first player phase of a game: Begin pressed (UI-150) or a load, while `meta.turn = 1` and the human owns no city (`createGame` sets turn 1 without emitting `TurnStarted`, VIC-270) | found the capital; the end-turn button | Getting started |
| `firstCity` | first own `CityFounded` | production and research choices | Cities and growth |
| `movement` | first own `MoveUnit` | movement points, terrain, path preview | Movement and terrain |
| `exploration` | first `TilesRevealed` with a village or natural wonder | exploration rewards | Barbarians and villages |
| `barbarians` | first barbarian unit visible | camps, defence, reward | Barbarians and villages |
| `combat` | first combat preview shown | odds, modifiers, retaliation | Combat |
| `healing` | first own unit below 100 HP after `CombatResolved` | healing | Combat |
| `diplomacy` | first `CivsMet` with the human | attitude, deals, war and peace | Diplomacy |
| `cityStates` | first `CityStateMet` | envoys, quests, suzerain | City-states |
| `builder` | first own Builder `UnitCreated` | charges, improvements, chopping | Production and purchase |
| `districts` | first district type unlocked | placement, adjacency, slots | Districts and adjacency |
| `housing` | first own city with growth state `capped` | housing and growth | Housing |
| `amenities` | first own city with surplus below 0 | luxuries, Entertainment Complex | Amenities |
| `resources` | first own `ImprovementBuilt` on a luxury or strategic resource | amenities; strategic slots | Production and purchase |
| `eureka` | first own `EurekaTriggered` | eurekas | Technology and eurekas |
| `policies` | first own `PolicyAffordable` | policy trees, culture victory | Culture and policies |
| `pantheon` | first own `PantheonAvailable` | faith, pantheons | Religion |
| `greatPeople` | first turn with great-person points above 0 | great people | Great people |
| `trade` | `tech.the_wheel` researched | trade routes and roads | Trade routes |
| `eras` | first own `MomentEarned` | ages | Eras and ages |
| `loyalty` | first own city with loyalty below 75 | loyalty | Loyalty |
| `captureMelee` | first enemy city brought to 0 HP by the human | capture needs a melee unit | Combat |
| `capture` | first own `CaptureChoiceRequired` | keep, raze, liberate | Victory and defeat |
| `embark` | `tech.shipbuilding` researched | embarking, naval danger | Naval play and embarking |
| `wonders` | first wonder unlocked | wonder races and warnings | Wonders |
| `victories` | `TurnStarted` turn 10 | the three victories and the victory screen | Victory and defeat |
| `war` | first `WarDeclared` involving the human | war weariness, grievances | Diplomacy |
| `religionSpread` | first `ReligionFounded` seen | spread and missionaries | Religion |
| `victoryThreat` | first `VictoryWarning` | stopping a rival victory | Victory and defeat |
| `idleUnit` | an own unit needed orders at `IDLE_UNIT_LESSON_TURNS` consecutive turn starts | sleep, fortify, auto-explore | Turns and orders |

### 3.16 Civilopedia sections

| Section | Entries |
|---|---|
| Concepts | 23 articles: Getting started; Turns and orders; Numbers and tooltips; Movement and terrain; Combat; Naval play and embarking; Cities and growth; Housing; Amenities; Production and purchase; Districts and adjacency; Wonders; Technology and eurekas; Culture and policies; Religion; Great people; Trade routes; City-states; Diplomacy; Loyalty; Eras and ages; Barbarians and villages; Victory and defeat |
| Terrain and features; Resources; Improvements | `ter.*`, `feat.*`; `res.*`; `imp.*` with tiles-improvements.md tables 3.7 and 3.8 |
| Units; Promotions | `unit.*` by class; `promo.*` by class |
| Districts; Buildings; Wonders; Projects; Natural wonders | `dist.*`; `bld.*` by district; `won.*`; `proj.*`; `nw.*` |
| Technologies; Policies; Beliefs | `tech.*` in column order then Future Tech; `ptree.*` with every `pol.*`; `bel.*`: pantheons, then founder, follower, worship, enhancer |
| Great people; Civilizations and leaders; City-states; Eras and dedications; Difficulty levels | `gp.*` with their `person.*` rosters; `civ.*` with `ldr.*`; `cs.*`; `era.*`, `ded.*`; `diff.*` (victory-flow.md table 3.4 row) |
| Lessons | the lessons seen so far |

### 3.17 Number formats (the `kind` prop of `<Num>`, UI-030)

| Kind | Applies to | Format | Examples (tenths → text) |
|---|---|---|---|
| rate | per-turn yields, adjacency, housing and amenity parts | one decimal if `v % 10 ≠ 0`; "+" prefix in top bar and chips | 77 → "7.7"; 80 → "8"; top bar 77 → "+7.7" |
| stock | treasury, faith, culture pool, food stored, progress | `floor(v / 10)` | 12345 → "1,234" |
| cost | costs, thresholds, prices | `ceil(v / 10)` | 652 → "66" |
| part | `Breakdown` lines and tooltip totals | signed, one decimal if fractional | −225 → "−22.5"; 652 → "65.2" |
| int | counts, HP, CS, XP, envoys, era score | integer | 7 → "7" |
| pct | percentages | signed integer "%" | 10 → "+10%" |
| move | `Q4` movement | whole part with ¼, ½, ¾ | 5 → "1¼"; 2 → "½"; 8 → "2" |
| turns | turns left | "now" at 0 (never for production, UI-460), "-" when null, else ICU plural | 3 → "3 turns" |

### 3.18 UI-owned i18n key prefixes

`UI_` (interface labels and tooltips), `NOTIF_` (one key per table 3.7 kind, with `_ONE` and grouped `_MANY` variants), `ADVISOR_`, `LESSON_`, `PEDIA_` (sections and concept articles), `SETTING_`, `KEY_` (action names), `LEADER_MSG_` (by event and personality).

### 3.19 Screenshot fixtures (testing-balance.md table 3.4)

Every fixture is a testing-balance.md table 3.4 state (TEST-210; `tests/fixtures/states/<name>.json`). "Existing" rows are already in table 3.4; "new" rows are recipes testing-balance.md adds (section 6). New recipes may use the recipe field `commands` (commands of seat 0, applied in order after `autoplayRounds` and `debugOps`; a refused command fails the build) and the debug ops `declareWar`, `propose`, `setVillageOffer` and `freeCityOffer` (architecture.md contract change, section 6). "Relied on" lists only what the screenshots of table 3.1 and the scenarios of section 9 need; everything else is whatever the recipe produces.

| Fixture | Status | Recipe | Relied on |
|---|---|---|---|
| `none` | — | no `fixture` parameter (TEST-860) | main menu, setup, options, saves, credits, Hall of Fame, Civilopedia |
| `ui-start` | new | seed `"ui-start"`, `mapsize.medium`, `maptype.continents`, 4 majors, seat 0 human `civ.korea`, 0 rounds | turn 1; Korea's starting units; no city; lesson `start` pending (settings `lessonsSeen` empty in the test browser) |
| `early-medium-4` | existing | — | AI seats; read-only map screenshots of testing-balance.md table 3.10 |
| `ui-early` | new | as `early-medium-4` with seat 0 human (autoplayed while generated, like `ui-city`); debug op `spawnUnit` adds a seat-0 Warrior, Builder or Settler next to its capital when autoplay left none | seat-0 Warrior, Builder and Settler; a city that can place a district and buy a tile; a pantheon affordable or not (the dialog shows either state) |
| `mid-large-4` | existing | — | AI-seat mid game; the read-only screens of testing-balance.md table 3.10 |
| `ui-city` | existing | as `mid-large-4` with seat 0 human; testing-balance.md adds debug op `spawnUnit` of a seat-0 `unit.trader` in its capital (section 6) | seat-0 cities with every city-screen tab populated; a Trader for the route picker |
| `ui-diplomacy` | existing | as `ui-city` with one pending AI deal proposal (debug op `propose`) | a met AI with a pending deal proposal |
| `ui-war` | existing | testing-balance.md's recipe; it adds (section 6) a seat-0 melee unit adjacent to a civ-1 military unit and a seat-0 ranged unit within range of a civ-1 city with walls, by `spawnUnit` | war with civ 1; melee and city combat previews; events after `__game.endTurn(1)` |
| `ui-capture` | new | as `ui-war`, plus `spawnUnit` of seat-0 siege and melee units adjacent to a civ-1 city and commands `RangedAttack` until that city has 0 HP, then `MeleeAttack` into it | a pending `captureChoice` (Liberate is shown disabled with its CITY-840 reason when the city was founded by civ 1) |
| `ui-blockers` | new | seed `"ui-blockers"`, `mapsize.small`, `maptype.continents`, seat 0 human `civ.korea`, seat 1 `civ.rome`, 60 rounds; debug ops `meet` (civ 1), `setFaith` with the command `FoundPantheon` when seat 0 has no pantheon, `setVillageOffer` (seat 0, two options, one a gold reward), `propose` (civ 1 to seat 0, a deal); commands `SetResearch {queue: []}`, `SetQueue {items: []}` for two seat-0 cities, and `SetUnitOrder sleep` for every seat-0 unit needing orders but three | exactly these blockers: `villageReward` (offer with a gold reward), `chooseResearch`, `chooseProduction` (2 cities), `proposal` (Trajan, a deal), `unitsNeedOrders` (3); pantheon already founded; no other blocker |
| `ui-era` | new | seed `"ui-era"`, `mapsize.medium`, `maptype.continents`, 3 majors, seat 0 human; `autoplayRounds` = the first round whose `processRound` emits `WorldEraStarted` (the recipe stores the number) | seat 0 with `dedicationChoice > 0` |
| `ui-victory` | existing | — | late game; a rival close to a science victory; seat-0 tech tree late |
| `ui-freecity` | new | as `ui-victory`, plus debug op `freeCityOffer` (a city of civ 2 becomes a Free City offering itself to seat 0) | a pending `freeCityOffer` |
| `ui-ended` | existing | — | `phase = 'ended'`; history records for graphs and replay |

## 4. Constants

Presentation constants: they never affect rules, AI or determinism, so they live in `src/client/state/constants.ts` with the client constants of architecture.md section 4, not in `data/rules`.

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `UI_MIN_EFFECTIVE_WIDTH` / `UI_MIN_EFFECTIVE_HEIGHT` | 1024 / 600 | CSS px | 960 to 1100 / 540 to 640 | design; ruling D8 |
| `UI_SCALE_OPTIONS` | 75, 85, 100, 115, 130, 150 | % | inside 75 to 150 | ruling D8 |
| `TEXT_SIZE_PX` | 14 / 16 / 18 | px | ±2 | `research/engine-art.md` 3.8 |
| `TOAST_MS` | 4000 | ms | 2000 to 8000 | `_check-completeness.md` G8 |
| `NOTIF_STACK_MAX` | 6 | cards | 4 to 8 | design |
| `NOTIF_LOG_TURNS` | 20 | turns | = `LOG_KEEP_TURNS` | G8 |
| `TURN_SUMMARY_GROUP_MAX` | 5 | rows per group | 3 to 10 | design |
| `LESSONS_PER_TURN_MAX` | 1 | lessons | 1 to 2 | G9 |
| `LESSON_WORDS_MAX` | 60 | words per step | 40 to 80 | G9 |
| `IDLE_UNIT_LESSON_TURNS` | 3 | turns | 2 to 5 | G9 |
| `ADVISOR_TECH_BEHIND_FROM_TURN` | 60 | turn | 40 to 80 | G8 (0.3 x 200) |
| `ADVISOR_TECH_BEHIND_COUNT` | 3 | techs | 2 to 5 | G8 |
| `BANNER_REVOLT_SHOW_TURNS` | 10 | turns | 5 to 15 | design |
| `ALERT_ATTACK_RADIUS` | 2 | tiles | 1 to 3 | G8 |
| `DEAL_ENDING_WARN_TURNS` | 1 | turns | 1 to 3 | G8 |
| `DRAG_THRESHOLD_PX` | 5 | CSS px | 3 to 8 | design |
| `TOOLTIP_BRIDGE_MS` | 300 | ms | 200 to 500 | design |
| `TOOLTIP_MAX_WIDTH_PX` | 360 | CSS px | 300 to 420 | design |
| `CAMERA_GLIDE_MS` | 250 | ms | 0 to 400 | design |
| `BANNER_ZOOM_FULL` | 0.6 | zoom | 0.5 to 0.7 | `DEFAULT_ZOOM` |
| `MINIMAP_W` / `MINIMAP_H` | 256 / 160 | CSS px | 200 to 320 / 120 to 200 | design |
| `VICTORY_BANNER_MS` | 6000 | ms | 3000 to 10000 | design |
| `REPLAY_SPEEDS` | 1, 2, 4 | turns per second | fixed | G4 |
| `LENS_ARROW_PX` | 2, 4, 6, 8 | CSS px | 1 to 10 | design |
| `LOYALTY_ARROW_BUCKETS` | 10, 30, 60 | whole loyalty pressure | ±50% | design (section 11) |
| `RELIGION_ARROW_BUCKETS` | 10, 25, 50 | pressure per turn | ±50% | design (section 11) |
| `PSEUDO_LOCALE_EXPANSION_PCT` | 35 | % | fixed | G10 |
| `CIVILOPEDIA_HISTORY` | 50 | entries | 20 to 100 | design |

Read from architecture.md section 4: `TOOLTIP_DELAY_MS`, `MAX_QUEUE_ITEMS`, `AUTOSAVE_SLOTS`, `STRATEGIC_ZOOM`, `DEFAULT_ZOOM`, `AI_ANIM_SPEED`, `CITY_NAME_MAX`, `LOG_KEEP_TURNS`, `SETTINGS_KEY`. Read from victory-flow.md section 4 (host constants): `HALL_OF_FAME_MAX`, `RESUME_EVENTS`, `AUTOSAVE_INTERVAL_DEFAULT`. Read from other documents: `NOTIFY_SOUND_GAP_MS` (art-audio.md), `G_PROMISE_BROKEN`, `G_PROMISE_REFUSED`, `PROMISE_TURNS`, `TREATY_MIN_TURNS` (diplomacy.md), `DEFICIT_DISBAND_TURNS` (cities.md), `ERA_WARN_MARGIN` (eras-ages.md), `LOYALTY_WARN_TURNS` (loyalty.md), `VILLAGE_OPTIONS` (world.md), `DIST_PLACE_RADIUS` (districts-buildings-wonders.md), `CS_ENVOY_COST` (city-states.md).

## 5. Edge cases

| Situation | Outcome |
|---|---|
| Several cities have empty queues | "Choose production (3)"; the jump goes to the lowest-ID one, then the next |
| A proposal arrives while the deal screen with that civilization is open | It opens minimised; the player's draft stays |
| The human force-ends with a proposal pending | It expires (ARCH-410); the next summary says so |
| The window shrinks below the scale's minimum | UI-120; Options shows "Reduced for this window" next to the stored value |
| More than 60 cities on screen | The 60 nearest the viewport centre get banners |
| The tree is complete / every policy adopted | The chip shows Future Tech and its count / "30 / 30 adopted" with the Utopia status |
| Unmet majors, including none met yet | Unmet majors appear as "Unmet civilization" rows with their numbers on the victory screen (VIC-670); a warning about one names "An unmet civilization" and badges its row; with no major met, diplomacy shows "You have not met another civilization" |
| The game ends with screens or modals open | All close; the victory banner opens |
| The human is eliminated during the AI phase | "Defeat"; the end screen offers "Load a save", "Main menu" and "New game" only (`ContinueAfterVictory` is not valid) |
| A save with `phase = 'ended'` is loaded | `endGame` opens (UI-150, VIC-930); Welcome back is not shown |
| A standing move at turn end discovers a natural wonder | Its card opens at the start of the next human turn in UI-775's place (5) |
| The buy-and-place dialog's `PurchaseTile` succeeds but `SetQueue` is refused | The tile stays bought; the reason is toasted; placement mode stays open (UI-490) |
| The human cancels a friendship while allied | DIP-580 ends both treaties on the same turn; the Cancel friendship label shows that turn, and Cancel alliance is then disabled with `ERR_DIP_ALREADY` |
| A numbered lens is chosen while a Settler is selected | The chosen lens replaces the settler lens and stays when the Settler is deselected (UI-790) |
| A side panel opens while notifications arrive | Cards enter the stack and the log unseen and appear when the panel closes; the end-turn button stays visible left of the panel (UI-180) |
| A placement tile turns invalid between hover and click | `SetQueue` is refused; the reason is toasted; the mode stays open |
| A levied or embarked unit is selected | Upgrade and Delete disabled with `ERR_CS_LEVIED_UNIT` (CS-730); Fortify disabled when embarked; embarked strength and sight shown |
| A migrated save has no history before some turn | Graphs and replay start at the first record: "History begins on turn N" |

## 6. Interactions

| Document | Read or affected |
|---|---|
| architecture.md | ARCH-500, ARCH-510, ARCH-660 to ARCH-710, ARCH-830 to ARCH-870, ARCH-980; Tables 3.9, 3.10, 3.11b, 3.14, 3.15. **Contract changes this document needs** (ARCH-170): (1) Table 3.9 takes diplomacy.md's `CancelTreaty {target, kind: 'friendship' \| 'defensivePact' \| 'alliance'}` in place of `CancelAlliance` (UI-630), and `ProposalTerms` `jointWar` gains `give: DealItem[]` (diplomacy.md 3.13; UI-640). (2) ARCH-830: `mapMode` becomes `normal \| move \| attack \| cityStrike \| encampmentStrike \| pillage \| swapUnits \| placement \| tilePurchase \| pin \| swapTile \| cursor`, and a separate `lens` signal holds the active lens (UI-790); Table 3.14 priority 4 reads "Map mode (targeting, placement, purchase, pin, swap, cursor; lenses are not map modes and consume no pointer events)". (3) ARCH-140: `AIHost.suggestLayout(state: GameState, city: CityId): Promise<{tile: TileIndex; kind: DistrictTypeId \| WonderId}[]>`, with `ToWorker {type: 'suggest', requestId, state, city}` and `FromWorker {type: 'suggested', requestId, pins}` (UI-440). (4) `DebugOp` gains `{kind: 'declareWar'; a: CivId; b: CivId}` (DIP-300 effects without gates), `{kind: 'propose'; from: CivId; to: CivId; terms: ProposalTerms}` (a pending `Proposal` from an AI to the human, as ARCH-410), `{kind: 'setVillageOffer'; civ: CivId; tile: TileIndex; unit: UnitId; options: VillageRewardId[]}` (sets `world.villageOffers[civ]`, WORLD-530) and `{kind: 'freeCityOffer'; city: CityId; to: CivId}` (transfers the city to the Free Cities civilization when it is not one, then LOY-620 with T = `to`), for table 3.19. (5) Table 3.10 consumer N on `UnitMoved`, `UnitOrderChanged`, `CampCreated`, `LevyStarted`, `LevyEnded` (table 3.7), besides the N that victory-flow.md (`SpaceComponentLost`) and diplomacy.md (`AttitudeModifierApplied`) already add; `UnitOrderChanged` gains `from: UnitOrder['kind'] \| 'none'` (`unitWoke`). (6) ARCH-670 keeps `AUTOSAVE_SLOTS` autosaves across all games at the `autosaveInterval` of VIC-910 (no keep-count setting) |
| diplomacy.md | attitude `Breakdown`, deal valuation and counter-offers (`dealValue`, `dealSuggest`), war consequences (`warPreview`), war score and peace tiers, promises and demands (UI-620 to UI-680). **Needs:** a selector `promiseBreaks(state, cmd): {asker: CivId; promise: PromiseKindId}[]` returning the human's active promises that `cmd` (`FoundCity`, `DeclareWar` or `SpreadReligion`) would break by table 3.10's break events, for UI-655 and the war preview (DIP-830's "The UI warns before a command that would break a promise") |
| districts-buildings-wonders.md | DIST-930 to DIST-960, DIST-770. **Needs:** DIST-930 gains an option `districtPlacements(city, type, {assumeOwned: boolean})` and `wonderPlacements(city, wonder, {assumeOwned: boolean})`: with `assumeOwned: true`, DIST-200 item 1 checks only the distance range on tiles that `PurchaseTile` accepts, and every later condition is tested as usual (UI-490's "Buy N gold") |
| victory-flow.md | setup data, difficulty, `victoryProgress` (VIC-670), score, `endGameSummary` (VIC-880), rank titles, Hall of Fame records, VIC-070 Restart, VIC-310 resume summary, VIC-910 autosave, VIC-930 load; constants `HALL_OF_FAME_MAX`, `RESUME_EVENTS`, `AUTOSAVE_INTERVAL_DEFAULT`. **Needs:** VIC-300 defers to UI-710 for the turn summary's scope (from the first standing move of the human's turn end), filter (table 3.7 kinds not at level off) and grouping (table 3.7 order) |
| technology.md, cities.md, units-combat.md, tiles-improvements.md, map.md | section 7 obligations (section 7 below); TECH-120, TECH-720; CITY-570 to CITY-720, CITY-770, CITY-780, CITY-830, CITY-840; UNIT-150, UNIT-230, UNIT-240, UNIT-250, UNIT-470, UNIT-560, UNIT-910, units-combat.md table 3.13. **Needs:** cities.md's `purchasePrice` and `tilePrice` (and city-states.md's `levyPrice`) return `T10` `Breakdown`s (whole gold x 10), as UI-030 reads them |
| culture-policies.md, religion.md, great-people.md, eras-ages.md, loyalty.md, trade.md, city-states.md | section 7 screens and notifications; POL-340, POL-560, POL-580, POL-820, ERA-620, ERA-630, ERA-730, GP-150, LOY-620, LOY-800 to LOY-830, CS-700 to CS-740. eras-ages.md 3.5's kinds `eraCountdown` (A), `eraLastTurn` (I), `rivalAge`, `rivalEraEntered`, `rivalFirst` (L) and the advisor row `eraNearThreshold` are now in tables 3.7 and 3.8 under its names. **Needs:** religion.md's `pressureBreakdown` parts `BD_REL_CITY` and `BD_REL_ROUTE` carry the source `CityId` in `params.city` (UI-810) |
| world.md, civilizations.md | village rewards and the offer dialog, the natural-wonder card (UI-985), rebels (WORLD-280); civilization cards, agendas, leader lines, the kinds `civEagleCaptives` and `civFreePolicy` (civilizations.md section 7, now in table 3.7) |
| ai.md | `planAutomation` (ARCH-510) and `planCity` (DIST-960) through the host (`AIHost.suggestLayout`) |
| art-audio.md | panel surfaces, fonts, glyphs, unit and banner art, event sounds and music; `ui.notify` with `NOTIFY_SOUND_GAP_MS`; ART-400 `ownerEmblems`, ART-750 `animSpeed`, ART-820 notification motion, ART-870 buses and their settings, ART-910 (applies while `muteWhenHidden` is on). Table 3.7's Sound and Urgent columns are the "sound" and "urgent" flags art-audio.md reads. **Needs:** ART-060 holds one value per token, with the tokens this document's roles use: `--negative #D55E00` (3.00:1 on `--panel`; #e03c31 is 2.69:1 and fails UI-940), `--warning #f99060` (5.08:1), `--info #56B4E9` (5.03:1) and its Tritanopia value #CC79A7 (3.79:1), `--active #F0E442` (8.78:1), `--done #009E73` (3.40:1) |
| testing-balance.md | **Needs:** (1) table 3.4 adds the recipes marked "new" in table 3.19 (`ui-start`, `ui-early`, `ui-capture`, `ui-blockers`, `ui-era`, `ui-freecity`) and the `ui-city` Trader and `ui-war` unit placements noted there; (2) TEST-210's recipe shape gains `commands: Command[]` (seat-0 commands applied after `autoplayRounds` and `debugOps`); (3) TEST-860's naming `<screen>-<state>-<720\|1080>.png` is the naming of table 3.1, whose list contains every screen screenshot of table 3.10 under the same name (its two map screenshots stay testing-balance.md's); (4) table 3.10's 1080-only rows are also taken at 720, since 1280 x 720 is the layout reference (UI-120); (5) TEST-860's nightly job also repeats the screenshots marked "a11y" in table 3.1 with the Deuteranopia mode and with high contrast; (6) TEST-850's `input.spec` applies UI-860's exemption list |
| content-registry.md | Civilopedia sections (REG-040 categories; covered and exempt categories in UI-910) and REG-050 names |

## 7. Player-facing information

This document is the player-facing specification. Its values are formatted by table 3.17 from the owning documents' `Breakdown`s; the only numbers it derives are the production turns (UI-460, UI-470), arrow buckets (UI-810), derived alerts (UI-730) and the advisor conditions of table 3.8 (`dealGoldShort`'s sum, `deficitDisband`'s N, `unitInDanger`'s damage sum). Each owning document's section 7 item is implemented by the rule named in the "Rules" column of table 3.1 for the screen that shows it.

## 8. AI hooks

The AI never reads or drives the interface. The interface reaches AI code only through the host: automated human units (`planAutomation`, ARCH-510) and "Suggest layout" (`planCity`, DIST-960, run in the worker by `AIHost.suggestLayout`, ghost pins until accepted). AI proposals and messages reach it only as events and pending `Proposal` records (ARCH-410). AI debug overlays appear only with `?debug=1` (ARCH section 7).

## 9. Test scenarios

1. **Formats (UI-030).** Given a civ science total of 77 tenths, the top bar shows "+7.7"; 80 shows "+8". A treasury of 12345 tenths shows "1,234". A tech with effective cost 652 tenths shows "66" on its card and "65.2" as the cost tooltip total. A unit with 5 of 8 quarter movement points shows "1¼ / 2".
2. **Tech path (UI-510).** Given the human knows only Pottery, clicking Currency sends `SetResearch {queue: [tech.sailing, tech.astrology, tech.writing, tech.currency]}`; right-clicking Writing then sends `SetResearch {queue: [tech.sailing, tech.astrology]}`.
3. **Production clicks (UI-470).** Given queue `[Monument, Warrior]` with 200 tenths of progress on Monument, clicking Settler sends `SetQueue {items: [Settler, Warrior]}` and `progress['building:bld.monument']` stays 200; Shift+clicking Builder gives `[Settler, Warrior, Builder]`; with 5 items, Shift+click and Ctrl+click (Cmd+click on macOS) are disabled with "Queue full (5 / 5)".
4. **Purchase (UI-460, UI-030, CITY-700).** Given a Library with effective cost 700 tenths, no progress and `cost.pct` 0, `purchasePrice` totals 2800 tenths (`floor(4 x 70 x 100 / 100)` = 280 whole gold) and the gold button shows "280"; with a treasury of 3000 tenths it sends `PurchaseItem {currency: 'gold'}`; with 2500 tenths it is disabled with "Not enough gold: 280 needed".
5. **End-turn precedence (UI-750, UI-760).** Given `ui-blockers`, the button reads "Choose a village reward" and Shift+Enter opens the village dialog and sends nothing. After `ChooseVillageReward {reward: <the offer's gold reward>}` the button reads "Choose research"; Shift+Enter lists "Choose research", "Choose production (2)", "Answer Trajan" and "Units need orders (3)"; "End turn anyway" sends `EndTurn {force: true}`, which succeeds.
6. **Grouping (UI-700).** Given three `CityGrew` events for three own cities in one round, the stack shows one card "3 cities grew" expanding to three rows, and the log has one entry.
7. **Levels and floors (UI-690, UI-700).** With `notif.warDeclaredOnYou = 'off'`, `WarDeclared {target: 0}` shows a toast for 4000 ms; with `notif.cityGrew = 'off'`, `CityGrew` produces no card and no log entry.
8. **Summary visibility (UI-710, UI-730).** Given war with civilization 1, a civilization-1 military `UnitMoved` ending 2 tiles from a human city with `seenBy: [1]` is not listed in the next summary; the same event with `seenBy: [0, 1]` is listed under "Enemy near your city" with jump-to its last path tile.
9. **Invasion alert (UI-730).** Given war with civilization 1 and a human city at tile 500, a civilization-1 military `UnitMoved` ending 2 tiles from tile 500 adds one "Enemy near your city" card; a second move of that unit in the same turn adds none; a civilization-1 Builder whose move ends 1 tile from tile 500 adds none; a military path ending 3 tiles away outside human territory adds none.
10. **Placement (UI-490).** Given valid Campus tiles 812, 760 and 905 with adjacency 25, 30 and 30 tenths, the labels read "2.5", "3" and "3" and the star is on 760; a tile adjacent to another city's centre shows `ERR_DIST_NEAR_OTHER_CITY`'s text on hover. An unowned tile 3 away that `PurchaseTile` accepts at `tilePrice` 600 tenths and for which `districtPlacements(city, dist.campus, {assumeOwned: true})` reports `valid` shows "Buy 60 gold"; Confirm sends `PurchaseTile`, then `SetQueue`.
11. **Combat preview (UI-330).** Given `predict` damage 37, 41, 45 at rolls 90, 100, 110 against a 100 HP defender, the preview reads "41 (37–45)" with no kill tag; against a 40 HP defender (37, 40, 40) it reads "40 (37–40)" with "May kill"; against 30 HP (30, 30, 30) it reads "30" with "Kills". `hash()` is unchanged after each hover.
12. **UI scale (UI-120).** In a 1280 x 720 window, 75, 85, 100 and 115% are enabled and 130 and 150% disabled with "Window too small for this scale"; at 1920 x 1080 all six are enabled.
13. **Arrow buckets (UI-810).** Loyalty-lens `LensArrow` amounts 90, 100, 450 and 600 tenths draw 2, 4, 6 and 8 px (compared with 100, 300 and 600 tenths); religion-lens pressures 8, 10, 25 and 50 draw 2, 4, 6 and 8 px.
14. **Lesson throttle (UI-890, UI-775).** With lessons on, `CivsMet` with the human and the first `CityStateMet` on one turn show `diplomacy` once the first-contact message is closed and queue `cityStates`; nothing shows during the AI phase or while a modal is open; after reload with `lessonsSeen` containing `diplomacy` it never shows again.
15. **Minimised proposal (UI-670).** In `ui-blockers`, after `ChooseVillageReward {reward: <the offer's gold reward>}`, "Later" on Trajan's proposal leaves a sticky card and the button text unchanged ("Choose research"); F1 opens diplomacy with the proposal still pending; after a forced end turn the next summary contains "Proposal from Trajan expired".
16. **Victory screen (UI-580).** Given a 4-major state built with `makeState` in which civilization 1 (Greece, met) has 18 policies, its civ era is Industrial, Athens has Utopia in production at 1200 of 4500 tenths with 9 turns left and its culture warning is issued, civilization 2 is unmet and civilization 3 was eliminated on turn 80: the screen has four rows ordered by score, ties by CivId; civilization 2's row reads "Unmet civilization" with its numbers and no capital holders; civilization 3's row is greyed with "Eliminated on turn 80"; Greece's culture cell reads "Policies 18 / 20", "Industrial era: yes", "Utopia: Athens 120 / 450, 9 turns" with the warning badge; the top-bar victory icon has the warning dot. With `victory.continued` true after a human science victory on turn 172, the banner reads "Decided: Korea, Science victory, turn 172".
17. **Lost subject (UI-100).** With the city screen open on city 41, `CityTransferred {city: 41, from: 0}` in the AI phase closes it at the start of the human's turn, clears the selection and toasts the captor. With the city screen open on a just-captured city 52 and its capture dialog on top (UI-390), `ResolveCapture` with the Raze option closes the dialog and the city screen at once, during the player phase, clears the selection and toasts the cause.
18. **Civilopedia coverage (UI-910).** Adding a `units.json` record without a Civilopedia entry fails the test; adding a `moments.json` record without one does not (exempt category); the shipped ruleset passes, with all 23 concept articles' placeholders resolved.
19. **Promise warning (UI-655).** Given the human's active `promise.no_settling` to Rome (Trajan) and a Settler 4 tiles from a Roman City Center (`SETTLE_NEAR_RANGE` 5), pressing B opens "This breaks your promise to Trajan: Do not settle near us. Grievance +40, attitude −10 'Broke a promise'" and sends nothing; "Break the promise" sends `FoundCity`; Cancel sends nothing. With the Settler 7 tiles from every Roman City Center, B sends `FoundCity` at once.
20. **Leader actions (UI-630).** Given Rome founded a city 4 tiles from a human City Center 3 turns ago, "Ask for a promise" lists "Do not settle near us" enabled and the other two kinds disabled with `ERR_DIP_NO_TRIGGER`'s text; clicking it sends `Propose {to: Rome, terms: {kind: 'promise', promise: 'promise.no_settling'}}`. Given a friendship with Rome since turn 60 and no other treaty, on turn 70 only "Cancel friendship" shows, labelled "ends on turn 80" (`max(70 + 5, 60 + 20)`), and it sends `CancelTreaty {target: Rome, kind: 'friendship'}`.
21. **Minimum viewport (UI-180, UI-185).** At an effective 1024 x 600 the notification stack has `floor((600 − 376) / 48) = 4` slots, so 6 cards show as 3 cards and "+3 more"; the combat preview is `min(560, 1024 − 632) = 392` px wide; with the city screen open the end-turn button spans x 320 to 576 and is visible, and the ribbon, notifications, lens bar and minimap are hidden; the top bar shows one "Strategic" item. At 1280 x 720 the stack has `min(6, 7) = 6` slots and the preview is 560 px wide.
22. **Lens and right click (UI-790, UI-090).** With a Settler selected (settler lens on), right click on a reachable tile sends `MoveUnit` and the lens stays on; Esc then clears the lens, and a second Esc clears the selection.
23. **Deal gold advisor (table 3.8).** Given running deals in which the human gives Rome 5 and Greece 3 gold per turn, `dealGoldShort` shows with a treasury of 70 tenths and does not with 80 tenths.
24. **Sounds (UI-690, table 3.7).** An own `LoyaltyWarning` shows an alert card that requests `ui.notify`; a `WarDeclared` targeting the human plays `sfx.bell_war` and requests no `ui.notify`, and its card pulses (Urgent); a `CityGrew` toast requests nothing.
25. **Turn-start order (UI-775).** Given, at the start of the human's turn, a `WorldEraStarted` with `dedicationChoice = 1`, a Free City offer to the human from round step 13 (LOY-620), a `Denounced` against the human from the AI phase and a pending proposal: the era transition opens first, then the dedication picker, then the Free City dialog, then the leader message, then the proposal; the turn summary is visible beneath from the start, and a queued lesson shows only after the proposal is answered or minimised.
26. **Production turns (UI-460, UI-470).** Given `P` = 50 tenths, a Monument (cost 480) with progress 400 and overflow 100 reads "1 turn", never "now"; with progress 0 and overflow 0 it reads 10 turns (`ceil(480 / 50)`). A queue of that Monument (progress 400, overflow 100) followed by a Warrior (cost 300, no progress, `P` 50) shows cumulative turns 1 and 7.
27. **Welcome back (UI-160).** After loading a save whose `state.log` holds 8 events with consumer N seen by the human, Welcome back lists the newest 5 (`RESUME_EVENTS`), newest first, with the current research and its turns, the city item completing soonest and one progress line per enabled victory.

## 10. Out of scope

- Touch, mobile and gamepad input; screen-reader play (`_check-completeness.md` G10; ARCH section 10).
- Multiplayer, lobby, chat, cloud saves, accounts, achievements, telemetry.
- Calendar years: the game shows turns only (`_check-completeness.md` Still missing 5).
- A scripted tutorial scenario (G9) and voiced advisors.
- Leader 3D scenes, voice lines, cinematics and wonder movies.
- Screens for cut systems: governors, governments and policy cards, civics tree, World Congress, espionage, tourism, climate, corporations, religious combat and victory, score victory (decisions.md; REG section 10).
- Lenses for absent systems: appeal (no appeal system; the adjacency lens replaces it), tourism, power, government, empire, continent, scout and barbarian.
- A map editor, a mod manager, in-game ruleset switching; languages other than English (ARCH-780 makes them possible).

## 11. Derivation

- **Screens:** `research/tech-arch.md` 3.10 and 3.11 and the CQUI features it cites as what Civ VI lacked (smart banners, unit actions not hidden, luxuries in the top bar, policy reminder, right-click end turn, trade screen with turns); notifications, advisors, lessons, Civilopedia, settings, accessibility, end screens and setup from `_check-completeness.md` G4, G5, G8 to G10, with rulings B5 (barbarian bonus shown from data) and A16 (warnings as floor alerts).
- **Keymap.** Civ VI bindings where they do not collide (T, C as the civics key reused for policies, L, O, F4, Enter, Space, B, F, E, M, Delete); Civ V's F7 notification log and F8 victory progress. ARCH-820 keeps WASD panning, so Civ VI's A for attack became R, tech-arch's ranged key, now one attack key for both kinds. The cursor keys Q E A D Z C sit around S like the six hex neighbours (G10 asked for hex keys). Shift+H avoids the browser's Ctrl+H history shortcut.
- **Production clicks** follow Civ VI (click sets current production); Ctrl+click adds insertion, Cmd+click on macOS because Safari (ruling D8) opens the context menu on Ctrl+click. Production turns use `max(1, ...)` because stored production completes the item in the next production step (CITY-620), never in the current turn.
- **Numbers.** Ruling D3 fixes whole numbers with one decimal for fractional yields and adjacency; costs round up and stocks down so a shown price is never below the real price and a shown treasury never above the real one.
- **UI scale floor.** Ruling D8 (1280 x 720, 75 to 150%); 1024 x 600 is the smallest effective viewport where the 440 px city panel still leaves a usable map.
- **Arrow buckets.** LOY-110 contributions are `population x (7 − d) x pct / 10` tenths: a size-10 city 1 tile away gives 60 loyalty pressure, a size-3 city 5 away gives 6, so 10, 30 and 60 split typical sources into four widths; religion.md section 7's pressures of 8, 32 and 40 per turn give 10, 25 and 50.
- **Colours.** Okabe–Ito (`research/engine-art.md` 3.5) with engine-art 3.8's teal for gains; deuteranopia and protanopia ramps replace red-green pairs with blue-orange, after the AoE II DE modes G10 cites. Okabe–Ito blue #0072B2 is only 2.24:1 on `--panel` #2a3a4c, so the ramp's "good" is the lighter #5AA0FF (4.37:1, 5.76:1 on `--bg`); art-audio.md's #e03c31 is 2.69:1, so `--negative` is requested as Okabe–Ito vermilion #D55E00 (3.00:1). Ratios are WCAG relative-luminance contrasts (scratch computation in `research/_work/spec/ui-ux/contrast.py`).
- **Autosave options:** G10 ("autosave every turn, keep 10"); the interval choices and default are VIC-910's, and the kept count is `AUTOSAVE_SLOTS` (10) across all games (ARCH-670), so no keep-count setting exists.
- **Notification sounds.** Alerts and blockers sound because they ask for action; info kinds stay silent because their important events (techs, districts, wonders, great people, eras) already have art-audio.md event sounds and a sound per info toast would recur every turn (tuning target: about 6 toasts per turn).
- **Turn summary scope.** It starts at the first standing move because ARCH-510 dispatches standing moves before `EndTurn`, and their results (a goto ending beside an enemy, a village) belong to "since your last turn".

## 12. Tuning notes

Playtest checkpoints (testing-balance.md) and the nightly screenshot job watch:

- **Prompts per peak turn:** at most 8 required decisions in the busiest turn and a median of 27 s of player time per turn at Medium with 3 opponents (`player-feedback.md` 3.3: 90 minutes over 200 turns). If exceeded, first move more notification kinds to log by default, then shorten `TOAST_MS`, then consider `autoCycleUnits` on by default.
- **Notification volume:** in autoplay games with the notification store attached to the human seat, a median of at most 6 toasts and 1 alert per turn after turn 100; a kind averaging more than 1 per turn moves from info to log.
- **Lesson pacing:** in a Learn to play game, every lesson whose trigger fired by turn 120 was shown by turn 120 (war, capture, `captureMelee` and `victoryThreat` may never fire in a peaceful game); if more than 3 are queued at any turn start, raise `LESSONS_PER_TURN_MAX` to 2.
- **Advisor noise:** a warning muted in more than half of playtests drops to not important.
- **Readability:** pseudo-locale and colour-blind screenshots stay clean; tooltip-delay complaints move `TOOLTIP_DELAY_MS` within 200 to 500.
