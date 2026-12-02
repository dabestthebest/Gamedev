# Art direction, asset pipeline, animation and audio (ART)

How the game looks and sounds: the art direction of canonical ruling D5, hex geometry and sprite placement, the map element to sprite table, palette remapping, the glyph badge system, owner colours and emblems, vendoring with URLs and licences, the art build tool, credits and the licence check, the calibration test, animations with timings, the audio engine, the event-to-sound table, music and audio formats. Screen layouts, settings screens and notification kinds are `ui-ux.md`'s; render layers, the camera, the animation queue contract and `window.__game` are `architecture.md`'s (ARCH-790 to ARCH-880, Tables 3.13 and 3.15) and are cited, not restated. Content IDs come from `content-registry.md` (REG). This document creates no content IDs: the glyph keys of 3.6.11 use a slash (`yield/food`), and sound IDs (`ui.click`) use prefixes that REG-040 does not define.

## 1. Purpose and player experience

The map must read at a glance, every piece of content must have one recognisable symbol, animations must explain what happened without slowing a 200-turn game, and the music must carry the sense of history that players single out as Civilization's best feature.

| Player feedback (source) | Answer in this document |
|---|---|
| Civ VI hills are hard to see: "I can't tell if a hill is actually a hill" (CivFanatics art thread, `research/engine-art.md` 2) | Hills use raised kit models; hills under cities, districts and improvements keep a raised plinth (ART-230) |
| Units are "enormous, hulking ... tower over buildings"; districts "look like little playgrounds" (same thread) | Units are flat badges 72 px wide on a 184 px hex (ART-390); districts get a coloured ring and one medallion, not clutter (ART-250) |
| Hidden or unexplained information (`research/tech-arch.md` 2, PC Gamer "14 tiny things") | One glyph per content item (3.6), never colour alone (ART-030); every badge has a tooltip (`ui-ux.md`) |
| Unciv: "I love the game art but the UI is extremely clunky"; its 900 lines of per-icon credits (`research/engine-art.md` 1.3, 2) | One coherent style, one glyph library, generated credits (ART-020, ART-660) |
| Slog and waiting on AI turns ("resolve AI turns in about a second", `research/player-feedback.md`; ruling B12) | AI moves play at 2x, off-screen steps are instant, a per-phase animation budget, Esc or Space flushes, a speed setting (ART-750 to ART-810) |
| Civ VI's music "evolves alongside your cities, and it's one of its best features" (PC Gamer) | Era playlists that change as the player's era advances, a war playlist, stingers for milestones (ART-970) |
| Sound spam in long games | Voice limit, per-sound cooldown, an AI-phase combat cap, one sound per event (ART-880 to ART-940) |
| Colour-blind players (`ui-ux.md` accessibility) | Okabe–Ito based owner palette, owner emblems on borders and badges (ART-400, ART-450) |

## 2. Rules

### 2.1 Art direction

- **ART-010** The look is "low-poly diorama map, flat-glyph interface" (ruling D5). Map terrain, features, improvements, city centres, districts and wonders are Kenney Hexagon Kit 1.0 isometric `_N` renders (CC0). Everything the kit lacks (units, resources, techs, policies, beliefs, great people, leaders, yields) is a game-icons.net glyph on a badge (2.5). Interface panels are CSS only, with no bitmap frames. Fonts are Cinzel (headings) and Inter (body).
- **ART-020** One glyph library only: every glyph comes from `@iconify-json/game-icons` 1.2.4 (ARCH Table 2.1). No emoji, no other icon set, no hand-drawn or generated images.
- **ART-030** Readability rules: hills always show raised relief (a hill model or a plinth); units are always drawn above terrain (ARCH Table 3.13 layer 5); badges contain no text; colour is never the only cue (each owner, class and state also differs by glyph, shape or emblem).
- **ART-040** Era progression shows through glyph changes, city props (ART-240) and road styles (ART-260), not new terrain art.
- **ART-050** The fallback direction (Kenney Hexagon Pack, flat 120 x 140 hexes, layout size 69.28 x 70, `research/engine-art.md` 3.10) is used only if a planner ADR switches to it after ART-730 fails; this document does not specify it further.
- **ART-060** Interface theme tokens are CSS custom properties in `src/client/ui/theme.css`: `--bg #1b2633`, `--panel #2a3a4c`, `--text #e8eef2`, `--text-dim #9fb0bf`, `--positive #35dda4`, `--warning #f99060`, `--negative #e03c31`, `--gold #f2c14e`, `--font-heading "Cinzel"` (weight 600), `--font-body "Inter Variable"` at 14 px. `ui-ux.md` uses only these tokens for colour and type.

### 2.2 Hex geometry and sprite placement

- **ART-100** World units are native render pixels of the kit (ARCH-800). The pointy-top layout is `sizeX = HEX_SIZE_X = 184 / √3`, `sizeY = HEX_SIZE_Y = sizeX / 2`, origin at the centre of tile (col 0, row 0). Equivalently `tileToWorld(col, row) = (184 x col + 92 x (row & 1), 79.6735 x row)`. `art/manifest.json` stores `sizeX` and `sizeY`; `client/render/layout.ts` reads them.
- **ART-110** A tile's world point is the centre of its land top face. Every map frame is the window x in [160, 352), y in [176, 432) of the 512 x 512 render (192 x 256 px), with anchor (95.5, 167) px = (`SPRITE_ANCHOR_X`, `SPRITE_ANCHOR_Y`) = (0.4974, 0.6523). A frame is drawn with its anchor at the world point plus the placement's (dx, dy) and scale (table 3.3).
- **ART-120** Water renders use the same window and anchor, so a water surface lies `WATER_SURFACE_DY` = 16 px below land. The **surface point** of a tile, where units, badges, medallions and banners stand, is the world point plus (0, 16) on coast, ocean and lake tiles (with or without ice), plus (0, -`HILL_PLINTH_PX`) on a tile with a plinth (ART-230), and the world point otherwise.
- **ART-130** Draw order in the chunked layers: tiles by ascending row, then ascending column; within a tile: base slot, feature slot, top slot, then the tile's props in table 3.3 order. Chunk containers are attached by ascending chunk row, then chunk column. Picking ignores the surface offset (ARCH-800).
- **ART-140** The strategic view (below `STRATEGIC_ZOOM`, ARCH-810) draws each explored tile's top-face hexagon filled with its terrain colour (table 3.5): hills darken the fill by 18% and add two 3 px chevrons (#0b1118, alpha 40%); mountains are #7d8b8f with a filled #4d5a5e triangle; woods, rainforest, marsh, oasis and floodplains add their `map/` glyph (3.6.11) at 45% of the hex width in #1b2633; ice is #e8f4f8. Borders are 10 px wide; a city is a 70 px circle in its owner's primary colour with the owner emblem in the secondary colour; resources and improvements are not drawn. Fogged tiles are dimmed as ART-290. The minimap and the replay map use this renderer.

### 2.3 Map elements

- **ART-200** Each tile fills three slots from table 3.3: the **base** (terrain and relief), the **feature** and the **top** (improvement, city centre, district, wonder, natural wonder or map object). A slot with no matching row is empty; a row marked "replaces the base" leaves the base slot empty.
- **ART-210** The feature slot is empty whenever the top slot is occupied. The feature remains visible in the tile tooltip.
- **ART-220** A row marked "@terrain" uses the frame variant for the tile's base terrain: `@grassland`, `@plains`, `@desert` (also on floodplains), `@tundra` or `@snow` (table 3.2 terrain remaps).
- **ART-230** **Plinth.** On a tile with relief hills whose top slot is occupied, the base slot draws the flat base frame of the tile's terrain and the top slot and its props draw at dy = -`HILL_PLINTH_PX`, so the tile shows a slab 10 px taller than its neighbours.
- **ART-240** **City centres** (table 3.3) depend on population tier, capital status, the owner's era and walls. The frame changes when the animation queue plays the `CityGrew`, `CityTransferred`, `CapitalMoved`, `CivEraEntered`, `BuildingCompleted` (walls) or `TechResearched` (Urban Defenses) event that changes its inputs.
- **ART-250** **Districts.** A completed district draws its table 3.3 sprite, a ring in its district colour (table 3.5; 3 px on the top-face hexagon inset 8 px) and its medallion (3.4), both in the `markers` layer. A placed but unfinished district draws only the plinth or base, a dashed ring (`DASH_ON`, `DASH_OFF`) and the medallion at 50% alpha. Unique districts use the sprite and colour of the district they replace and their own glyph. A completed world wonder draws the gilded tower prop and its medallion; a placed, unfinished wonder draws only the base or plinth and the medallion at 50% alpha.
- **ART-260** **Roads** are drawn procedurally in the `ground` layer. A tile with a road or a City Center connects to each neighbour that also has one: with exactly two connections, a quadratic Bezier from one shared-edge midpoint to the other with the world point as control point; otherwise a straight segment from the world point to each shared-edge midpoint. The style (table 3.5) is the human's road tier (`tiles-improvements.md` TILE-330), because tiers belong to the moving civilization, not the tile.
- **ART-270** **Rivers** are drawn on the shared edge of the two tiles, between its two corners at land top-face height: a 10 px #3fa9c9 stroke under a 6 px #6fd3f0 stroke, constant width, ending at the corner where the river meets water.
- **ART-280** **Borders.** Every edge between a tile owned by X and a tile not owned by X gets, on X's side, a polyline `BORDER_WIDTH` wide in X's primary colour inset `BORDER_INSET` from the edge, outlined by 1 px #0b1118 at 60% alpha on both sides; it is dashed (`DASH_ON` on, `DASH_OFF` off) while the human has open borders into X. With owner emblems on (ART-400) a 14 px emblem glyph is drawn at the midpoint of every third border edge of X, counting edges in ascending `TileIndex`, then direction.
- **ART-290** **Fog** (`map.md` MAP-960, table 3.12): an unexplored tile draws nothing in any layer, so the black stage background (`FOG_UNEXPLORED_COLOUR` #000000) shows. A fogged tile draws its `seen` snapshot and, in the `fog` layer, its top face plus slab (the top-face hexagon with its three lower edges extruded down by `SLAB_PX`) in black at `FOG_DIM_ALPHA`. Parts of tall frames above the top face stay undimmed. Units are never drawn on fogged tiles.

### 2.4 Palette remapping

- **ART-300** A remap recolours a frame at build time. Each pixel with alpha above 0 is converted to HSL; it matches a key of table 3.2 when its hue, saturation and lightness all lie inside that key's ranges (bounds inclusive). The first key of the frame's remap list that matches is applied; unmatched pixels are unchanged; alpha is never changed.
- **ART-310** Applying key K with reference colour (rH, rS, rL) and target (tH, tS, tL): `H' = tH`, `S' = clamp(S x tS / rS, 0, 1)`, `L' = clamp(L + tL - rL, 0, 1)`, converted back to RGB with each channel rounded to the nearest integer (halves up). The reference colour therefore becomes exactly the target, and shading keeps its relative depth.
- **ART-320** The roof key applies to every kit frame (kit roofs are blue, which falsely suggests an owner colour). Every other remap is listed per frame in table 3.3.
- **ART-330** Remaps are unit-tested on colour arrays in Node, without images (section 9, scenarios 2 and 3).

### 2.5 Glyph badges

- **ART-350** Every content ID of the categories `unit`, `gp`, `dist`, `bld`, `won`, `res`, `imp`, `proj`, `abl`, `ded`, `tech`, `ptree`, `pol`, `bel`, `religion`, `civ`, `faction`, `ldr`, `nw` and `era` has a glyph in 3.6 or by these rules: `unit.great_*` uses its `gp` class glyph; `bld.meeting_house`, `bld.wat`, `bld.dar_e_mehr`, `bld.stupa` use their belief's glyph; `pol.<tree>_opener` uses its tree's glyph; `person.*` uses its class's glyph; `cs.*` uses `cstype/<type>`; `uclass.*` uses the glyph of its first unit in REG table 3.5; `abl.*_upgrade` uses the glyph of the improvement it upgrades; `promo.*` uses `promo/tier1`, `promo/tier2` or `promo/tier3` by its tier in `units-combat.md` (3 and above use tier 3); `moment.*` uses `stat/era_score`; `reward.*` uses `imp.tribal_village`'s glyph; `quest.*` uses `stat/envoy`. `ter.*` and `feat.*` are illustrated by their map frames, not glyphs. Any other ID uses `default` on its category's badge (REG-060). `art:check` fails if any registry ID of the listed categories has no glyph.
- **ART-360** A glyph name is valid only if it exists in exactly one author folder at the pinned game-icons commit (`vendor/game-icons/authors.json`). The 63 names that appear in two folders (for example `castle`, `coins`, `crown`, `sun`, `shield`) are rejected, because the iconify package keeps only one of them and its author could not be credited reliably.
- **ART-370** Within each subsection of 3.6 no glyph appears twice. The same glyph may appear in two subsections (their badge shapes differ).
- **ART-380** A badge is three sprites: shape fill, shape rim and glyph, each a white frame tinted at run time. The glyph is scaled to `GLYPH_FILL_PCT` of the badge width and centred (on the heater shield, at 45% of its height). Badge shapes, sizes and colours are table 3.4.
- **ART-390** **Unit badges.** A military unit's shield and a lone civilian's circle are centred at the surface point plus (0, `UNIT_BADGE_DY`). A civilian sharing a tile with a military unit is drawn at diameter `CIV_BADGE_SHARED_D`, centred at the surface point plus `CIV_SHARED_OFFSET`, under the shield. Below a military shield, an HP bar 60 x 7 px (fill #35dda4 above 66 HP, #f2c14e at 34 to 66, #e03c31 at 33 or less; track #0b1118) is always shown. Promotion pips (8 px #f2c14e dots, 4 px apart, centred on the shield's top edge) show `min(promotions, PROMO_PIPS_MAX)`. A 24 px order icon (circle #1b2633, white glyph from 3.6.11 `order/`) sits at the badge's top-right for fortify, sleep, alert, explore, build, goto, automation and active trade route. An embarked unit's rim becomes #3fa9c9 and shows `order/embarked` at the bottom-right. The selected unit gets an ellipse (radii 0.7 `sizeX`, 0.7 `sizeY`, 4 px #ffffff) under its badge, pulsing (ART-840).
- **ART-400** **Owner emblems.** Setting `ownerEmblems` (`auto`, `on`, `off`; default `auto`, which means on while the colour-blind setting of `ui-ux.md` is not off) adds a 24 px circle with the owner's emblem glyph (owner primary fill, secondary glyph) at each unit badge's top-left and the border emblems of ART-280.
- **ART-410** **Resource badges** stand at the surface point plus `RESOURCE_OFFSET` and are drawn only for resources visible to the human (`tiles-improvements.md`, reveal techs). The ring colour shows the class (table 3.5).
- **ART-420** **Medallions** stand at the surface point plus `MEDALLION_OFFSET`, clear of the unit badge's corner icons: district and wonder medallions on their tile, a natural wonder's on the first tile of its site only (`map.md` MAP-680 ordering).
- **ART-430** **Map markers**: barbarian camp and tribal village flags at the surface point plus `MEDALLION_OFFSET`; a pillaged improvement or district draws its sprite tinted #808080 plus `map/pillaged` (36 px, tint #e8742a) at `PILLAGE_OFFSET`.
- **ART-440** In the DOM, glyphs come from `public/assets/ui-icons.svg` (symbols `g-<key>`, shapes `b-<shape>`). The `<Badge key size>` component of `client/ui` composes shape and glyph with the colours of tables 3.4 and 3.5; `ui-ux.md` chooses sizes and places.

### 2.6 Colours and emblems

- **ART-450** Owner colours are `civilizations.md` table 3.8, indexed by `Civ.colour` (CIV-030). Entries 6 to 13 are kept as given (the retuning permission is not used). Badge fill and borders use the primary; badge rim, glyph and emblem use the secondary.
- **ART-460** Each major civilization and faction has an emblem glyph (3.6.10, IDs `civ.*` and `faction.*`); a city-state's emblem is its type glyph.
- **ART-470** District, era, policy tree, belief class, great-person class, resource class, yield and map stroke colours are table 3.5.

### 2.7 Vendoring, manifest and sources

- **ART-500** Third-party source files live under `vendor/` exactly as table 3.1 lists; nothing else is vendored. `vendor/music/` is listed in `.gitignore` (originals total several hundred MB); every other vendored file is committed.
- **ART-510** `tools/vendor-assets.ts` (run as `node tools/vendor-assets.ts [--pin]`) reads `art/sources.json`, downloads each entry whose `path` is missing from its `url`, and fails with `ERROR vendor: <path>: sha256 mismatch` unless the file's SHA-256 equals `sha256`. With `--pin` it writes the computed hash into entries whose `sha256` is `null`. kenney.nl answers scripts with HTTP 403, so Kenney files come from the CC0 mirror pinned in table 3.1; a human may instead copy files from the official zips to the same paths and pin them.
- **ART-520** `art/sources.json` is an array sorted by `path` of `{ path, url, title, author, licence, licenceUrl, origin, originAuthor, modified, sha256 }`: `licence` is an SPDX identifier; `origin` and `originAuthor` name the original work when the file came through Unciv (from Unciv's `docs/Credits.md` at the pinned commit); `modified` is null or a short description ("cropped, recoloured, packed into an atlas"; "converted to MP3, loudness normalised").
- **ART-530** `vendor/game-icons/` holds `license.txt` and `authors.json` = `{ names: { <glyph>: [<folder>, ...] }, folders: { <folder>: { display: <name>, licence: "CC-BY-3.0" | "CC0-1.0" } } }`, generated once by `vendor-assets.ts` from the recursive git tree and `license.txt` at the pinned commit (Viscious Speed and Zeromancer are CC0, every other folder CC BY 3.0). Glyph SVG bodies are read from `node_modules/@iconify-json/game-icons/icons.json` (viewBox 0 0 512 512).
- **ART-540** `art/manifest.json` (hand-edited, lane G) holds: `layout {sizeX, sizeY}`, `crop {x, y, w, h}`, `anchor {x, y}`, `remapKeys` (table 3.2 keys), `remaps` (named remap lists: terrain, feature and special remaps of table 3.2), `frames` (`{ id, src, remap: string[], terrainVariants: boolean }`, one per frame of table 3.3), `glyphs` (key to glyph name, every row of 3.6 plus the ART-350 rule results), `sounds` (table 3.8 rows) and `music` (table 3.11 rows).

### 2.8 Art build tool

- **ART-560** `npm run art` (`tools/build-art.ts`, ARCH Table 2.3) writes, from the manifest, sources, vendor files and the iconify package: `public/assets/atlas/map-<n>.png` and `.json` (every map frame); `public/assets/atlas/icons-<n>.png` and `.json` (white badge shapes `b/<shape>` and `b/<shape>_rim`, every glyph `g/<key>` rasterised white at `GLYPH_RASTER_PX`, outlined variants `go/<key>` with a 3 px #0b1118 outline for the `yield/`, `stat/` and `map/` keys, and the `fx/` frames); `public/assets/ui-icons.svg`; `src/generated/credits.json`; `CREDITS.md`; `art/contact-sheet.png`; `art/build-report.json` (frame count, pages, GPU bytes, warnings). It finishes in at most 60 s.
- **ART-570** Map frames: crop (ART-110), remap (ART-300), terrain variants, trim transparent borders, then pack. Atlases use maxrects-packer with 2048 x 2048 pages, padding `ATLAS_PADDING`, extrusion `ATLAS_EXTRUDE`, no rotation, input sorted by frame ID. The Pixi spritesheet JSON records each frame's trim (`spriteSourceSize`, `sourceSize` 192 x 256) and its anchor in source-size space.
- **ART-580** Output is deterministic: identical inputs give byte-identical JSON, SVG and Markdown (sorted keys, 2-space indent, LF) and PNGs with identical decoded RGBA, written by sharp with `compressionLevel 9`, `adaptiveFiltering false`, `palette false` and no metadata.
- **ART-590** `npm run art:check` rebuilds into a temporary directory and fails, with `ERROR art:<check>: <detail>`, if any output differs (PNGs compared by SHA-256 of decoded RGBA; the contact sheet is review-only and not compared), if ART-350, ART-360 or ART-370 is violated, if a frame's `src` is missing, or if atlas pages exceed `ATLAS_MAX_PAGES` (GPU estimate pages x 2048² x 4 B x 4/3 must stay within ARCH Table 3.16's 96 MB).
- **ART-600** The contact sheet shows every map frame in a 10-column grid of 200 x 290 px cells, each frame at 100% with its ID below it, for PR review (`.agents/skills/visual-check`).
- **ART-610** `client/boot` loads every atlas page before `__game.ready`; audio loads after the first user gesture (ART-860).

### 2.9 Credits and licence check

- **ART-640** Allowed licences: `CC0-1.0`, `CC-BY-3.0`, `CC-BY-4.0`, `OFL-1.1`, `MIT`, `Apache-2.0`. Any NC, ND or SA variant, any GPL, LGPL, AGPL or MPL licence, the Pixabay licence and any unknown licence are forbidden.
- **ART-650** `npm run licence:check` (`tools/licence-check.ts`) fails with `ERROR licence:<L>: <path>: <reason>` when: L1, a file under `vendor/` (except `vendor/music/`) has no `sources.json` entry or its SHA-256 differs; L2, an entry lacks a field or has a licence outside ART-640; L3, a file under `public/assets/` is not an output of `art/manifest.json` traceable to at least one entry or glyph; L4, a used glyph's folder has no licence in `authors.json`; L5, `credits.json` omits a CC BY author whose work ships or lists an author whose work does not; L6, a runtime dependency in `package-lock.json` has a licence outside ART-640.
- **ART-660** Credits content, in this order: **Music**: per track, `"<Title>" Kevin MacLeod (incompetech.com)` / `Licensed under Creative Commons: By Attribution 4.0 License` / `http://creativecommons.org/licenses/by/4.0/`. **Sound effects**: per CC BY file, `"<origin title>" by <originAuthor> (<origin>), <licence>[, changes were made], converted to MP3`; then "Kenney (kenney.nl), CC0" and the CC0 origin authors as courtesy. **Icons**: "Icons made by <display names of every folder whose glyphs ship, in case-insensitive code-point order> (game-icons.net), CC BY 3.0, recoloured and rasterised", with CC0 folders named separately. **Map art**: "Hexagon Kit by Kenney (kenney.nl), CC0". **Fonts**: "Cinzel by Natanael Gama" and "Inter by Rasmus Andersson", SIL Open Font License 1.1. **Software**: each runtime dependency with its licence.
- **ART-670** `src/generated/credits.json` is `{ version: 1, sections: [{ id, headingKey, lines: [{ text, licence, licenceUrl }] }] }`; `CREDITS.md` renders the same content. The credits screen, reached from the main menu (`ui-ux.md`), shows `credits.json` verbatim.

### 2.10 Calibration test

- **ART-700** `tests/unit/art/calibration.test.ts` measures the vendored `grass_N`, `sand_N`, `dirt_N`, `stone_N` and `water_N` renders with sharp (pixels with alpha of at least 128): centre x = (leftmost + rightmost opaque x) / 2; top vertex y0 = first opaque row; widest row = first row whose opaque span is at least 182 px. It fails unless, for each render, centre x is 255.5 ± `CALIBRATION_TOLERANCE_PX`, y0 + `HEX_SIZE_Y` - 176 is the anchor's 167 (land) or 183 (water) ± the tolerance, the widest row lies 26.6 ± the tolerance below y0, and the widest span is 184 ± the tolerance.
- **ART-710** `tests/e2e/art-calibration.spec.ts` opens `/?fixture=art-calibration&debug=1&noanim=1&noaudio=1` at 1280 x 720 and device pixel ratio 1, sets `__game.setSetting('debugHexOutlines', true)` and `__game.setCamera(3, 2, 1.0)`, and takes the screenshot `art-calibration.png` (ARCH-980 thresholds). The fixture (`tests/fixtures/states/art-calibration.json`, 7 x 5 tiles, all ocean except five flat probe tiles: grassland at (1, 1), plains at (3, 1), desert at (5, 1), tundra at (2, 3), snow at (4, 3), all visible) is probed at `p = __game.hexToScreen(t)` with `v = round(p.y - HEX_SIZE_Y)`: the pixel (p.x, v + 3) must match the tile's top colour (table 3.5 terrain fill, each channel within 24) and (p.x, v - 3) must not.
- **ART-720** With `debugHexOutlines` on, the `overlay` layer draws every tile's top-face hexagon at its world point as a 1 px #ff00ff line.
- **ART-730** No map-rendering work package after the renderer core may merge while ART-700 or ART-710 fails; two consecutive failed fixes go to the human checkpoint, which decides on ART-050.

### 2.11 Animation

- **ART-740** `client/anim` builds the steps of table 3.7 from played events, one builder file per event type in `src/client/anim/steps/` (ARCH Table 3.4). Durations are base milliseconds at speed 1.
- **ART-750** **Speed.** Setting `animSpeed` is 1, 2 or 3 (Normal, Fast, Fastest; default 1). Every duration is `floor(base / (animSpeed x f))`, with `f = AI_ANIM_SPEED` (ARCH constant, 2) for events played during the AI phase and `f = 1` otherwise.
- **ART-760** **Instant and reduced motion.** With `?noanim=1` every step takes 0 ms and no transient effect (damage number, ring, burst) is created. With setting `reduceMotion` (default: the browser's `prefers-reduced-motion: reduce`) moves teleport; lunges, shakes, projectiles, rings, bursts, pulses and slides are skipped; damage and yield numbers appear without moving for `DAMAGE_STATIC_MS`; fades are capped at `REDUCED_FADE_MAX_MS`.
- **ART-770** **Queue.** Steps play one after another in event `seq` order. Each step has a blocking duration (table 3.7) after which the next step starts; its non-blocking remainder (number floats, HP tweens, pulses) keeps playing in the `effects` layer. A step whose tiles are all outside the viewport when it starts takes 0 ms. Esc or Space completes every queued step at once (ARCH-840).
- **ART-780** **Movement.** A unit moving along `path` (n tiles including the start) spends `min(ANIM_MS_PER_TILE, floor(MOVE_STEP_MAX_MS / (n - 1)))` ms per tile, interpolating linearly between surface points (the water and plinth offsets interpolate too). An embarking or disembarking unit changes rim at the tile boundary. During the AI phase only path tiles visible to the human are animated: the badge fades in over `REVEAL_FADE_MS` at the first visible tile and out after the last.
- **ART-790** **Combat.** Melee: the attacker lunges `LUNGE_FRACTION_PCT` of the way to the defender over `LUNGE_OUT_MS` and returns over `LUNGE_BACK_MS`; impact is at the end of the lunge. Ranged, bombard, city and Encampment strikes: a projectile (`fx/arrow` for Archer, Crossbowman, Quadrireme and city or Encampment strikes before the Renaissance era; `fx/bullet` for Machine Gun; `fx/shot` for every other attacker) flies from the attacker's surface point to the target's over `PROJECTILE_MS`, on an arc of height `PROJECTILE_ARC_PCT` of the distance for `fx/arrow` and `fx/shot` from units of the Ancient to Medieval eras and straight otherwise; impact is on arrival. At impact: a white flash circle (radius 30 px, `IMPACT_FLASH_MS`), the defender shakes ±`SHAKE_PX` horizontally (3 cycles in `SHAKE_MS`; cities and districts do not shake), damage numbers "-N" in #e03c31 BitmapText rise `DAMAGE_FLOAT_PX` over `DAMAGE_FLOAT_MS` (fading in the last 300 ms) above each side that took damage, and HP bars and city HP tween over `HP_TWEEN_MS`. A killed unit fades and shrinks (alpha 1 to 0, scale 1 to 0.8) over `DEATH_FADE_MS`, starting `DEATH_DELAY_MS` after impact. A melee attacker's advance after a kill is the following `UnitMoved` step.
- **ART-800** **Founding and map changes.** `CityFounded`: a 6 px ring in the owner's primary colour expands from radius `FOUND_RING_R0` to `FOUND_RING_R1` over `FOUND_RING_MS` while fading out; the city frame fades in over `CITY_FADE_MS`; the new border edges pulse (alpha 0.3 to 1, twice) over `BORDER_PULSE_MS`. Other map steps are in table 3.7.
- **ART-810** **AI-phase budget.** During one AI phase, once the steps played have blocked for `AI_ANIM_BUDGET_MS` in total, every further step except combat takes 0 ms. The budget resets when the human's turn starts.
- **ART-820** **Notifications** (`ui-ux.md` places them and decides which kinds are urgent): a new notification slides in 24 px from the right while fading in over `NOTIFY_IN_MS`; a dismissed one fades over `NOTIFY_OUT_MS`; an urgent one pulses its outline `NOTIFY_URGENT_PULSES` times, `NOTIFY_PULSE_MS` each.
- **ART-830** **Cues.** For every event it receives, the `AnimationQueue` emits cues `{ seq, cue }` with `cue` in `start`, `impact` (combat only) and `end`; an event with no step, or a 0 ms step, emits all its cues when it is enqueued. The app root in `client/ui` passes this cue stream to the audio engine (`audio.attachCueSource`), so `client/audio` never imports `client/anim` (ARCH-090).
- **ART-840** Continuous effects outside the queue: the selection ellipse pulses alpha 0.6 to 1.0 with period `SELECT_PULSE_MS`; under reduced motion it is static at alpha 1.0.

### 2.12 Audio engine

- **ART-850** `client/audio` exports the interface `AudioEngine { resume(); play(id, opts?: { x?: number; onMap?: boolean }); setVolume(bus, v); setMuted(bus, m); setMusicContext(ctx); handleEvent(e); attachCueSource(src); dispose() }`, implemented by `WebAudioEngine`, `NullAudioEngine` (`?noaudio=1`, headless runs, ARCH-850) and `RecordingAudioEngine` (tests: records `{ id, bus, atMs }` and takes an injected random function).
- **ART-860** One `AudioContext` is created and resumed on the first `pointerdown` or `keydown` (autoplay policy). Before that, `play` calls are dropped, not queued. After resuming, every sound of table 3.8 is fetched and decoded into an `AudioBuffer` (about 1.2 MB of MP3).
- **ART-870** **Buses.** `master` connects to the destination; `music`, `sfx`, `ui` and `ambience` connect to `master`. A bus gain is `(v / 100)²` for its volume setting v (0 to 100), or 0 while muted. Settings and defaults: `volMaster` 80, `volMusic` 60, `volSfx` 80, `volUi` 70, `volAmbience` 60, `muteMaster`, `muteMusic`, `muteSfx`, `muteUi`, `muteAmbience` all false (persisted through host settings, ARCH-140). Version 1 ships no ambience sound (3.8 has none), so `ui-ux.md` hides the ambience control while no catalogue row uses that bus.
- **ART-880** **Voices.** At most `SFX_VOICES_MAX` sounds play at once on `sfx` and `ui` together. A new sound beyond the limit stops the oldest playing sound of the lowest priority below or equal to its own; if every playing sound has a higher priority, the new sound is dropped. A sound ID that started less than `SFX_COOLDOWN_MS` ago is not restarted. Rows marked "vary" play at `playbackRate = 1 + r x SFX_RATE_VARY_PCT / 100` with r uniform in [-1, 1]. Each sound plays at its `gainDb` (table 3.8).
- **ART-890** **Position.** A sound with a map tile is panned by `clamp((x - w/2) / (w/2), -1, 1) x PAN_MAX`, x being the tile's screen x and w the canvas width, and plays at `OFFSCREEN_GAIN_PCT` of its gain when the tile is outside the viewport.
- **ART-900** **AI phase.** During the AI phase at most `AI_COMBAT_SOUNDS_PER_SECOND` (ARCH constant, 3) combat sounds (table 3.9) start in any sliding 1,000 ms window; extra ones are dropped.
- **ART-910** **Hidden tab.** When `document.hidden` becomes true the master gain ramps to 0 over `HIDDEN_FADE_MS`, the music element pauses and no new sound starts; on return the gain ramps back and the music resumes.
- **ART-920** **Music element.** Music streams through one `HTMLAudioElement` (`preload="none"`) connected by a `MediaElementAudioSourceNode` to the `music` bus (ARCH-850). A track change fades the element out over `MUSIC_FADE_OUT_MS`, sets the new source, plays and fades in over `MUSIC_FADE_IN_MS`. Jingles and the wonder stinger are decoded buffers on the `music` bus; while one plays, the music element's gain ramps to `MUSIC_DUCK_PCT` over `DUCK_ATTACK_MS` and back over `DUCK_RELEASE_MS` after it ends.

### 2.13 Sounds and music

- **ART-930** The sound catalogue is table 3.8. Output files are `public/assets/audio/sfx/<id with "." replaced by "_">.mp3`.
- **ART-940** `handleEvent` plays the sound of the first matching row of table 3.10 for each event, at most one sound per event. "Seen" means the event's `seenBy` contains the human's CivId; rows marked "cue" wait for that event's cue (ART-830), others play when the controller delivers the event. Events of a civilization other than the human's play only where the row says so.
- **ART-950** The combat sound is chosen by the attacker (table 3.9).
- **ART-960** Interface sounds (table 3.10, last block) are triggered by `client/ui` and `client/input` directly, not by game events.
- **ART-970** **Music context**, re-evaluated when a track ends and on every trigger below: on the main menu, setup and loading screens, `menu` (looped); after `GameEnded`, the end track (played once, then silence; after `GameContinued` normal selection resumes); otherwise `war` while the human is at war with at least one living major civilization, else the playlist of the human's current era (eras-ages.md). An era change never interrupts a track: the next track comes from the new list. A `WarDeclared` that puts the human at war with a major switches to `war` at once (ART-920 fade); peace never interrupts a war track. Between tracks of a playlist there are `MUSIC_GAP_MS` of silence.
- **ART-980** **Order.** Each playlist plays from a shuffle bag: the tracks in random order (client randomness, not the game RNG); when the bag is empty it is refilled and reshuffled, and if its first track equals the last one played, the first two swap. A track that fails to load is skipped after `MUSIC_FAIL_SKIP_MS`; after `MUSIC_FAIL_MAX` consecutive failures music stops until the next trigger.
- **ART-990** **Formats.** All audio ships as MP3 (Ogg Vorbis is only partly supported in Safari before 18.4), encoded by `tools/transcode-audio.ts` (run as `node tools/transcode-audio.ts`; it calls ffmpeg, which only the machine running it needs) to table 3.12, from `vendor/` sources. Outputs are committed; CI never runs ffmpeg. Each file is loaded only when first needed (music on play).

## 3. Data tables

### 3.1 Vendored sources

All Kenney URLs start with `https://raw.githubusercontent.com/ETdoFresh/kenney.nl/45df48c4d45f8716216b1a9e22df0b69cd9f5932/` (a CC0 mirror; `K` below). Spaces in paths are encoded as `%20`.

| Group | `vendor/` path | Source | Files | Licence; credit |
|---|---|---|---|---|
| Hexagon Kit 1.0 | `kenney/hexagon-kit-1.0/` | `K` + `kenney_hexagonkit_1/` | `Isometric/*_N.png` (all 63), `License.txt` | CC0-1.0; Kenney |
| Interface Sounds | `kenney/interface-sounds/` | `K` + `kenney_interfacesounds/` | the `Audio/*.ogg` of table 3.8, `License.txt` | CC0-1.0; Kenney |
| UI Audio | `kenney/ui-audio/` | `K` + `kenney_uiaudio/` | as above | CC0-1.0; Kenney |
| Impact Sounds | `kenney/impact-sounds/` | `K` + `kenney_impactsounds/` | as above | CC0-1.0; Kenney |
| RPG Audio | `kenney/rpg-audio/` | `K` + `kenney_rpgaudio/` | as above | CC0-1.0; Kenney |
| Music Jingles | `kenney/music-jingles/` | `K` + `kenney_musicjingles/` | as above | CC0-1.0; Kenney |
| Unciv sounds | `unciv-sounds/` | `https://raw.githubusercontent.com/yairm210/Unciv/16d59d14034fcd66e6d7aaf2ba7703e8fd13a7bb/android/assets/sounds/` | the `*.mp3` of table 3.8 | per file (table 3.8), origins from `docs/Credits.md` at the same commit |
| game-icons | `game-icons/` | `https://raw.githubusercontent.com/game-icons/icons/82d948812bfe3f269ef8f731dcdb07b08160edc4/license.txt`; tree `https://api.github.com/repos/game-icons/icons/git/trees/82d948812bfe3f269ef8f731dcdb07b08160edc4?recursive=1` | `license.txt`, `authors.json` (ART-530) | CC-BY-3.0 (two folders CC0) |
| Glyph bodies | none (npm) | `@iconify-json/game-icons` 1.2.4 | `icons.json` | CC-BY-3.0 |
| Music | `music/` (git-ignored) | `https://incompetech.com/music/royalty-free/mp3-royaltyfree/<Title>.mp3` | the 31 tracks of table 3.11 (stinger included) | CC-BY-4.0; Kevin MacLeod |
| Fonts | none (npm) | `@fontsource/cinzel`, `@fontsource-variable/inter` 5.3.0 | packages | OFL-1.1 |

### 3.2 Remap keys and remaps

Keys (ART-300): ranges are hue in degrees, saturation and lightness in [0, 1].

| Key | Reference | Hue | Saturation | Lightness | Matches in the kit |
|---|---|---|---|---|---|
| `grass` | #38e9ad (159.7, 0.801, 0.567) | 140 to 176 | 0.45 to 1 | 0.10 to 0.62 | grass tops, foliage |
| `water` | #97ffff (180.0, 1.000, 0.796) | 160 to 181.9 | 0.50 to 1 | 0.62 to 1 | water surfaces |
| `stone` | #c2e5eb (188.8, 0.506, 0.841) | 182 to 200 | 0.12 to 1 | 0.45 to 1 | rocks, stone, castle walls |
| `sand` | #ffddae (34.8, 1.000, 0.841) | 25 to 45 | 0.60 to 1 | 0.70 to 1 | sand tops, farm fields |
| `roof` | #7296fe (224.6, 0.986, 0.722) | 205 to 240 | 0.30 to 1 | 0.20 to 0.85 | building roofs |

Remaps (key → target colour):

| Remap | Key → target | Remap | Key → target |
|---|---|---|---|
| `@grassland` | none | `@plains` | grass → #b8d96a |
| `@desert` | grass → #ffddae | `@tundra` | grass → #9fb8a8 |
| `@snow` | grass → #eef6f8 | `rainforest` | grass → #1f8a5a |
| `marsh` | grass → #6f9e6a | `floodplains` | sand → #d8d488 |
| `ocean` | water → #3fa9c9 | `lake` | water → #6fd3f0 |
| `ice` | water → #e8f4f8 | `sandstone` | stone → #f0d3a0 |
| `snowstone` | stone → #eef6f8 | `plantation` | sand → #6cc24a |
| `temple` | stone → #f4f1e8 | `industrial` | stone → #5d6168 |
| `gilded` | stone → #f2c14e | `oil` | stone → #3a3f45 |
| `barbarian` | stone → #6b2222 | `roof` (all frames) | roof → #c8553d |

### 3.3 Map element to frame

Renders are `Isometric/<name>_N.png` of the Hexagon Kit. "@terrain" builds five frame variants (ART-220). Props are `(render, remap, dx, dy, scale)`; dx and dy in world px from the world point (plus the plinth offset where ART-230 applies).

| Element | Slot | Render and remap | Props |
|---|---|---|---|
| Flat grassland / plains / desert / tundra / snow | base | `grass` / `grass` `@plains` / `sand` / `grass` `@tundra` / `grass` `@snow` | — |
| Hills on grassland / plains / tundra | base | `grass_hill` with `@grassland` / `@plains` / `@tundra` | — |
| Hills on desert / snow | base | `stone_hill` `sandstone` / `stone_hill` `snowstone` | — |
| Mountain (any terrain) | base | `stone_mountain` | — |
| Coast / ocean / lake | base | `water` / `water` `ocean` / `water` `lake` | — |
| Ice (feature on coast or ocean) | base | `water` `ice` (replaces the water base) | — |
| Woods, flat | feature | `grass_forest` @terrain (grassland, plains, tundra), replaces the flat base | — |
| Rainforest, flat | feature | `grass_forest` `rainforest`, replaces the flat base | — |
| Woods or rainforest on hills | feature | none (hills base stays) | (`unit_tree`, woods: @terrain / rainforest: `rainforest`, -30, +4, 0.8), (same, +28, +14, 0.8) |
| Marsh | feature | `grass` `marsh`, replaces the base | three `map/marsh` glyphs, 28 px, tint #2f4a28, at (-34, -6), (+30, -10), (0, +20) |
| Floodplains | feature | `sand` `floodplains`, replaces the base | — |
| Oasis | feature | none (desert base stays) | ellipse 30 x 14 px #6fd3f0 at (0, +2) drawn in code; (`unit_tree`, none, -30, -6, 0.7), (`unit_tree`, none, +32, -2, 0.7) |
| Farm / Mine / Pasture / Camp | top | `building_farm` / `building_mine` / `building_sheep` / `building_cabin`, each @terrain | — |
| Plantation | top | `building_farm` @terrain + `plantation` | — |
| Quarry / Lumber Mill | top | `stone_rocks` / `dirt_lumber` | — |
| Fishing Boats | top | none (water base stays) | (`unit_boat`, none, 0, 0, 1) |
| Oil Well / Offshore Platform | top | none (base stays) | (`unit_wallTower`, `oil`, 0, 0, 1) |
| Fort | top | none (base stays) | (`unit_wallTower`, none, 0, 0, 1) |
| City Center, population 1 to 4 / 5 to 9 / 10+ | top | `building_village` / `building_house` / `building_house`, each @terrain; capital: `building_castle` @terrain at every tier | tier 2: (`unit_house`, none, -46, +14, 0.75); tier 3: (`unit_houseLarge`, none, -46, +14, 0.75), non-capital also (`unit_tower`, none, +46, +8, 0.75) |
| City Center, owner era Industrial or Modern | top | as above | add (`unit_tower`, `industrial`, +50, -2, 0.7) |
| City Center with walls (any wall building or Urban Defenses) | top | as above | add (`unit_wallTower`, none, -62, +22, 0.6), (`unit_wallTower`, none, +62, +22, 0.6) |
| City-state city | top | as a City Center (never a capital) | as above |
| Campus / Seowon | top | none | (`unit_tower`, none, 0, -2, 1) |
| Holy Site | top | none | (`unit_tree` @terrain, -36, +8, 0.8), (`unit_tree` @terrain, +36, +8, 0.8), (`unit_tower`, `temple`, 0, -4, 0.9) |
| Theater Square / Acropolis | top | none | (`unit_houseLarge`, none, 0, 0, 1) |
| Entertainment Complex | top | none | (`unit_houseLarge`, none, -28, +4, 0.8), (`unit_tower`, none, +32, 0, 0.8) |
| Commercial Hub / Industrial Zone / Encampment | top | `building_market` / `building_smelter` / `building_wall`, each @terrain | — |
| Harbor / Royal Navy Dockyard | top | `building_dock` (replaces the water base) | — |
| Aqueduct | top | `building_water` @terrain | — |
| World wonder (completed) | top | none | (`unit_tower`, `gilded`, 0, -4, 1) |
| Barbarian camp | top | none | (`unit_wallTower`, `barbarian`, 0, 0, 0.9); flag `imp.barbarian_camp` |
| Tribal village | top | none | (`unit_house`, none, -24, 0, 0.7), (`unit_house`, none, +26, +10, 0.7); flag `imp.tribal_village` |
| `nw.mount_kilimanjaro` / `nw.matterhorn` / `nw.cerro_de_potosi` | top | `stone_mountain` with stone → #d8c3a5 / #ffffff / #c9a24a (replaces the base) | — |
| `nw.torres_del_paine` (both tiles) | top | `stone_mountain` with stone → #9aa7c7 | — |
| `nw.uluru` | top | `stone_hill` with stone → #c4502b | — |
| `nw.great_barrier_reef` (both tiles) | top | `water_rocks` with stone → #ff8f7a | — |
| `nw.crater_lake` | top | `water` with water → #2a6fdb | — |

Every frame also gets the `roof` remap (ART-320). The build produces about 100 map frames (two 2048² pages).

### 3.4 Badge shapes

Sizes in world px on the map; the same shapes serve the DOM at `ui-ux.md` sizes.

| Badge | Shape | Map size | Fill | Rim (width) | Glyph colour |
|---|---|---|---|---|---|
| Military unit | heater shield: flat top, straight sides for 45% of the height, curving to a point | 72 x 83 | owner primary | owner secondary (4) | owner secondary |
| Civilian, religious, great-person unit | circle | 64; 48 sharing | owner primary | owner secondary (4) | owner secondary |
| Resource | circle | 44 | #ffffff | class colour (4) | #1b2633 |
| District medallion | pointy-top hexagon | 56 wide | district colour | #1b2633 (3) | #ffffff |
| World wonder medallion | pointy-top hexagon | 64 wide | #f2c14e | #7a5a10 (3) | #1b2633 |
| Natural wonder medallion | pointy-top hexagon | 72 wide | #2f6f5e | #f2c14e (3) | #f2c14e |
| Barbarian camp flag / tribal village flag | circle | 40 | #1b1b1b / #f4e3c1 | #e03c31 / #8c5a3c (3) | #e03c31 / #8c5a3c |
| Order icon, owner emblem tab | circle | 24 | #1b2633 / owner primary | none | #ffffff / owner secondary |
| Tech, policy, belief, building, improvement, project, ability, dedication, great-person portrait | rounded square, corner radius 20% | DOM only | era / tree / belief class / district / #8c6d4f / district or #f2c14e for victory projects / era / #8c6d4f / class colour | none | #ffffff (#1b2633 on fills marked "dark" in 3.5) |
| Leader medallion / civilization emblem / city-state type / religion / era | circle | DOM only | owner primary / owner primary / palette primary / religion lens colour (`religion.md` table 3.7) / era colour | owner secondary, 6% of the diameter / same / none / none / none | owner secondary / owner secondary / palette secondary / #ffffff / #ffffff |

### 3.5 Colours

| Item | Colours |
|---|---|
| Districts | City Center #8a8f98; Campus #3f7fd1; Holy Site #d9c36a (dark); Encampment #b03a2e; Theater Square #8e5bb5; Commercial Hub #e0a526 (dark); Harbor #2a8fb8; Entertainment Complex #59a84b; Industrial Zone #d9772b; Aqueduct #6fb3c9 (dark); uniques as the district they replace |
| Eras | Ancient #8b5a2b; Classical #a67c2e; Medieval #4f7a3a; Renaissance #2f7a8a; Industrial #55607a; Modern #7b3f8c |
| Policy trees | Tradition #b8862b; Liberty #2f86c9; Honor #b23a2e; Piety #d9c36a (dark); Commerce #2e8b57; Rationalism #6a4fb3 |
| Belief classes | pantheon #8c6d4f; founder #f2c14e (dark); follower #3f7fd1; worship #d9c36a (dark); enhancer #8e5bb5 |
| Great-person classes | colour of the district that earns their points (REG table 3.14) |
| Resource classes | bonus #8a8f98; luxury #8e44ad; strategic #c0392b |
| Yields (glyph colour) | food #7cc242; production #d9772b; gold #f2c14e; science #4a9fe0; culture #b36ae2; faith #e6e6f0; other `stat/` glyphs #e8eef2 |
| Strategic-view and calibration terrain fills | grassland #38e9ad; plains #b8d96a; desert #ffddae; tundra #9fb8a8; snow #eef6f8; coast #97ffff; ocean #3fa9c9; lake #6fd3f0 |
| Roads (ART-260) by the human's tier | 1 Track: 5 px #c98b5a, dashed 10/6; 2 Road: 6 px #e8875a over 9 px #b96948; 3 Paved road: 7 px #d9d2c5 over 10 px #8c8273; 4 Highway: 8 px #5d5f63 over 11 px #2b2d30 with a 1 px #f2c14e centre line |
| Rivers, borders, fog | rivers ART-270; border outline #0b1118 at 60%; fog ART-290 |

### 3.6 Glyphs

Glyph names are game-icons names (author resolved by ART-360). Keys with a slash are art keys, not content IDs.

**3.6.1 Units**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `unit.settler` | old-wagon | `unit.builder` | hammer-nails | `unit.trader` | caravan |
| `unit.missionary` | monk-face | `unit.warrior` | wood-club | `unit.eagle_warrior` | eagle-head |
| `unit.scout` | walking-scout | `unit.archer` | bowman | `unit.spearman` | spears |
| `unit.heavy_chariot` | chariot | `unit.galley` | galley | `unit.horseman` | cloaked-figure-on-horseback |
| `unit.swordsman` | swordman | `unit.legion` | roman-shield | `unit.catapult` | catapult |
| `unit.quadrireme` | trireme | `unit.crossbowman` | crossbow | `unit.trebuchet` | trebuchet |
| `unit.pikeman` | pikeman | `unit.man_at_arms` | visored-helm | `unit.knight` | mounted-knight |
| `unit.courser` | cavalry | `unit.musketman` | musket | `unit.pike_and_shot` | halberd |
| `unit.bombard` | cannon | `unit.caravel` | caravel | `unit.frigate` | galleon |
| `unit.line_infantry` | pickelhaube | `unit.cavalry` | crossed-sabres | `unit.cuirassier` | crested-helmet |
| `unit.field_cannon` | field-gun | `unit.artillery` | artillery-shell | `unit.ironclad` | iron-hulled-warship |
| `unit.infantry` | brodie-helmet | `unit.machine_gun` | machine-gun | `unit.at_crew` | incoming-rocket |
| `unit.tank` | tank | `unit.battleship` | battleship | `unit.destroyer` | torpedo |

**3.6.2 Great-person classes and districts**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `gp.great_scientist` | microscope | `gp.great_engineer` | pencil-ruler | `gp.great_merchant` | money-stack |
| `gp.great_general` | rally-the-troops | `gp.great_admiral` | ship-wheel | `gp.great_prophet` | sun-priest |
| `gp.great_artist` | palette | `dist.city_center` | village | `dist.campus` | graduate-cap |
| `dist.holy_site` | holy-symbol | `dist.encampment` | barracks-tent | `dist.theater_square` | theater |
| `dist.commercial_hub` | shop | `dist.harbor` | anchor | `dist.entertainment_complex` | party-flags |
| `dist.industrial_zone` | factory | `dist.aqueduct` | aqueduct | `dist.seowon` | book-pile |
| `dist.acropolis` | greek-temple | `dist.royal_navy_dockyard` | harbor-dock |  |  |

**3.6.3 World wonders**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `won.stonehenge` | dolmen | `won.hanging_gardens` | vine-flower | `won.pyramids` | egyptian-pyramids |
| `won.oracle` | crystal-ball | `won.great_library` | bookshelf | `won.colossus` | giant |
| `won.colosseum` | arena | `won.terracotta_army` | stone-bust | `won.machu_picchu` | mayan-pyramid |
| `won.angkor_wat` | pagoda | `won.alhambra` | hill-fort | `won.forbidden_city` | temple-gate |
| `won.venetian_arsenal` | shooner-sailboat | `won.oxford_university` | white-book | `won.ruhr_valley` | furnace |
| `won.big_ben` | clock-tower | `won.broadway` | ticket | `won.estadio_do_maracana` | soccer-ball |

**3.6.4 Buildings**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `bld.palace` | throne-king | `bld.monument` | obelisk | `bld.granary` | barn |
| `bld.sewer` | pipes | `bld.ancient_walls` | stone-wall | `bld.medieval_walls` | defensive-wall |
| `bld.renaissance_walls` | brick-wall | `bld.library` | open-book | `bld.university` | teacher |
| `bld.madrasa` | scroll-quill | `bld.research_lab` | bubbling-flask | `bld.shrine` | candles |
| `bld.temple` | byzantin-temple | `bld.amphitheater` | theater-curtains | `bld.art_museum` | painted-pottery |
| `bld.broadcast_center` | radio-tower | `bld.barracks` | sword-brandish | `bld.armory` | chest-armor |
| `bld.military_academy` | star-medal | `bld.market` | shopping-bag | `bld.bank` | piggy-bank |
| `bld.stock_exchange` | chart | `bld.lighthouse` | lighthouse | `bld.shipyard` | crane |
| `bld.seaport` | cargo-ship | `bld.workshop` | claw-hammer | `bld.factory` | power-generator |
| `bld.power_plant` | nuclear-plant | `bld.arena` | sport-medal | `bld.zoo` | elephant |
| `bld.stadium` | soccer-field |  |  |  |  |

**3.6.5 Resources and improvements**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `res.wheat` | wheat | `res.rice` | bowl-of-rice | `res.cattle` | cow |
| `res.sheep` | sheep | `res.deer` | deer | `res.bananas` | banana |
| `res.stone` | stone-pile | `res.copper` | metal-disc | `res.fish` | double-fish |
| `res.crabs` | crab | `res.wine` | grapes | `res.silk` | yarn |
| `res.spices` | hot-spices | `res.incense` | incense | `res.cotton` | cotton-flower |
| `res.dyes` | paint-bucket | `res.furs` | fox-tail | `res.ivory` | ivory-tusks |
| `res.salt` | salt-shaker | `res.silver` | gold-bar | `res.diamonds` | cut-diamond |
| `res.marble` | stone-block | `res.pearls` | oyster-pearl | `res.whales` | sperm-whale |
| `res.cinnamon` | cool-spices | `res.cloves` | herbs-bundle | `res.horses` | horseshoe |
| `res.iron` | metal-bar | `res.niter` | powder-bag | `res.coal` | coal-wagon |
| `res.oil` | oil-drum | `imp.farm` | plow | `imp.mine` | mine-wagon |
| `imp.quarry` | stone-crafting | `imp.pasture` | wooden-fence | `imp.camp` | camping-tent |
| `imp.plantation` | fruit-tree | `imp.fishing_boats` | fishing-boat | `imp.lumber_mill` | circular-saw |
| `imp.oil_well` | oil-pump | `imp.offshore_platform` | offshore-platform | `imp.fort` | military-fort |
| `imp.road` | stone-path | `imp.barbarian_camp` | campfire | `imp.tribal_village` | hut |

**3.6.6 Projects, abilities, dedications**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `proj.launch_booster` | rocket-thruster | `proj.launch_guidance` | satellite-communication | `proj.launch_capsule` | astronaut-helmet |
| `proj.utopia` | heaven-gate | `proj.campus_research_grants` | archive-research | `proj.holy_site_prayers` | prayer |
| `proj.theater_festival` | party-popper | `proj.commercial_investment` | take-my-money | `proj.harbor_shipping` | cargo-crane |
| `abl.embark_civilian` | paper-boat | `abl.embark_land` | boat-horizon | `abl.ocean` | big-wave |
| `abl.embark_move_3` | wave-crest | `abl.embark_move_4` | boat-propeller | `abl.sea_trade` | cargo-ship |
| `abl.trade_capacity` | caravan | `abl.build_road` | stone-path | `abl.remove_woods` | hand-saw |
| `abl.remove_rainforest` | machete | `abl.remove_marsh` | full-wood-bucket | `abl.open_borders` | open-gate |
| `abl.joint_war` | crossed-axes | `abl.defensive_pact` | bordered-shield | `abl.alliance` | shaking-hands |
| `abl.urban_defenses` | defensive-wall | `ded.monumentality` | stone-tablet | `ded.free_inquiry` | magnifying-glass |
| `ded.reform_the_coinage` | metal-scales | `ded.to_arms` | trumpet-flag |  |  |

**3.6.7 Technologies**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `tech.sailing` | sailboat | `tech.astrology` | star-formation | `tech.pottery` | amphora |
| `tech.mining` | mining | `tech.animal_husbandry` | goat | `tech.writing` | quill-ink |
| `tech.masonry` | brick-pile | `tech.bronze_working` | anvil-impact | `tech.archery` | bow-arrow |
| `tech.the_wheel` | stone-wheel | `tech.currency` | crown-coin | `tech.drama_poetry` | quill |
| `tech.mathematics` | abacus | `tech.iron_working` | sword-smithing | `tech.horseback_riding` | saddle |
| `tech.shipbuilding` | ship-bow | `tech.theology` | church | `tech.apprenticeship` | blacksmith |
| `tech.machinery` | gears | `tech.chivalry` | knight-banner | `tech.education` | diploma |
| `tech.castles` | guarded-tower | `tech.printing_press` | newspaper | `tech.banking` | bank |
| `tech.gunpowder` | powder | `tech.metallurgy` | melting-metal | `tech.navigation` | compass |
| `tech.mass_production` | cargo-crate | `tech.scientific_theory` | telescope | `tech.industrialization` | steam |
| `tech.ballistics` | cannon-ball | `tech.military_science` | medal | `tech.steam_power` | steam-locomotive |
| `tech.rifling` | winchester-rifle | `tech.electricity` | light-bulb | `tech.steel` | i-beam |
| `tech.replaceable_parts` | spanner | `tech.chemistry` | chemical-drop | `tech.combustion` | fuel-tank |
| `tech.rocketry` | rocket | `tech.future_tech` | star-satellites |  |  |

**3.6.8 Policy trees and policies**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `ptree.tradition` | stone-throne | `ptree.liberty` | liberty-wing | `ptree.honor` | swords-emblem |
| `ptree.piety` | praying-mantis | `ptree.commerce` | scales | `ptree.rationalism` | brain |
| `pol.tradition_aristocracy` | jewel-crown | `pol.tradition_landed_elite` | ranch-gate | `pol.tradition_legalism` | law-star |
| `pol.tradition_monarchy` | imperial-crown | `pol.liberty_citizenship` | id-card | `pol.liberty_collective_rule` | huts-village |
| `pol.liberty_representation` | public-speaker | `pol.liberty_republic` | ancient-columns | `pol.honor_discipline` | round-shield |
| `pol.honor_military_caste` | warlord-helmet | `pol.honor_professional_army` | rank-3 | `pol.honor_warrior_code` | swords-power |
| `pol.piety_mandate_of_heaven` | sunbeams | `pol.piety_organized_religion` | saint-basil-cathedral | `pol.piety_reformation` | book-aura |
| `pol.piety_theocracy` | pope-crown | `pol.commerce_caravan_guilds` | knapsack | `pol.commerce_consulates` | tied-scroll |
| `pol.commerce_mercantilism` | pay-money | `pol.commerce_merchant_navy` | paddle-steamer | `pol.rationalism_free_thought` | brainstorm |
| `pol.rationalism_humanism` | vitruvian-man | `pol.rationalism_scientific_revolution` | astrolabe | `pol.rationalism_secularism` | scroll-unfurled |

**3.6.9 Beliefs and religions**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `bel.earth_spirits` | stone-sphere | `bel.sacred_path` | vines | `bel.stone_circles` | stone-stack |
| `bel.fertility_rites` | plant-seed | `bel.river_goddess` | waves | `bel.city_patron_goddess` | winged-scepter |
| `bel.divine_spark` | sparkles | `bel.god_of_the_forge` | thor-hammer | `bel.god_of_the_sea` | trident |
| `bel.tithe` | receive-money | `bel.pilgrimage` | walking-boot | `bel.world_church` | globe |
| `bel.cross_cultural_dialogue` | face-to-face | `bel.work_ethic` | toolbox | `bel.choral_music` | harp |
| `bel.feed_the_world` | bread | `bel.jesuit_education` | school-bag | `bel.meeting_house` | medieval-pavilion |
| `bel.wat` | lotus | `bel.dar_e_mehr` | celebration-fire | `bel.stupa` | ringing-bell |
| `bel.scripture` | spell-book | `bel.holy_order` | nun-face | `bel.defender_of_the_faith` | templar-shield |
| `bel.crusade` | sword-altar | `religion.buddhism` | lotus-flower | `religion.christianity` | jerusalem-cross |
| `religion.confucianism` | wisdom | `religion.hinduism` | candle-flame | `religion.islam` | samara-mosque |
| `religion.judaism` | lit-candelabra | `religion.taoism` | yin-yang | `religion.zoroastrianism` | fire-bowl |

**3.6.10 Owners, leaders, city-state types, natural wonders, eras**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `civ.aztec` | aztec-calendar-sun | `civ.korea` | tiger-head | `civ.greece` | ionic-column |
| `civ.england` | lion | `civ.arabia` | camel-head | `civ.rome` | eagle-emblem |
| `faction.barbarian` | barbarian | `faction.free_city` | tattered-banner | `ldr.montezuma` | feather-necklace |
| `ldr.seondeok` | tiara | `ldr.pericles` | spartan-helmet | `ldr.victoria` | queen-crown |
| `ldr.saladin` | turban | `ldr.trajan` | centurion-helmet | `cstype/scientific` | round-bottom-flask |
| `cstype/cultural` | lyre | `cstype/religious` | egyptian-temple | `cstype/trade` | coins-pile |
| `cstype/militaristic` | crossed-swords | `cstype/industrial` | big-gear | `nw.mount_kilimanjaro` | mountaintop |
| `nw.torres_del_paine` | mountains | `nw.great_barrier_reef` | tropical-fish | `nw.matterhorn` | mountain-climbing |
| `nw.crater_lake` | volcano | `nw.cerro_de_potosi` | gold-mine | `nw.uluru` | ancient-ruins |
| `era.ancient` | stone-axe | `era.classical` | roman-toga | `era.medieval` | castle-ruins |
| `era.renaissance` | paint-brush | `era.industrial` | steamroller | `era.modern` | satellite |

**3.6.11 Art keys**

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `yield/food` | bread-slice | `yield/production` | gear-hammer | `yield/gold` | two-coins |
| `yield/science` | atom | `yield/culture` | drama-masks | `yield/faith` | angel-wings |
| `stat/housing` | family-house | `stat/amenities` | cheerful | `stat/loyalty` | crowned-heart |
| `stat/era_score` | laurels | `stat/gp_points` | laurel-crown | `stat/strength` | sword-clash |
| `stat/ranged` | arrowhead | `stat/movement` | boot-prints | `stat/hp` | heart-plus |
| `stat/envoy` | envelope | `stat/trade_route` | path-distance | `stat/turns` | hourglass |
| `stat/population` | person | `stat/great_work` | portrait | `order/fortify` | checked-shield |
| `order/sleep` | night-sleep | `order/alert` | semi-closed-eye | `order/explore` | treasure-map |
| `order/build` | hammer-drop | `order/goto` | footprint | `order/automate` | auto-repair |
| `order/embarked` | paper-boat | `order/route` | crossroad | `map/woods` | pine-tree |
| `map/rainforest` | palm-tree | `map/marsh` | reed | `map/oasis` | oasis |
| `map/floodplains` | high-grass | `map/pillaged` | burning-embers | `fx/arrow` | plain-arrow |
| `fx/shot` | cannon-ball | `fx/bullet` | bullets | `default` | flying-flag |
| `promo/tier1` | rank-1 | `promo/tier2` | rank-2 | `promo/tier3` | rank-3 |
| `fx/sparkle` | sparkles |  |  |  |  |


### 3.7 Animation steps

Base durations at speed 1 (ART-750). "Blocks" is the time before the next queued step starts; the rest of the step plays on without blocking.

| Event (ARCH Table 3.10) | Step | Blocks (ms) | Visual |
|---|---|---|---|
| `UnitMoved` | move | per tile ART-780 x (n - 1) | badge glides between surface points |
| `UnitsSwapped` | swap | 120 | both badges glide one tile at once |
| `UnitCreated` | pop | 200 | badge scales 0 to 1 |
| `UnitRemoved`, cause `killed` | death | 0 inside a combat step, else 400 | ART-790 |
| `UnitRemoved`, other causes | fade | 300 | alpha 1 to 0 |
| `UnitCaptured` | recolour | 250 | fill and rim cross-fade to the new owner |
| `CombatResolved`, `melee` | lunge | 300, or 700 if a unit dies | ART-790 |
| `CombatResolved`, other kinds | projectile | 450, or 850 if a unit dies | ART-790 |
| `WallsDestroyed` | dust | 400 | 8 #bdb3a0 particles from radius 0 to 50 px, fading |
| `CityFounded` | found | 600 | ART-800 |
| `CityTransferred`, `CityRevolted`, `FreeCityJoined` | ring | 600 | ring as `CityFounded` in the new owner's primary colour; frame and banner change at start |
| `CityRazed` | raze | 600 | city frame fades out; dust as `WallsDestroyed` |
| `TileClaimed` | flash | 0 | new border edges fade from #ffffff to the owner colour over 500 |
| `ImprovementBuilt` | build | 300 | frame fades in; dust puff of 4 particles |
| `FeatureRemoved`, `ResourceHarvested` | clear | 300 | feature fades out; gained yields rise as "+N" in yield colours like damage numbers |
| `Pillaged` | pillage | 300 | tint to #808080 and the ember mark fade in |
| `DistrictCompleted` | pop | 300 | medallion scales 0 to 1.2 to 1; ring turns solid |
| `WonderCompleted` | burst | 900 | 12 #f2c14e rays grow from 40 to 140 px while fading; medallion pops over 500 |
| `GreatPersonActivated` | ring | 600 | #f2c14e ring at the unit's tile |
| `ReligionSpread` | ring | 500 | ring in the religion's lens colour at the city |
| `TraderPlundered`, `CampDestroyed` | fade | 300 / 400 | badge or camp fades out |
| `VillageEntered` | sparkle | 500 | 6 `fx/sparkle` glyphs (24 px, #f2c14e) burst 40 px outward, fading |
| `NaturalWonderDiscovered` | pulse | 0 | medallion scales 1 to 1.25 to 1, twice in 1,000 |
| `TilesRevealed` | reveal | 0 | newly explored tiles fade in over `REVEAL_FADE_MS` |
| `CitySacked` | flash | 300 | #e03c31 ring at the city |

### 3.8 Sound catalogue

Paths are under `vendor/`. Priority 3 is highest. Jingles (`jingle.*`, `stinger.*`) use the `music` bus and duck music (ART-920).

| Sound ID | Source file | Licence (author) | Bus | Pri | Vary | Gain dB |
|---|---|---|---|---|---|---|
| `ui.click` | `kenney/interface-sounds/Audio/click_002.ogg` | CC0 (Kenney) | ui | 1 | no | -6 |
| `ui.toggle` | `kenney/interface-sounds/Audio/toggle_002.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.tab` | `kenney/interface-sounds/Audio/switch_002.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.open` / `ui.close` | `kenney/interface-sounds/Audio/open_002.ogg` / `close_002.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.error` | `kenney/interface-sounds/Audio/error_004.ogg` | CC0 | ui | 2 | no | -6 |
| `ui.confirm` / `ui.peace` | `kenney/interface-sounds/Audio/confirmation_002.ogg` / `confirmation_003.ogg` | CC0 | ui | 2 | no | -6 |
| `ui.notify` | `kenney/interface-sounds/Audio/bong_001.ogg` | CC0 | ui | 2 | no | 0 |
| `ui.select` | `kenney/ui-audio/Audio/switch3.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.end_turn` / `ui.turn_start` | `kenney/interface-sounds/Audio/drop_002.ogg` / `pluck_001.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.faith` | `kenney/interface-sounds/Audio/glass_001.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.coins` | `unciv-sounds/coin.mp3` | CC0 (TheDJoe93) | ui | 1 | no | -6 |
| `ui.policy` | `unciv-sounds/policy.mp3` | CC0 (waldram) | ui | 2 | no | 0 |
| `ui.envoy` | `kenney/rpg-audio/Audio/bookFlip2.ogg` | CC0 | ui | 1 | no | -6 |
| `sfx.move_foot` | `kenney/rpg-audio/Audio/footstep04.ogg` | CC0 | sfx | 1 | yes | -6 |
| `sfx.move_hoof` | `kenney/impact-sounds/Audio/footstep_concrete_001.ogg` | CC0 | sfx | 1 | yes | -6 |
| `sfx.move_wheel` | `unciv-sounds/wagon.mp3` | CC0 (Craig Smith) | sfx | 1 | yes | -6 |
| `sfx.move_naval` | `unciv-sounds/whoosh.mp3` | CC0 (dave.des) | sfx | 1 | yes | -6 |
| `sfx.melee_early` | `unciv-sounds/nonmetalhit.mp3` | CC BY 4.0 (orginaljun, "Metal hit slide") | sfx | 2 | yes | 0 |
| `sfx.melee_metal` | `unciv-sounds/metalhit.mp3` | CC0 (SlavicMagic) | sfx | 2 | yes | 0 |
| `sfx.ram` | `kenney/impact-sounds/Audio/impactWood_heavy_000.ogg` | CC0 | sfx | 2 | yes | 0 |
| `sfx.arrow` | `unciv-sounds/arrow.mp3` | CC0 (Twisted_Euphoria) | sfx | 2 | yes | 0 |
| `sfx.crossbow` | `unciv-sounds/crossbow.mp3` | CC0 (GameWithBepis) | sfx | 2 | yes | 0 |
| `sfx.throw` | `unciv-sounds/throw.mp3` | CC0 (Mrguff) | sfx | 2 | yes | 0 |
| `sfx.bombard` | `unciv-sounds/bombard.mp3` | CC BY 3.0 (Daniel Simon, "Grenade Launcher 2") | sfx | 2 | yes | 0 |
| `sfx.musket` | `unciv-sounds/shot.mp3` | CC BY 4.0 (Deganoth, "uzzi_full_single") | sfx | 2 | yes | 0 |
| `sfx.cannon` | `unciv-sounds/cannon.mp3` | CC BY 4.0 (DylanSmithSound, "ceremonial cannon fire") | sfx | 2 | yes | 0 |
| `sfx.artillery` | `unciv-sounds/artillery.mp3` | CC BY 3.0 (EvanBoyerman, "Incoming Artillery Strike Cinematic Explosion", changes were made) | sfx | 2 | yes | 0 |
| `sfx.machinegun` / `sfx.tank` | `unciv-sounds/machinegun.mp3` / `tankshot.mp3` | CC0 (pgi) / CC0 (qubodup) | sfx | 2 | yes | 0 |
| `sfx.shipguns` / `sfx.missile` | `unciv-sounds/shipguns.mp3` / `missile.mp3` | CC0 (Isaac200000) / CC0 (BaDoink) | sfx | 2 | yes | 0 |
| `sfx.unit_death` | `kenney/impact-sounds/Audio/impactPunch_heavy_001.ogg` | CC0 | sfx | 2 | yes | 0 |
| `sfx.walls` / `sfx.city_razed` | `kenney/impact-sounds/Audio/impactMining_003.ogg` / `impactMining_000.ogg` | CC0 | sfx | 2 | yes | 0 |
| `sfx.pillage` / `sfx.improvement` / `sfx.district` | `kenney/impact-sounds/Audio/impactWood_heavy_003.ogg` / `impactWood_medium_002.ogg` / `impactPlank_medium_001.ogg` | CC0 | sfx | 2 | yes | 0 |
| `sfx.city_founded` | `unciv-sounds/chimes.mp3` | CC0 (Bastianhallo) | sfx | 3 | no | 0 |
| `sfx.promote` | `unciv-sounds/promote.mp3` | CC BY 3.0 (Dodgy C, "Military kick") | sfx | 2 | no | 0 |
| `sfx.upgrade` | `unciv-sounds/upgrade.mp3` | CC0 (Marregheriti) | sfx | 2 | no | 0 |
| `sfx.religion_spread` | `kenney/interface-sounds/Audio/glass_003.ogg` | CC0 | sfx | 1 | no | 0 |
| `sfx.choir` | `unciv-sounds/choir.mp3` | CC0 (Breviceps) | sfx | 3 | no | 0 |
| `sfx.trade` | `kenney/rpg-audio/Audio/handleCoins2.ogg` | CC0 | sfx | 1 | no | 0 |
| `sfx.bell_war` / `sfx.bell_loss` / `sfx.bell_dark` / `sfx.bell_eliminated` / `sfx.bell_warning` | `kenney/impact-sounds/Audio/impactBell_heavy_000.ogg` / `_001` / `_002` / `_003` / `_004` | CC0 | sfx | 3 | no | 0 |
| `jingle.tech` / `jingle.village` / `jingle.eureka` / `jingle.quest` / `jingle.gp_activated` / `jingle.gp_recruited` / `jingle.civs_met` | `kenney/music-jingles/Audio/Pizzicato jingles/jingles_PIZZI00.ogg` / `02` / `04` / `06` / `07` / `10` / `12` | CC0 | music | 3 | no | 0 |
| `jingle.era` / `jingle.world_era` / `jingle.golden` / `jingle.heroic` / `jingle.natural_wonder` / `jingle.project` | `kenney/music-jingles/Audio/Steel jingles/jingles_STEEL00.ogg` / `01` / `03` / `06` / `09` / `11` | CC0 | music | 3 | no | 0 |
| `jingle.city_captured` / `jingle.camp` | `kenney/music-jingles/Audio/Hit jingles/jingles_HIT03.ogg` / `HIT05` | CC0 | music | 3 | no | 0 |
| `stinger.wonder` | `music/Discovery Hit.mp3` | CC BY 4.0 (Kevin MacLeod) | music | 3 | no | 0 |

### 3.9 Combat sound by attacker

| Attacker | Sound |
|---|---|
| Warrior, Eagle Warrior, Scout, Spearman, Heavy Chariot, Horseman | `sfx.melee_early` |
| Swordsman, Legion, Man-at-Arms, Pikeman, Knight, Courser, Pike and Shot, Cavalry, Cuirassier | `sfx.melee_metal` |
| AT Crew | `sfx.missile` |
| Galley | `sfx.ram` |
| Archer, Quadrireme | `sfx.arrow` |
| Crossbowman | `sfx.crossbow` |
| Catapult, Trebuchet | `sfx.throw` |
| Bombard | `sfx.bombard` |
| Musketman, Line Infantry, Infantry | `sfx.musket` |
| Caravel, Frigate, Field Cannon | `sfx.cannon` |
| Artillery | `sfx.artillery` |
| Machine Gun | `sfx.machinegun` |
| Tank | `sfx.tank` |
| Ironclad, Battleship, Destroyer | `sfx.shipguns` |
| City or Encampment strike, by the striker's era: Ancient to Medieval / Renaissance to Industrial / Modern | `sfx.arrow` / `sfx.cannon` / `sfx.artillery` |

Move sounds (`UnitMoved`): naval units and embarked units `sfx.move_naval`; siege units, Heavy Chariot, Tank, Settler and Trader `sfx.move_wheel`; other cavalry `sfx.move_hoof`; everything else `sfx.move_foot`.

### 3.10 Event to sound

"Human" is the human's CivId; "seen" as ART-940.

| Event | Condition | Sound | Timing |
|---|---|---|---|
| `TurnStarted` | the human's turn begins | `ui.turn_start` | event |
| `UnitMoved` | unit owned by the human, cause `order` or `goto` | move sound (3.9) | cue start |
| `CombatResolved` | seen | table 3.9 | cue impact |
| `UnitRemoved` | cause `killed`, seen | `sfx.unit_death` | cue start |
| `UnitPromoted` / `UnitUpgraded` | unit owned by the human | `sfx.promote` / `sfx.upgrade` | event |
| `ImprovementBuilt` | civ is the human | `sfx.improvement` | cue start |
| `Pillaged` | seen | `sfx.pillage` | cue start |
| `CityFounded` | seen | `sfx.city_founded` | cue start |
| `ItemPurchased` | city owned by the human | `ui.coins` (gold) / `ui.faith` (faith) | event |
| `CityTransferred` | `to` is the human / `from` is the human | `jingle.city_captured` / `sfx.bell_loss` | cue start |
| `CityRazed` / `WallsDestroyed` | seen | `sfx.city_razed` / `sfx.walls` | cue start |
| `DistrictCompleted` | city owned by the human | `sfx.district` | cue start |
| `ProjectCompleted` | civ is the human | `jingle.project` | event |
| `WonderCompleted` | civ is the human / another civ, seen | `stinger.wonder` / `ui.notify` | cue start |
| `TechResearched` / `EurekaTriggered` | civ is the human | `jingle.tech` / `jingle.eureka` | event |
| `CivEraEntered` | civ is the human | `jingle.era` | event |
| `WorldEraStarted` | always | `jingle.world_era` | event |
| `AgeStarted` | civ is the human; age golden / heroic / dark (normal: none) | `jingle.golden` / `jingle.heroic` / `sfx.bell_dark` | event |
| `PolicyAdopted` | civ is the human | `ui.policy` | event |
| `PantheonFounded` | civ is the human | `sfx.choir` | event |
| `ReligionFounded` | civ is the human / another civ | `sfx.choir` / `ui.notify` | event |
| `ReligionSpread` | seen | `sfx.religion_spread` | cue start |
| `GreatPersonRecruited` / `GreatPersonActivated` | civ is the human | `jingle.gp_recruited` / `jingle.gp_activated` | event / cue start |
| `TradeRouteStarted` | owner is the human | `sfx.trade` | event |
| `EnvoysSent` / `QuestCompleted` | civ is the human | `ui.envoy` / `jingle.quest` | event |
| `CivsMet` | `a` or `b` is the human | `jingle.civs_met` | event |
| `WarDeclared` | the human is aggressor, target or in `joined` / otherwise, seen | `sfx.bell_war` (and ART-970) / `ui.notify` | event |
| `PeaceMade` | `a` or `b` is the human | `ui.peace` | event |
| `CampDestroyed` / `VillageEntered` / `NaturalWonderDiscovered` | by or for the human | `jingle.camp` / `jingle.village` / `jingle.natural_wonder` | cue start |
| `VictoryWarning` / `CivEliminated` | always | `sfx.bell_warning` / `sfx.bell_eliminated` | event |
| `GameEnded` | always | end track (3.11, ART-970) | event |
| Interface: button or menu item activated | — | `ui.click` | input |
| Interface: command rejected by `validateCommand`, or a disabled button clicked | — | `ui.error` | input |
| Interface: screen or modal opened / closed; tab changed; toggle changed | — | `ui.open` / `ui.close`; `ui.tab`; `ui.toggle` | input |
| Interface: a unit becomes the selection; End Turn pressed; deal accepted or dialog confirmed | — | `ui.select`; `ui.end_turn`; `ui.confirm` | input |
| Interface: a notification kind marked "sound" in `ui-ux.md` posts | at most one per `NOTIFY_SOUND_GAP_MS` | `ui.notify` | input |

No other event plays a sound.

### 3.11 Music

All tracks by Kevin MacLeod (incompetech.com), CC BY 4.0, metadata from incompetech's `pieces.json`. Output: `public/assets/audio/music/<slug>.mp3`, slug = lower-case title with each run of non-alphanumerics replaced by `-` (`ancient-rite.mp3`).

| List | Tracks (length) | Total |
|---|---|---|
| `ancient` | Ancient Rite (1:53), Desert City (1:29), Lord of the Land (3:06), Eastern Thought (4:22) | 10:50 |
| `classical` | Teller of the Tales (3:32), Ishikari Lore (2:44), Angevin (4:41) | 10:57 |
| `medieval` | The Britons (5:07), Minstrel Guild (3:06), Village Consort (3:35), Thatched Villagers (4:05) | 15:53 |
| `renaissance` | Pippin the Hunchback (3:13), Master of the Feast (3:48), Virtutes Instrumenti (4:22), Procession of the King (3:04) | 14:27 |
| `industrial` | Majestic Hills (3:19), Egmont Overture (9:06), Industrial Cinematic (4:04) | 16:29 |
| `modern` | Inspired (4:46), Impact Prelude (3:23), Lost Frontier (4:25), Invariance (3:37) | 16:11 |
| `war` | Crusade (3:19), Five Armies (2:36), Heroic Age (1:37), Black Vortex (2:50) | 10:22 |
| `menu` | Reign (2:43), looped | 2:43 |
| End tracks | science victory: Fanfare for Space (1:01); domination or culture victory: Egmont Overture Finale (1:44); defeat, elimination or retirement: News of Sorrow (0:53) | 3:38 |
| Stinger | Discovery Hit (0:15), as `stinger.wonder` | 0:15 |

### 3.12 Audio formats

| Class | Encoding | Loudness and editing |
|---|---|---|
| `ui.*`, `sfx.*` | MP3 CBR 96 kbps, mono, 44,100 Hz | leading silence below -50 dBFS removed; trailing silence below -50 dBFS removed after 100 ms; sample peak normalised to -3.0 dBFS |
| `jingle.*` | MP3 CBR 112 kbps, stereo, 44,100 Hz | integrated loudness -16 LUFS, true peak -1.5 dBTP |
| Music and `stinger.wonder` | MP3 CBR 112 kbps, stereo, 44,100 Hz | two-pass ffmpeg `loudnorm` (I -16, TP -1.5, LRA 11, `linear=true`) |
| All | metadata stripped (`-map_metadata -1`), bit-exact flags (`-fflags +bitexact`) | one output per catalogue row or track |

## 4. Constants

ART constants are presentation constants, not game balance (ARCH section 4): geometry lives in `art/manifest.json`, the others in `src/client/render/artConstants.ts`, `src/client/anim/constants.ts` and `src/client/audio/constants.ts`. Sizes are world px unless stated.

| Name | Value | Unit | Tuning range | Source |
|---|---|---|---|---|
| `HEX_SIZE_X` | 106.2313 (184 / √3) | px | fixed by the kit | `engine-art.md` 1.5, 3.3 |
| `HEX_SIZE_Y` | 53.1157 | px | 52 to 54 (calibration) | measured squash 0.49 to 0.5 |
| `SPRITE_CROP` | x 160, y 176, w 192, h 256 | px | fixed | `engine-art.md` 3.3 |
| `SPRITE_ANCHOR_X`, `SPRITE_ANCHOR_Y` | 0.4974, 0.6523 | fraction | ± 2 px | measured land top face (95.5, 167) |
| `WATER_SURFACE_DY` | 16 | px | 14 to 18 | measured water top vertex 306 vs land 290 |
| `SLAB_PX` | 31 | px | fixed | measured land slab |
| `HILL_PLINTH_PX` | 10 | px | 6 to 16 | design (hill readability) |
| `CALIBRATION_TOLERANCE_PX` | 2 | px | 1 to 3 | `engine-art.md` 3.3 |
| `UNIT_BADGE_DY` | -30 | px | -45 to -15 | design |
| `CIV_BADGE_SHARED_D` | 48 | px | 40 to 56 | design |
| `GLYPH_FILL_PCT` | 60 | % of badge width | 50 to 70 | `engine-art.md` 3.5 |
| `GLYPH_RASTER_PX` | 96 | px | 64 to 128 | `engine-art.md` 3.6 |
| `PROMO_PIPS_MAX` | 5 | pips | 3 to 7 | design |
| `CIV_SHARED_OFFSET` | (-46, +10) | px from the surface point | ± 12 | design |
| `RESOURCE_OFFSET` | (+50, +18) | px | ± 12 | design (Civ VI lower-right resource icon) |
| `MEDALLION_OFFSET` | (+58, -22) | px | ± 12 | design |
| `PILLAGE_OFFSET` | (-60, -30) | px | ± 12 | design |
| `BORDER_WIDTH`, `BORDER_INSET` | 4, 5 | px | 3 to 8, 3 to 8 | `engine-art.md` 3.4 |
| `DASH_ON`, `DASH_OFF` | 8, 6 | px | 4 to 12 | design |
| `FOG_UNEXPLORED_COLOUR` | #000000 | colour | fixed | `map.md` table 3.12 |
| `FOG_DIM_ALPHA` | 50 | % | 40 to 60 | `map.md` section 7 |
| `ATLAS_PADDING`, `ATLAS_EXTRUDE` | 2, 1 | px | 2 to 4, 1 to 2 | `engine-art.md` 3.6 |
| `ATLAS_MAX_PAGES` | 4 | 2048² pages | 3 to 4 | ARCH Table 3.16 (96 MB) |
| `MOVE_STEP_MAX_MS` | 1,000 | ms per move step | 600 to 1,500 | design (anti-slog) |
| `LUNGE_OUT_MS`, `LUNGE_BACK_MS` | 150, 150 | ms | 100 to 250 | design |
| `LUNGE_FRACTION_PCT`, `PROJECTILE_ARC_PCT` | 40, 25 | % of the distance | 25 to 50, 15 to 35 | design |
| `PROJECTILE_MS` | 300 | ms | 200 to 500 | design |
| `IMPACT_FLASH_MS` | 120 | ms | 80 to 200 | design |
| `SHAKE_MS`, `SHAKE_PX` | 180, 6 | ms, px | 120 to 300, 3 to 10 | design |
| `DAMAGE_FLOAT_MS`, `DAMAGE_FLOAT_PX` | 900, 40 | ms, px | 600 to 1,500, 20 to 60 | Civ VI damage numbers |
| `HP_TWEEN_MS` | 300 | ms | 150 to 500 | design |
| `DEATH_DELAY_MS`, `DEATH_FADE_MS` | 150, 400 | ms | 0 to 300, 250 to 600 | design |
| `FOUND_RING_MS`, `CITY_FADE_MS`, `BORDER_PULSE_MS` | 600, 400, 800 | ms | 400 to 1,000 | design |
| `FOUND_RING_R0`, `FOUND_RING_R1` | 20, 110 | px | 10 to 40, 80 to 140 | design |
| `REVEAL_FADE_MS` | 250 | ms | 0 to 500 | design |
| `SELECT_PULSE_MS` | 1,200 | ms period | 800 to 2,000 | design |
| `NOTIFY_IN_MS`, `NOTIFY_OUT_MS` | 200, 300 | ms | 100 to 400 | design |
| `NOTIFY_URGENT_PULSES`, `NOTIFY_PULSE_MS` | 2, 500 | count, ms | 1 to 3, 300 to 800 | design |
| `DAMAGE_STATIC_MS`, `REDUCED_FADE_MAX_MS` | 600, 200 | ms | 400 to 1,000, 0 to 300 | WCAG reduced motion |
| `AI_ANIM_BUDGET_MS` | 8,000 | ms per AI phase | 4,000 to 15,000 | ruling B12, anti-slog |
| `SFX_VOICES_MAX` | 12 | voices | 8 to 16 | ARCH-850, `engine-art.md` 3.9 |
| `SFX_COOLDOWN_MS` | 80 | ms | 50 to 150 | ARCH-850 |
| `SFX_RATE_VARY_PCT` | 5 | % | 0 to 8 | `engine-art.md` 3.9 |
| `PAN_MAX` | 0.5 | stereo pan | 0 to 0.8 | design |
| `OFFSCREEN_GAIN_PCT` | 50 | % | 30 to 80 | design |
| `HIDDEN_FADE_MS` | 300 | ms | 100 to 500 | design |
| `MUSIC_FADE_OUT_MS`, `MUSIC_FADE_IN_MS` | 1,000, 1,000 | ms | 500 to 2,000 | `engine-art.md` 3.9 (2 s transition) |
| `MUSIC_GAP_MS` | 3,000 | ms | 0 to 8,000 | Civ VI gaps between tracks |
| `MUSIC_DUCK_PCT`, `DUCK_ATTACK_MS`, `DUCK_RELEASE_MS` | 35, 150, 800 | %, ms, ms | 20 to 60, 50 to 300, 400 to 1,500 | design |
| `MUSIC_FAIL_SKIP_MS`, `MUSIC_FAIL_MAX` | 1,000, 3 | ms, count | fixed | design |
| `NOTIFY_SOUND_GAP_MS` | 1,000 | ms | 500 to 3,000 | design (sound spam) |

ARCH owns `ANIM_MS_PER_TILE` (120), `AI_ANIM_SPEED` (2), `AI_COMBAT_SOUNDS_PER_SECOND` (3), `STRATEGIC_ZOOM`, `DEFAULT_ZOOM`, `ZOOM_MIN`, `ZOOM_MAX` and `CHUNK_SIZE`; this document uses them unchanged.

## 5. Edge cases

| Situation | Outcome |
|---|---|
| A unit stands on Great Barrier Reef or Crater Lake | Water tiles: surface point +16 (ART-120) |
| Woods with a Lumber Mill; bananas with a Plantation on rainforest | The top slot wins (ART-210); `dirt_lumber` shows trees itself |
| A two-tile natural wonder | Both tiles draw their frame; one medallion, on the first tile (ART-420) |
| A city captured or flipped | Frame and border colour change when the queue plays the event; a ring in the new owner's colour (table 3.7) |
| The human acts while steps are queued | Input is never blocked (ARCH-840); the queue keeps playing; Esc or Space completes it |
| The tab is hidden during the AI phase | Steps take 0 ms (ARCH section 5) and no sound starts (ART-910); the turn summary still lists the events |
| A sound file fails to decode | Logged to `__game.errors` in debug builds; that sound is silent; nothing else changes |
| War declared on the human during an era track | Fade to the `war` list within 2 s (ART-970) |
| The last war ends during the gap between tracks | The next track comes from the era list |
| `GameContinued` after a victory | Music returns to the era or war list at the next track end |
| A vendored file changes upstream | SHA-256 mismatch fails `vendor-assets.ts` and `licence:check` L1 |
| A new registry ID without a glyph row | `art:check` fails (ART-350) until a row is added here and in `art/manifest.json` |

## 6. Interactions

- **architecture.md:** ARCH-790 to ARCH-880 (renderer, layout, chunks, camera, animation queue, AI-phase presentation, audio, URL options), Tables 3.13 (layers), 3.15 (`hexToScreen`, `setSetting`, `setCamera`), 3.16 (GPU, start-up), 3.17 (CI `build` job runs `licence:check` and `art:check`), Table 2.3 (`art`, `art:check`, `licence:check`), lanes E, F, G, H (Table 3.2).
- **content-registry.md:** REG-060 (art keyed by ID), every table of section 3 (glyph completeness, ART-350).
- **civilizations.md:** CIV-030 and table 3.8 (owner colours), CIV-820 (emblems).
- **city-states.md:** table 3.1 colour keys and glyphs (flask, lyre, temple, coins, crossed swords, gear).
- **religion.md:** table 3.7 lens colours for religion badges and spread rings.
- **map.md:** MAP-960 and table 3.12 (fog), MAP-680 (natural wonder first tile).
- **tiles-improvements.md:** table 3.2 (feature validity), TILE-330 and table 3.8 (road tiers).
- **units-combat.md:** unit classes, promotion tiers, `CombatResolved` kinds, wall rules.
- **eras-ages.md:** the human's era (playlists, city props), ages (jingles), era-score icon `laurels`.
- **loyalty.md** section 7: the banner's crown glyph is `stat/loyalty` (`crowned-heart`).
- **ui-ux.md:** screens, settings (exposes `animSpeed`, `reduceMotion`, `ownerEmblems`, volumes and mutes), notification kinds and their "sound" and "urgent" flags, the credits screen, badge sizes.
- **victory-flow.md:** `GameEnded` victory types and results (end tracks).
- **testing-balance.md:** includes `art-calibration.png` and the ART screenshots in the visual suite.

## 7. Player-facing information

- No number is shown by this system; badges carry no text. Every badge's tooltip (name, and the Civilopedia link) is `ui-ux.md`'s.
- Settings exposed by `ui-ux.md`: animation speed (Normal, Fast, Fastest), reduce motion, owner emblems (Auto, On, Off), master, music, sound-effect and interface volumes with mutes (ambience hidden while unused).
- The credits screen lists `credits.json` (ART-660).

## 8. AI hooks

None. The AI never reads art or audio, and no rule depends on presentation.

## 9. Test scenarios

1. **Layout.** Given the manifest layout, when `tileToWorld(3, 2)` and `tileToWorld(0, 1)` are computed, then they are (552.0, 159.35) and (92.0, 79.67) ± 0.01, and a frame placed at (552.0, 159.35) has its top-left at (456.5, -7.65).
2. **Remap reference.** Given the pixel #38e9ad and the remap `@plains`, when ART-310 runs, then the output is #b8d96a; given #34d8a0, then #accb63 (each channel ± 1).
3. **Remap key bounds.** Given the stone pixel #c2e5eb and the remap `@plains` (grass key only), then it is unchanged; given #97ffff and `ocean`, then #3fa9c9.
4. **Plinth.** Given a Mine on plains hills at world point (0, 0), when the tile renders, then the base slot draws the flat `grass@plains` frame at (0, 0) and the `building_mine@plains` frame at (0, -10), and a Warrior there has its badge centre at (0, -40).
5. **Water offset.** Given a Legion of Rome (colour 5) on land, then its shield is filled #7B3294 with rim and glyph `roman-shield` in #F0E442; when it embarks onto the coast tile (1, 1) at world point (276, 79.67), then its shield is centred at (276, 65.67) and its rim becomes #3fa9c9 with the `order/embarked` icon.
6. **Draw order.** Given tiles (5, 2) and (2, 3), then (5, 2) draws first; given (4, 3) and (5, 3), then (4, 3) draws first; within a woods-on-hills tile the `grass_hill` base draws before its two tree props.
7. **Move timing.** Given a 4-tile path at speed 1 outside the AI phase, then the move blocks 360 ms; given a 12-tile path, then 90 ms per tile, 990 ms; given the 4-tile path during the AI phase at speed 3, then `floor(120 / 6) x 3` = 60 ms.
8. **Melee timeline.** Given a melee combat that kills the defender at speed 1, then the sound plays and damage numbers appear at 150 ms, the death fade runs 300 to 700 ms, and the next step starts at 700 ms.
9. **Combat sound.** Given a seen `CombatResolved` with a Crossbowman attacker, then `RecordingAudioEngine` records `sfx.crossbow` at that event's impact cue; given a Renaissance-era city strike, then `sfx.cannon`.
10. **AI cap.** Given five seen combats whose impacts fall at 0, 100, 200, 300 and 400 ms of the AI phase, then three combat sounds are recorded; a sixth at 1,050 ms plays.
11. **Cooldown and voices.** Given two `ui.click` requests 50 ms apart, then one plays; given 12 playing priority-1 sounds and a new priority-2 sound, then the oldest priority-1 sound stops and the new one plays; given 12 priority-3 sounds and a new priority-1 sound, then it is dropped.
12. **Music.** Given the human in the Classical era with a track playing, when `CivEraEntered` (Medieval) arrives, then the track continues and the next track is from `medieval`; when an AI major declares war on the human, then within 2,000 ms a `war` track plays.
13. **Shuffle.** Given `war` with injected random order [Crusade, Five Armies, Heroic Age, Black Vortex] and a refill shuffle starting with Black Vortex, then the second cycle starts with its second track.
14. **Licence check.** Given a `sources.json` entry with licence `CC-BY-NC-4.0`, then `licence:check` fails with `ERROR licence:L2:`; given a file in `vendor/kenney/` with no entry, then `ERROR licence:L1:`.
15. **Credits.** Given the 3.6 tables, then the icon credit names exactly the folders used (Carl Olsen, Caro Asercion, Cathelineau, DarkZaitzev, Delapouite, HeavenlyDog, Lorc, Lord Berandas, Pierre Leducq, Quoting, Sbed, Skoll, Willdabeast as CC BY 3.0; Zeromancer as CC0); replacing `catapult` and `defensive-wall` with Lorc glyphs removes HeavenlyDog.
16. **Glyph validity.** Given `unit.warrior` mapped to `castle`, then `art:check` fails with ART-360; given `res.salt` mapped to `wheat` (already `res.wheat`), then it fails with ART-370.
17. **Calibration.** Given the vendored `grass_N.png`, then centre x 255.5, top vertex 290, widest row 316 with span 184, and 290 + 53.12 - 176 = 167.12 matches the anchor within 2 px.
18. **Fog.** Given an unexplored tile, then no sprite of it exists in any layer; given a fogged Farm, then its snapshot frame is drawn with a black 50% top-face and slab polygon over it and no unit badge.

## 10. Out of scope

- Animated unit models, leader portraits or 3D leaders (leaders are glyph medallions); wonder movies; voice-over; unit acknowledgement voices.
- Civ VI's layered per-civilization themes; ambience loops (bus reserved, no licence-clean source); dynamic weather, day and night, animated water.
- The Kenney Pirate, Castle, Space and City kits and any GLTF re-render tool (`engine-art.md` 4); the Hexagon Pack fallback unless ART-050 applies.
- Railways, air units, nuclear effects, Spaceport and other cut content (REG section 10).
- Touch input, map wrap and multiplayer presentation.

## 11. Derivation

- **Direction, geometry, crop, anchors, fallback:** `research/engine-art.md` 1.5, 3.3, 3.10 (measured renders); re-measured palettes this session (`research/_work/spec/art-audio/scripts/palette2.py`): grass tops hue 156 to 162, foliage 156 to 170 at lightness 0.37 to 0.54, water 168 to 180 at lightness 0.69 to 0.80, stone 186 to 190, roofs 222. A hue window alone (the research's ±18°) would recolour stone with water and foliage with grass, hence saturation and lightness bounds and the lightness shift of ART-310 (the research's "keep lightness" cannot turn grass into snow).
- **Plinth:** kit buildings are full tiles that cover the hill model; the research did not resolve this, and Civ VI players' top art complaint is unreadable hills, so hills under buildings keep a taller slab.
- **No Pirate Kit palms:** the research proposed them for rainforest but also warned that other kits' cameras differ; a recoloured forest plus extra trees reads as jungle with one pack.
- **Glyph sources and ART-360:** the iconify package collapses 63 duplicate names, so credits would be wrong for those; replacements: crown → `crowned-heart` (loyalty), coins → `two-coins` (gold), `coins-pile` (trade city-states), sun → `cheerful` (amenities, Civ VI's smiley).
- **Unit and badge sizes:** 0.39 to 0.42 of hex width (`engine-art.md` 3.5) answers "hulking units"; Civ VI's unit flags and resource circles are the model.
- **Audio engine, buses, voices, cooldown, MP3, loudness:** `engine-art.md` 3.9 and 1.6 (Safari Ogg support, 74 MB decoded track). One music element (ARCH-850) turns the research's 2 s crossfade into a 1 s fade-out and 1 s fade-in.
- **Sound picks:** the research table, completed for every ARCH event with an S consumer; Unciv's `horse.mp3` ("part of" mixed sources) and `construction.mp3` (uncertain mapping in Unciv's credits) are avoided in favour of Kenney CC0 files; Unciv `docs/Credits.md` at the pinned commit gives every origin.
- **Music:** era playlists from `engine-art.md` 3.9 (verified in `pieces.json`); menu, end tracks and their lengths chosen from the same catalogue (Reign, Fanfare for Space, Egmont Overture Finale, News of Sorrow). Era-driven change mirrors Civ VI's evolving themes; the war list follows Civ V and VI war music. Music totals 101:45 (about 85 MB at 112 kbps), streamed per track.
- **Timings:** `ANIM_MS_PER_TILE` and AI 2x from `tech-arch.md` 3.7; the per-step cap, off-screen skipping and the AI budget answer the slog complaint (`player-feedback.md`, ruling B12).

## 12. Tuning notes

- Nightly performance spec: watch `__game.perf.sprites` (≤ 2,400) and frame p95; if exceeded, merge badge rim and fill into one frame first.
- Contact sheet review at the first human checkpoint: remap targets (plains, tundra, marsh, rainforest), `HILL_PLINTH_PX` and prop offsets are the first values to move.
- Playtests: if AI turns feel slow, lower `AI_ANIM_BUDGET_MS` before changing `AI_ANIM_SPEED`; if combat outcomes are missed, raise `DAMAGE_FLOAT_MS`.
- Audio: if players mute music, try `volMusic` 50 and `MUSIC_GAP_MS` 6,000; if notification sounds annoy, raise `NOTIFY_SOUND_GAP_MS`.
- `art/build-report.json`: if atlas pages exceed 3, lower `GLYPH_RASTER_PX` to 80 before adding a page.
