# Implementation status

**Current milestone:** M1 — Playable vertical slice verified; remaining M0/M1 acceptance gaps tracked below. **Implementation branch:** `devin/1796779147-m1-acceptance`.
**Implemented on branch, pending review:** [WP-001 scaffold](log/WP-001.md), [WP-002 repository guard and import checks](log/WP-002.md), [WP-003 deterministic core utilities](log/WP-003.md), [WP-004a shared state and invariants](log/WP-004a.md), [WP-004b system slices](log/WP-004b.md), [WP-005 engine composition](log/WP-005.md), and [WP-007 vertical-slice ruleset](log/WP-007.md).

| Milestone | State | Human gate |
|---|---|---|
| M0 | Command/event contracts ([WP-040](log/WP-040.md), [WP-041](log/WP-041.md)), [registry generation](log/WP-042.md), [engine composition](log/WP-005.md) and [schema-loader foundation](log/WP-006.md) on branch; production integrations pending | HC-0 setup pending, HC-1 review pending |
| M1 | Browser slice supports founding, land movement, fog, city production, research, worker AI and quicksave/load; full M1 remains open | PT-1, AR-1 pending |
| M2 | In progress; see the [package completion audit](M2-audit.md) | PT-2 pending |
| M3 | In progress; [city lifecycle contract](log/WP-100a.md), [capture, razing and liberation](log/WP-100.md), [city-state sites and natural wonders](log/WP-101.md), [district adjacency snapshot contract](log/WP-102a.md), [world-era timing](log/WP-102b.md), [historic moments](log/WP-102.md), and [ages and dedications](log/WP-103.md) with the [forecast](log/WP-127a.md), [AI choice](log/WP-124a.md), and [browser picker](log/WP-121a.md) | PT-3 pending |
| M4 | In progress; victory screens merged | PT-4, AR-2 pending |
| M5 | Not started | RC |

**M3 pantheons:** [Great Prophet constants](log/WP-114a.md), [faith and pantheons](log/WP-114.md), [AI choice](log/WP-124b.md), and [browser picker](log/WP-121b.md).

**M3 Great People:** [Point accumulation, offers, costs, and Prophet claims](log/WP-116.md).

**M3 religion:** [City followers and majority](log/WP-115a.md), [passive pressure](log/WP-115.md), [founding and enhancement](log/WP-131.md), [AI choice](log/WP-124d.md), [AI scoring constants](log/WP-124e.md), and [browser picker](log/WP-121c.md).

**M3 city-states:** [Production blocker and AI choice](log/WP-124f.md), [envoy effect contracts](log/WP-128a.md), [envoys and tier bonuses](log/WP-128.md), [suzerainty and levy contracts](log/WP-105a.md), and [suzerainty, quests and levies](log/WP-105.md).

**M3 diplomacy:** [Contact and public attitude](log/WP-106.md), [grievances and warmonger](log/WP-129.md), [unit expulsion prerequisite](log/WP-107b.md), [declarations and war lifecycle](log/WP-107.md).

**M3 proposals:** [Deals and gifts](log/WP-109.md) and [browser prompt and soft blocker](log/WP-120a.md).

**M3 loyalty:** [Pressure](log/WP-112.md), [round step and occupation](log/WP-130.md), [forecast contract](log/WP-113a.md), and [Free City revolt, join and prompt](log/WP-113.md).

**M4 victory screens:** [WP-158](log/WP-158.md) merged in [#60](https://github.com/dabestthebest/Gamedev/pull/60) (UI-580) and [#61](https://github.com/dabestthebest/Gamedev/pull/61) (UI-950). The standalone Main Menu and Load-tab route remain deferred-to-WP-030. The AI rush-purchase forecast fix also merged in [#59](https://github.com/dabestthebest/Gamedev/pull/59).

**Scope changes:** The combined WP-004 exceeded the line budget. It is superseded by [WP-004a: shared state and invariants](../workpackages/WP-004a-define-shared-state-and-invariants.md) and [WP-004b: system slices](../workpackages/WP-004b-define-system-slice-contracts.md). Rule ownership remains exclusive.

**Known implementation issues / failing gates:** HC-0 human setup is unrecorded. Remote CI and simulation are not verified. The production browser slice is verified separately below.

WP-041 owns the shared effect payload shapes needed by `EffectGranted` and the corresponding type-only import permission. [WP-043](log/WP-043.md) adds reusable effect and content checks, generated effect schema validation and a generated kind registry. Production yield providers are deferred-to-WP-034 and city-state providers deferred-to-WP-105. The strict full-roster completeness check cannot yet pass.

**WP-043 item-gate follow-up:** City queues, purchases, and production consult generated item gates. Trader gates landed in WP-065, worship building gates in WP-131, city-state gates in [WP-104](log/WP-104.md), and Missionary gates in [WP-132](log/WP-132.md).

**WP-007 scope adjustment:** Ship terrain, map setup, starting units, the City Center and its initial buildings, and the Ancient tech tree with English strings and a frozen fixture. The full content roster belongs to later packages. Deferred unlocks and the Warrior upgrade retain their catalog IDs; they are not playable records. Full record-reference validation for those targets and full-roster parity wait for the owning packages. Use the partial content checker for this slice.

**WP-008 scope adjustment:** [Fixture helpers](log/WP-008.md) cover frozen content, ASCII maps, units, invariant-backed dispatch, and canonical generation of the art calibration state. The PR-budget stateful property exercises legal commands from a turn-1 four-seat spectator setup and verifies exact save round-trip hashes. City and district fixture construction is deferred-to-WP-016 and deferred-to-WP-054; simulated recipe support is deferred-to-WP-125. Full TEST-280 coverage remains open.

[WP-009](log/WP-009.md) provides a transaction-backed round-step runner, version baseline, and checkpoint template. Production turn progression is now exercised through two deterministic spectator rounds. The full spectator host is deferred-to-WP-125 and save loading deferred-to-WP-029.

[WP-010](log/WP-010.md) and [WP-011](log/WP-011.md) provide map inputs, selectors and deterministic land, lakes, rivers and climate.

**WP-012 scope adjustment:** [Start/resource placement](log/WP-012.md) uses deterministic streams, land-share and expansion checks, start bias scoring and tile protection, and staged resource guarantees and fill rules. Civilization bias data is deferred-to-WP-150. Full resource catalog integration remains unverified.

**WP-032 scope adjustment:** [Normalize and retry](log/WP-032.md) checks terrain tolerances and budgets rejected land attempts independently of usable land maps. Food bonus selection prefers pairs reaching the food floor before taking a lower-yield fallback. The last resort supplements short candidate lists instead of replacing accepted candidates. Nightly tooling is deferred-to-WP-126. Exact full-pipeline retry and calibration scenarios are not verified.

**WP-013 scope adjustment:** [Visibility and exploration](log/WP-013.md) exposes the public selectors, supports conditional unit sight bonuses, and is wired into command settlement and unit creation. Setup is deferred-to-WP-020, movement integration deferred-to-WP-033, and camp-site legality deferred-to-WP-064. Production grant providers and other owners' conditions remain with their owning packages.

**WP-014 scope adjustment:** [Tile yields and movement costs](log/WP-014.md) implement read-time yield and step breakdowns. The brief's file list omitted the movement selector and API re-exports mandated by TILE-280/TILE-370; the implementation uses those canonical paths. Improvement actions and harvest are deferred-to-WP-056, City Center yields to WP-034, and embarkation/path rules to WP-033.

**M1 scope adjustments:** [WP-015](log/WP-015.md) supplies starting-unit placement; [WP-016](log/WP-016.md) wires founding and renaming and records unavailable later city actions explicitly in the system registry; [WP-033](log/WP-033.md) supplies land movement with per-step exploration. Each remains partial; the full acceptance gaps and later integrations are recorded in the package logs.

**M1 dependency adjustment:** [WP-034](log/WP-034.md) integrates citizen assignment and growth. The tested setup/forced-turn subset of [WP-020](log/WP-020.md) can run without WP-017, WP-019 or WP-035; only that subset was pulled forward for the browser loop. The full WP-020 brief still depends on all three. No human gates are signed off.

**M1 browser slice:** [WP-021](log/WP-021.md), [WP-025](log/WP-025.md) and [WP-026](log/WP-026.md) supply the controller, SVG board and HUD. The SVG slice is independent of the unfinished atlas path (WP-024 → WP-036 → WP-037); the production renderer still depends on it. Verified on production preview, seed 42: found Colony, moved the Scout, ended at Turn 2 with visible, fogged and unexplored tiles. Screenshot: `/home/ubuntu/gamedev-m1-playable-slice.png`.

**WP-025 camera follow-up:** The SVG board supports cursor-anchored wheel zoom, drag and keyboard pan, map-bound clamping, and visibility on unit selection. Zoom is relative to the fitted SVG view, not native Pixi world pixels. The Pixi layers, chunk attachment, sprite anchors and full ART-700 calibration remain open in WP-025/WP-038.

[WP-031](log/WP-031.md) also verifies five rounds against the worker AI and loads a quicksave after reloading the production page. Screenshot: `/home/ubuntu/gamedev-m1-five-turn-save-load.png`. PT-1 remains pending.

The longer WP-031 production smoke verifies a melee attack against a barbarian in a fixture match, ten rounds with worker AI, and reloading the Turn 11 quicksave. It does not verify city combat or a war against another major. Screenshot: `/home/ubuntu/gamedev-m1-ten-turn-combat-save-load.png`.

**WP-022 scope adjustment:** [Early AI](log/WP-022.md) scores explored land for existing Settlers and moves toward spaced, reserved targets while avoiding visible hostile units. Full site terms, additional Settler production gates, escort and fallback behavior, full research and production utility, and scout frontier pathing remain open. Later builder automation and war operations are deferred-to-WP-056 and deferred-to-WP-120 respectively.

**WP-023 scope adjustment:** [AI worker](log/WP-023.md) provides checked per-civ batches, transactional rejection, synchronous recovery and a per-turn AI memory command. The slice sends a validated ruleset over the worker boundary rather than loading raw JSON twice. Queued pins and T12 worker/CLI parity remain open.

**WP-029 scope adjustment:** [Persistence](log/WP-029.md) provides gzip saves, IndexedDB and memory stores, current-version restore with visibility cache reconstruction, round-hash replay and the one-step undo guard. Full schema migrations, content-reference checks and browser debug export remain open; browser menus and triggering autosaves are integrated in WP-030.

**WP-030 scope adjustment:** [Match menu](log/WP-030.md) provides seed and map type, named saves, a save browser, quicksave/load, empty-state messaging and the persistence warning. Remaining setup controls, loading stages, welcome-back screen and hard-blocker dialogs remain open.

**WP-027 scope adjustment:** [Combat preview](log/WP-027.md) supports currently legal unit attacks with preview, cancellation and confirmation. Full action inventory, blocker explanations, and extended preview UI remain open. Later strike targets depend on their rules packages.

**WP-028 scope adjustment:** [City and research controls](log/WP-028.md) include a city panel with yield breakdowns, renaming, citizen assignments and buildings, plus Ancient technology prerequisite-path queuing. Citizen and specialist editing, full tab layouts and blocker-jump precedence remain open.

**WP-036 scope adjustment:** [Asset tooling](log/WP-036.md) packs the original map frames deterministically and checks vendor pins and runtime software licences. Terrain remaps, icon rasterization, contact sheet and complete output/credit licence checks remain open. Audio binaries remain deferred-to-WP-164.

**WP-037 scope adjustment:** [Initial map atlas](log/WP-037.md) ships the source-frame page and credits for map art and fonts. The SVG slice reads the page for selected terrain types; full remapped terrain, glyphs, and credit-screen parity remain open.

**WP-038 scope adjustment:** [Geometry calibration](log/WP-038.md) measures the vendored PNGs and applies atlas trim/anchor metadata to the SVG board. `dirt_N` has its first opaque row at 306 rather than the land expectation of 290, matching the water offset; the source-specific measurement does not pass the original land-origin requirement. ART-710's fixture, zoom and overlay gate remains open; no protected baseline was updated.

**WP-019 scope adjustment:** [Ancient research](log/WP-019.md) adds queue validation, path and cost selectors, and round progression from a pre-growth science snapshot. The city yields hook and rules API wiring are required for integration; the browser research controls remain with WP-028.

**WP-017 scope adjustment:** [Production queues](log/WP-017.md) handles the current roster of land units and City Center buildings. Site, project, repair, wonder and full-effect behavior remain open; browser controls remain with WP-028.

**WP-018 scope adjustment:** [Land combat](log/WP-018.md) supports prediction and resolution against open-land military units. Full combat acceptance and presentation remain open.

**WP-035 scope adjustment:** [Unit healing and civilian capture](log/WP-035.md) are wired through UNIT-760 and the WP-020 engine helpers. City defence is integrated with WP-060; the combat-side city capture trigger and entry remain open. The city transfer transaction, population loss and keep/raze/liberate consequences belong to CITY-810–900 and are deferred-to-WP-100. The full WP-020 dependency is not closed.

**WP-050 scope adjustment:** [City borders](log/WP-050.md) now support ranked culture and growth claims, gold tile purchases, and city-to-city swaps. The claims request relocation at settlement; the actual movement relocation hook is still open under WP-033. Wonder and great-person claim consumers are wired; their event producers are deferred-to-WP-118 and deferred-to-WP-117. PT-2 remains pending.

**WP-051 scope adjustment:** [Specialists, housing and amenities](log/WP-051.md) add specialist assignment and locks, read housing from active buildings and improvements, and apply amenity levels and war weariness. Luxury allocation remains open until the resource-copy selector in WP-057; Unrest rebel spawning is deferred-to-WP-076.

**WP-052 scope adjustment:** [Gold economy](log/WP-052.md) integrates the treasury and deficit loop, including science losses and unit disbanding. Gold from later systems follows their owning packages; the current balance includes all active city yield sources available in this slice.

**WP-053a scope adjustment:** [Ruleset manifest categories](log/WP-053a.md) owns the manifest registration, the registered tile constants, and affected generated and frozen outputs as a serial contract prerequisite to WP-053. ARCH-170 applies even to exact manifest paths in content packages.

**WP-056 scope adjustment:** [Builder improvements](log/WP-056.md) supports deterministic placement, scaling production and purchase costs, and initial and granted charges. Automation remains open under WP-070.

**WP-073:** [Feature removal and resource harvesting](log/WP-073.md) use the shipped rosters and city-side lump yield consumers. Fish harvest is covered with an already embarked Builder; live embarking remains with WP-058.

**WP-057:** [Resource stocks, roads and repairs](log/WP-057.md) adds source and copy selectors, central road writes, Builder and Legion roads, and improvement repair and pillage. Copy arithmetic is covered with provider fixtures; live deals and Zanzibar remain in M3. District and building pillage remain open under WP-074.

**WP-058:** [Embarkation and naval movement](log/WP-058.md) adds Builder and land-unit embarkation, port movement, Ocean tech gates and coastal City Center access for ships. WP-060 and WP-061 supply the narrow combat and tech prerequisites. WP-053e registers Great Person classes, WP-053 ships Galley, Quadrireme and Harbor, and WP-017 supports naval training and purchases.

**WP-053b scope adjustment:** [Projects and improvements registrations](log/WP-053b.md) owns both schema-backed source files, their manifest entries and regenerated fixtures, as a serial prerequisite to the remaining WP-053 content.

**WP-053c scope adjustment:** [Resource registration](log/WP-053c.md) ships the tile table 3.4 resource roster with its schema, manifest entry and regenerated fixtures. It follows WP-053's improvement roster and precedes resource-dependent Builder work.

**WP-053d scope adjustment:** [Feature registration](log/WP-053d.md) ships the tile table 3.2 feature roster with its schema, manifest entry and regenerated fixtures before WP-073.

**WP-053 scope adjustment:** [Empire ruleset data](log/WP-053.md) expands the exact shipped roster and frozen fixture together with the authorized WP-007 assertion update. The guard still requires the human `test-change-approved` label for the existing acceptance test. The full technology tree, road tier values, walls, Aqueduct, Entertainment Complex, Arena, Sewer, Zoo, Stadium and all eleven buildable improvements are transcribed. District projects still need district and great-person class records; the remaining roster and its schemas are open. City ownership transfer is deferred-to-WP-100; major declarations and peace are deferred-to-WP-107. PT-2 remains pending.

**WP-078 scope adjustment:** [Site clearing](log/WP-078.md) shares the tile mutation with the existing founding consumer. The district-site caller belongs to WP-054, and the wonder-site caller is deferred-to-WP-118.

**WP-054 scope adjustment:** [District construction](log/WP-054.md) integrates the shipped Entertainment Complex and Aqueduct with the shared city queue and production controls. Full-roster placement acceptance remains open, and the placement lens is deferred-to-WP-077.

**WP-072:** [District adjacency and active effects](log/WP-072.md) includes Shipyard adjacency-derived production, Great Person point sources and active specialist yields. The [M2 audit](M2-audit.md) records remaining later-owned consumers.

**WP-055 scope adjustment:** [Buildings and projects](log/WP-055.md) adds ordered building prerequisites, inactive construction and purchase checks, building grants and refunds, non-stacking area effects, and the district project queue and completion rules. The full building and project roster, additional building effects, and the great-person point consumer remain open.

**WP-060 scope adjustment:** [City defence](log/WP-060.md) supports wall HP, city and Encampment strikes, coastal combat, and Encampment damage and recovery. Pulled-forward WP-020, WP-033, WP-035 and WP-074 work closes the defeated Encampment entry case: hostile melee land units can enter or advance once the garrison is gone, capture civilians, and pillage the district and buildings without taking ownership. Standing Encampments still project movement ZOC. Ship movement and production still depend on WP-058; the Encampment roster/production and repair producers are not yet shipped. Combat-side city entry and capture (WP-035) still need the owner-transfer transaction, deferred-to-WP-100; major war declarations and peace are deferred-to-WP-107.

**WP-024 scope adjustment:** [Pinned art sources, manifest and theme](log/WP-024.md) supply the base inputs and themed SVG slice. Generated credits and licence validation are deferred-to-WP-036, atlas production deferred-to-WP-037, and audio source binaries deferred-to-WP-164. Full art-direction acceptance remains open.

**WP-165:** [Audio playback preflight](log/WP-165.md) found missing animation cues and unassigned browser integration paths. WP-164 assets and the WP-160 audio settings are present.

### Deferred: client UI/UX maintainability

The user approved all four behavior-preserving cleanup PRs **after the remaining game packages**. Do not start them during package delivery.

The read-only audit compared `6581c85` with the notices stack through `621e571`. The main risks were the 2,880-line app shell (including a 337-line keyboard effect and DOM-click screen routing), repeated modal/focus policy (`showModal()` in 26 files), raw state reads in Reports and board rendering, the 978-line notice classifier, and hard-coded visual values and DOM-dependent assertions.

| Order | PR (rough added + deleted LOC) | Verification |
|---|---|---|
| 1 | Screen actions and shortcut routing (450–650): share named actions between the HUD, jumps and shortcuts; preserve keyboard precedence. | WP-160 keyboard/options and WP-121 Reports and jump cases. Inspect cursor and jump destinations. |
| 2 | Dialog lifecycle (180–300): share native open/close and trigger restoration for Reports, Notification Log and Victory Progress. Preserve per-screen initial focus, shortcuts and busy guards. | Reports, WP-121 log and Victory Progress cases. Inspect open dialogs and focus after dismissal. |
| 3 | Viewer-scoped view models (350–550): extract Reports Units/Deals row projection and separate historical context and turn checks from notice classification. Preserve visibility, order, notice keys and text. Keep board fog projection and advisor combat changes out of this PR. | `check:fast`, notice unit tests, Reports and notice log/load cases. Inspect Deals and the loaded log. |
| 4 | Tokens and layout-safe assertions (180–280): centralize repeated dialog styling without changing values; replace the positional Reports assertion and isolate SVG camera measurement without weakening it. | Reports, WP-160 options and notice-jump cases. Compare normal and high-contrast views. |

Build production and e2e targets for each PR and inspect before/after captures at 1280×720 and 1024×600. Do not combine cleanup with gameplay changes or a restyle.

Update this file after each merge, checkpoint or blocking escalation. Keep package status/PR in the catalog index, evidence in the [per-package log](log/README.md), and human checkpoint reports in `docs/playtest/<ID>.md`.
