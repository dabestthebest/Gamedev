# Engine, technology stack, art packs and audio

Research date 2026-11-30. Flags: **V** = confirmed in a source read this session; **M** = measured this session from downloaded files (scripts in `research/_work/engine-art/scripts/`); **U** = recalled, not confirmed. Architecture, UI screens and the test plan are in `tech-arch.md`; this report fixes the stack, the art and the audio, and the numbers that report left open.

Access notes: kenney.nl returns **HTTP 403 to curl** (pages and downloads); OpenGameArt returned 403 to every fetch. Kenney files were inspected through the CC0 mirror `ETdoFresh/kenney.nl` (commit `45df48c4d45f8716216b1a9e22df0b69cd9f5932`) and the npm repackage of the Hexagon Pack.

## 1. Source reference

### 1.1 Stack options

| Option | Facts that decide it | Source | Flag |
|---|---|---|---|
| (a) HTML + Canvas 2D + vanilla JS | No build step. Canvas 2D needs manual batching, offscreen chunk caches and integer coordinates. No types for a rules engine of about 40k lines changed through many agent PRs | MDN/web.dev (via tech-arch 1.4) | V |
| (b) TypeScript + Vite + PixiJS + DOM UI | PixiJS 8.23.0 (MIT, released 2026-11-11). Its WebGL renderer is "Recommended". WebGPU and Canvas renderers are both "Experimental"; the Canvas renderer arrived in 8.16.0 (2026-02-04) and "handles core use cases: sprites, graphics, text, and basic filters". `preference: ['webgl','canvas']` blocks the other renderers | pixijs.com renderers guide; 8.16.0 blog | V |
| (b) | Vite 8.4.0 bundles with Rolldown (dependency `rolldown ~1.3.2`) and needs Node ^20.19 or >=22.12. Vitest 5.1.2 needs Node ^22.12, ^24 or >=26 | npm registry | V |
| (b) | TypeScript 7.0 is a native Go port that "does not ship with an API" (expected in 7.1). typescript-eslint 8.74.0 peers on `typescript >=4.8.4 <6.1.0`. The TypeScript team recommends aliasing `typescript` to `@typescript/typescript6` for such tools; Svelte and Vue tooling "will need to continue using TypeScript 6.0 for now" | TS 7.0 announcement; npm | V |
| (c) Phaser | Phaser 4.0.0 shipped 2026-04-10; current 4.2.1. It has a new WebGL renderer ("render nodes"), and its Canvas renderer is "deprecated". Phaser has scenes, tweens and input, but no layout or widget system, so the many 4X screens would still be DOM | Phaser changelog, migration guide, news | V |
| (d) Godot 4 | Latest stable 4.7.2 (2026-08-18). Web export targets "WebGL 2.0 (using the Compatibility rendering method)" only. "Projects written in C# using Godot 4 currently cannot be exported to the web", so the game would be GDScript only. Single-threaded export is the default; threaded export needs COOP/COEP headers. Safari has WebGL 2 issues. CLI has `--headless` and `--export-release`, but "export templates must be installed" | Godot 4.7 docs (web export, command line) | V |
| (d) | The `.wasm` "compresses … down to around a quarter of its original size with gzip"; there is no absolute size in the docs. Tests need a third-party framework (GUT or gdUnit4) | Godot docs | V; test frameworks U |
| (e) Unity 6 | Editor-centric YAML scenes with GUID `.meta` files; CI needs licence activation (GameCI); WebGL builds are slow and large | — | U |

### 1.2 Versions checked on the npm registry today (exact pins; "≥14 days" = newest release at least two weeks old)

| Package | Latest | Pin (≥14 days) | Licence |
|---|---|---|---|
| pixi.js | 8.23.0 | 8.23.0 | MIT |
| vite | 8.4.0 (2026-11-26) | 8.3.8 | MIT |
| typescript | 7.0.2; 6.0.3 is the newest 6.x | **6.0.3** (see 3.1) | Apache-2.0 |
| vitest | 5.1.2 | 5.1.0 | MIT |
| @playwright/test | 1.65.1 | 1.65.1 | Apache-2.0 |
| preact / @preact/signals / @preact/preset-vite | 11.2.0 / 2.11.4 / 2.10.6 | same | MIT |
| eslint / typescript-eslint / prettier | 10.16.0 / 8.74.0 / 3.10.1 | 10.15.0 / 8.73.0 / 3.10.1 | MIT |
| sharp / maxrects-packer | 0.35.6 / 3.0.0 | 0.35.5 / 3.0.0 | Apache-2.0 / MIT |
| @iconify-json/game-icons | 1.2.4 (4,133 icons) | 1.2.4 | CC-BY-3.0 |
| @fontsource/cinzel, @fontsource-variable/inter | 5.3.0 | 5.3.0 | OFL-1.1 |
| Optional: pixi-viewport, @pixi/sound, @assetpack/core, howler, phaser | 7.0.3, 6.0.3, 1.7.0 (2025-11-07), 2.2.4 (2023-09-19), 4.2.1 | — | MIT |
| Node.js | v26.13.1 "Lithium" is Active LTS; v24.22.3 "Krypton" is LTS | Node 26 | — |

Preact 11.0.0 came out on 2026-09-30. Its upgrade guide says it "aims to be a minimally breaking upgrade". The beta notes list the removal of the automatic `px` suffix on numeric styles and the move of `defaultProps` to `preact/compat` (V).

### 1.3 Comparable projects

| Project | Stack | Flag |
|---|---|---|
| freeciv-web (2,220 stars, AGPL client) | JS client with a "2D version with isometric graphics and a 3D WebGL version" (Three.js); Java/Tomcat web app; C server | V |
| Unciv (11,683 stars, MPL-2.0, version 5.0.4) | Kotlin + libGDX. Map art is the "Fantasy Hex" tileset (CuddlyClover, CC BY 4.0) and HexaRealm (CC BY-SA 3.0). Icons come one by one from the Noun Project (CC BY 3.0), with about 900 lines of per-icon credits. Sounds come from Freesound (CC0, CC BY 3.0, CC BY 4.0). Music is one incompetech track | V |
| civ-clone | TypeScript; engine separate from the renderer, running in a Worker (tech-arch 1.3) | V |
| Small 2026 GitHub civ-likes | hexfolk (TypeScript + Canvas 2D), hexhold (plain HTML/JS), hex-empire (Three.js), lorciv. Each has 0–2 stars; none is at our scope | V |

### 1.4 Art packs

| Pack | URL | Licence / attribution | Contents | Tile, orientation | Style | Flag |
|---|---|---|---|---|---|---|
| **Kenney Hexagon Kit** (3D, v1.0 2020; v2.0 adds a colour map and variants) | kenney.nl/assets/hexagon-kit | CC0; "crediting … not mandatory" | 63 models (GLTF, OBJ, FBX, DAE, STL), each pre-rendered in 8 isometric directions (504 PNG) plus side views. **Bases:** grass, dirt, sand, stone, water. **Variants:** grass_forest, grass_hill, stone_hill, stone_mountain, stone_rocks, sand_rocks, water_rocks, water_island, dirt_lumber. **Road and river pieces:** 15 of each (straight, corners, crossings, intersections A–H). **Buildings:** cabin, castle, dock, farm, house, market, mill, mine, sheep, smelter, tower, village, wall, water. **Props:** boat, house, houseLarge, mill, tower, tree, wallTower | 512×512 canvas; hex 184 px wide; **pointy-top**, vertically squashed about 0.5 (1.5) | Low-poly diorama: teal grass, orange soil, cyan water | V/M |
| Kenney Hexagon Pack (2D, 2015) | kenney.nl/assets/hexagon-pack | CC0; "Credit … would be nice but is not mandatory" | 95 terrain hexes, all variants of dirt, grass, mars, sand and stone. **No water, snow or hills.** 65 building hexes (medieval, mill/industrial, modern, military, sci-fi, western). 152 objects (pine and round trees, rocks, cactus, crystals, castles, windmill, farm, mine, rocket). SVG source included | 120×140, **pointy-top**, top-down | Flat vector cartoon | V/M |
| Kenney Castle / Pirate / Space / Fantasy Town / Car kits | kenney.nl | CC0 | Pre-rendered in the same family. Castle: siege ballista, catapult, ram, tower, trebuchet; knights. Pirate: ship_light/dark, boats, cannonMobile, palms. Space: spaceCraft 1–6, satellite dishes. Fantasy Town: watermill, windmill, stalls | Renders are trimmed, and their cameras differ from the Hexagon Kit's (the pirate ship's N view shows the stern) | Same family | M |
| Kenney Medieval RTS; Hexagon Tiles (93×) | kenney.nl | CC0 | Square tiles and 24 tiny units; stacked-block hexes | square; iso columns | Flat; platformer | M |
| Kenney Board Game Icons; Game Icons; UI Pack | kenney.nl | CC0 | 250 icons (cards, dice, pieces); 105 gamepad and UI prompts; 430 UI elements (v2.0 "completely remade") | — | Flat | V |
| **game-icons.net** | game-icons.net; github.com/game-icons/icons (commit 82d94881…) | CC BY 3.0 (a few authors CC0). Credit the authors; for video games "the mention can be accessible from a menu" | 4,133 monochrome 512×512 SVGs in one folder per author (lorc, delapouite, …) | — | Silhouette glyphs | V |
| Screaming Brain Studios "Hex Tiles – Realistic" | screamingbrainstudios.itch.io/hex-tiles-realistic | CC0 | 186 seamless tiles: desert, volcanic, forest, lava, grassy, dirt, water, rocky; 7 outline styles | 128×144 "thick", 128×128 flat (height > width → pointy-top) | Painted, realistic | V |
| CuddlyClover "Fantasy Hex Tiles" | cuddlyclover.itch.io/fantasy-hex-tiles | CC BY 4.0 | Biomes with hilly and wooded variants, jungle, rivers and roads, ports, ruins | 32×28 spacing (32×48 image); a commenter says flat-top | Pixel art | V |
| Freeciv Hexemplio / Toonhex / Hex-2 | github.com/freeciv/freeciv `data/` | GPL-2.0+ (repo COPYING); authors not listed per tileset | Full civ sets | Iso-hex 126×64; Hex-2 overhead 40×72 | Amplio-like | V |
| Wesnoth terrain | github.com/wesnoth/wesnoth | copyrights.csv: 343 entries GPL v2+, 48 CC BY-SA 4.0, 5 CC0 | Fantasy hex terrain and units | flat-top 72 px (U) | Painted fantasy | V/U |

### 1.5 Hexagon Kit renders, measured (M)

| Fact | Value |
|---|---|
| Canvas | Every render is 512×512 with the same placement: hex x 164–347 (184 px), slab bottom vertex y = 427 |
| Orientation | The widest row is 26 px below the top vertex, which matches pointy-top with a vertical factor of about 0.49 (a flat-top hex would be widest at its middle) |
| Heights | Land top vertex y = 290 (slab about 31 px); water top vertex y = 306 (about 15 px), so land stands 16 px above water. Tallest sprite: stone_mountain, top y = 191 |
| Road pieces | path_* are separate overlays (path_straight bbox y 359–392); only 8 camera yaws are available, so a piece cannot be rotated in 60° steps |
| Colour | Indexed PNGs (232–256 palette entries plus tRNS). Grass #35dda4, soil #f99060, water #98ffff, stone #92acb0/#bddee5 |

### 1.6 Audio sources

| Source | Licence | Contents | Flag |
|---|---|---|---|
| Kenney Interface Sounds (100), UI Audio (50), Impact Sounds (130), RPG Audio (50), Music Jingles (85) | CC0 | `.ogg`. Interface: back, bong, click, close, confirmation, drop, error, open, pluck, select, switch, tick, toggle. Impact: metal, wood, plate, punch, mining, footsteps. RPG: coins, book, chop, cloth, door, knife. Jingles: HIT, NES, PIZZI, SAX and STEEL series | V |
| Unciv `android/assets/sounds` (commit 18b8feb8…) | Per file (Credits.md). **CC0:** arrow, crossbow, metalhit, horse, machinegun, tankshot, shipguns, coin, whoosh, upgrade, chimes, choir, policy, paper, throw, setup, missile, wagon, click. **CC BY 3.0/4.0:** cannon, cavalry, nonmetalhit, shot, fortify, construction, artillery, bombard, promote, notification1/2 | Short MP3s, 3–37 KB | V |
| incompetech (Kevin MacLeod) | CC BY 4.0 (agent page: `creativecommons.org/licenses/by/4.0/`); "Requires that you credit the music". Catalogue: `incompetech.com/music/royalty-free/pieces.json` (1,443 tracks); MP3s under `/mp3-royaltyfree/` | Track metadata in 3.9 | V |
| Scott Buckley | CC BY 4.0 for MP3 downloads; credit "[Track] by Scott Buckley – released under CC-BY 4.0. www.scottbuckley.com.au"; must be "synchronised with other media" | Cinematic orchestral | V |
| FreePD.com | Closed ("hosting and maintenance … have ceased") | — | V |
| Pixabay music | Pixabay Content License is "proprietary" (Unciv credits) | — | V |

Platform audio facts. Autoplay is allowed only once "the user has interacted with the site" (MDN, V); an AudioContext created earlier starts `suspended` and must be resumed in a gesture (U). caniuse lists Ogg Vorbis as partial in Safari 14.1–18.3 and full only from 18.4 (V). MP3 plays everywhere (U). A decoded Web Audio buffer is 32-bit float, so a 3.5-minute stereo 44.1 kHz track takes 210 × 44,100 × 2 × 4 B = **74 MB** (arithmetic).

## 2. Player feedback

- **Civ VI art splits players, and readability is the concrete complaint** (CivFanatics "Civ 6's Art Style – Do You Like It?", page 1: 4 like, 4 dislike, 2 mixed). Points:
  - Hills: "I can't tell if a hill is actually a hill"; "hills I have to squint to see"; "the Hills should be more hilly" (three posters).
  - Districts "look like little playgrounds".
  - "enormous, hulking units that tower over buildings"; map models "a bit too oversized".
  - Praise: "bright, vivid color palettes".
  - A search-result summary of another thread: "the map's strategic view turned out to be really attractive and readable".
- **Unciv: the art is liked, the UI is not** (GamingOnLinux comments; itch.io; store summaries):
  - "I love the game art but the UI is extremely clunky and overbearing";
  - "pixel art graphics looks very good but vector interface is terrible";
  - simple graphics praised: "Much clearer, much more readable, much faster"; "I actually _prefer_ these simple graphics in strategy games";
  - the opposite view: "a game feels more fun when you think it looks more beautiful".
  - `player-feedback.md`: Unciv 56% positive against Polytopia 95%; lesson "DON'T port full Civ rules onto a thin UI".
- **Civ music is praised as a top feature** (consensus). PC Gamer: "Civ 6's music evolves alongside your cities, and it's one of its best features". CivFanatics "Music of Civ VI": "the one area that never fails to impress". Search summaries say each civ theme gains instruments and layers each era (S).
- **Civ VII launch UI** and Civ VI's hidden information: see tech-arch section 2.

## 3. Recommendations for our game

### 3.1 Stack (firm): option (b), a static web app in TypeScript

This meets "HTML ONLY if it's achievable": the output is a static HTML/JS/asset bundle, deployable to any static host.

| Layer | Choice (pin) | Why |
|---|---|---|
| Language | **TypeScript 6.0.3**, `strict`, `noUncheckedIndexedAccess` | typescript-eslint requires TS <6.1. TS 7 has no API yet. Optionally add `"@typescript/native": "npm:typescript@7.0.2"` later for a faster `tsc --noEmit` in CI |
| Build / dev | **Vite 8.3.8**, Node 26 LTS (`engines >=24`) | Text config; one command each for dev, build and preview |
| Map renderer | **pixi.js 8.23.0**, `preference: ['webgl','canvas']` | Batched sprites with mipmaps. Canvas fallback for odd GPUs and CI. Avoid the experimental WebGPU renderer |
| UI | **Preact 11.2.0 + @preact/signals 2.11.4 + @preact/preset-vite 2.10.6**; plain CSS modules | React-style JSX, the most familiar UI code for agents. Signals map to tech-arch's `controller.version`. 20+ screens are DOM, so text, tooltips, scrolling and accessibility come free |
| Camera | Own `Camera` class (pan, zoom at cursor, clamp, `setCamera(q,r,z)`); pixi-viewport 7.0.3 only if needed | Fewer dependencies; deterministic for tests |
| Tests | Vitest 5.1.0 (Node environment) for rules and AI; Playwright 1.65.1 for smoke and screenshots | tech-arch 3.13 |
| Lint / format | ESLint 10.15 + typescript-eslint 8.73 + Prettier 3.10.1; import boundaries enforced (rules never import `client/`) | Keeps the rules engine pure |
| Assets | `tools/build-art.ts` using **sharp 0.35.5 + maxrects-packer 3.0.0** (3.6) | Deterministic, small, no ffmpeg binary in CI |
| Audio | Own `AudioEngine` over Web Audio plus one streaming `<audio>` element (3.9) | Howler 2.2.4 has had no release since 2023 |
| Fonts | @fontsource/cinzel (headings), @fontsource-variable/inter (body), self-hosted | No network calls in tests |

**Gotchas to write into the agent instructions:**
- Preact 11 adds no automatic `px`, so always write CSS lengths as strings.
- Never import `typescript` at runtime.
- Set `autoGenerateMipmaps` on map textures.
- Enable `cullable` on chunk containers (culling is off by default in Pixi v8; tech-arch 1.4).

### 3.2 Scoring (1–5, higher is better)

| Criterion | (a) Canvas+JS | **(b) TS+Vite+Pixi+Preact** | (c) Phaser 4 | (d) Godot 4.7 web | (e) Unity |
|---|---|---|---|---|---|
| Agent fit (text files, CLI, no editor) | 4 | **5** | 4 | 3 (editor import step, templates) | 1 |
| Interface tooling for 20+ screens | 3 (hand DOM) | **5** | 3 (DOM overlay anyway) | 4 (Control nodes) | 3 |
| Map performance, 80×50 × 4–6 sprites | 3 | **5** | 5 | 4 | 4 |
| Pure-rules unit tests and AI simulations in CI | 3 (no types) | **5** | 4 | 3 (GUT, GDScript) | 2 |
| Screenshot end-to-end tests | 4 | **5** | 4 | 2 | 1 |
| Static deploy, size, Safari | 5 | **5** | 5 | 3 (WebGL2 only, large wasm) | 2 |
| **Total** | 22 | **30** | 25 | 19 | 13 |

### 3.3 Art direction (one coherent look)

**"Low-poly diorama map, flat-glyph UI."**
- Map terrain, features, improvements and settlements: Kenney Hexagon Kit renders (CC0).
- Everything the kit lacks (units, districts, wonders, resources, techs, policies, religion, great people, city-states, leaders): **game-icons.net glyphs** on a small set of consistent badge shapes.
- UI: CSS panels.

Why this direction:
- It is the only free pack with water, hills, mountains, forest and civ-style improvements in one style.
- The raised hill and mountain models answer the Civ VI hill complaint.
- Glyph tokens copy Civ VI's own unit flags and resource circles, and they read at every zoom level.
- The glyph set covers galley to battleship and catapult to tank.
- The Hexagon Pack is the fallback (3.10).

**Hex geometry (derived from 1.5):**
- **Pointy-top, odd-r offset storage** (matches tech-arch 1.1 and Civ V).
- World units = native render pixels.
- Layout `size = (Rx, Ry) = (106.23, 53.12)`, where Rx = 184/√3 and Ry = Rx·0.5. Column step 184; row step 1.5·Ry = 79.7; Red Blob pointy matrices otherwise unchanged.
- An 80×50 map is about 14,812 × 4,150 world px.
- Default zoom 0.6 (hex 110 screen px wide; Civ-like density of about 17 hexes across 1,920 px). Zoom range 0.3–1.0.
- Below 0.3, switch to the **strategic view**: flat hexes coloured by terrain, owner borders, glyphs only. It doubles as the minimap renderer and as the cheap renderer for the whole-map view.
- Draw order: rows north to south; inside a row, base, then prop, then improvement. Then roads, rivers and borders (as Graphics on the ground plane), then resource icons, unit tokens (always above terrain), fog, banners and effects.
- Calibration test: a debug screenshot draws hex outlines over every base sprite. CI fails if the measured top-face centre is off by more than 2 px.

**Sprite crop (build tool):**
- Every terrain or improvement render is cropped to the same window, x ∈ [160,352), y ∈ [176,432), giving 192×256.
- Land top-face centre = (95.5, 167); anchor (0.497, 0.652). Water bases use the same anchor and so sit 16 px lower, which gives the intended coast step.
- Keep native resolution: about 130 sprites × 192×256 × 4 B ≈ 25 MB GPU, two 2048² pages. GPU mipmaps handle zooming out.

### 3.4 Map element → sprite (Kenney Hexagon Kit v1.0, `Isometric/*_N.png`)

| Element | Source and transform |
|---|---|
| Grassland / plains / desert | grass / grass with palette hue shifted to yellow-green (#b8d96a) / sand |
| Tundra / snow | grass remapped to grey-green (#9fb8a8) / to white (#eef6f8), soil kept |
| Coast / ocean / lake | water / water darkened to #3fa9c9 / water with a lighter rim drawn in code |
| Reef, ice | water_rocks; water remapped to white |
| Hills / mountains | grass_hill (stone_hill on desert or tundra, remapped) / stone_mountain |
| Woods / rainforest / marsh | grass_forest / forest remapped to #1f8a5a with palm props (Pirate Kit) / grass plus reed glyph decal |
| Floodplains, oasis | sand with a green tint band / water_island remapped onto sand |
| Farm, mine, pasture, lumber mill, quarry, camp, fishing boats | building_farm, building_mine, building_sheep, dirt_lumber, stone_rocks, building_cabin, unit_boat on water |
| Plantation | building_farm remapped to bright green, plus the resource glyph |
| Fort / encampment walls | building_wall + unit_wallTower |
| City centre | Pop 1–4: building_village. Pop 5+: building_house + unit_houseLarge. Capital: building_castle. Industrial and modern: add the building_smelter prop. City walls: building_wall ring |
| Tribal village; barbarian camp | building_cabin; unit_wallTower remapped to dark red, plus a red flag glyph |
| City-state | building_village + city-state colour banner + type glyph |
| Roads, railways | **Procedural** Bezier strokes from the tile centre to the midpoints of linked edges on the ground plane. Road #e8875a with a #b96948 casing; railway #5b4a3f with ties |
| Rivers (on edges, Civ V/VI) | **Procedural** 6 px #6fd3f0 stroke with a 2 px #3fa9c9 edge along hex edges, width growing downstream. Kit river tiles are not used |
| Borders, fog | Owner-colour inset polyline on the ground plane (dashed when borders are open); fog is a dark polygon over the top face and slab, dimmed 50% when explored |
| Natural wonders | Base (mountain, water or sand) remapped to a signature colour + a 1.3× gold glyph medallion |

Palette remap rule: for each palette entry, convert to HSL. If the hue is within ±18° of the source key (grass 160°, water 180°, soil 19°), set the target hue and saturation and keep lightness. Re-encode as indexed PNG. About 60 lines; unit-tested on palette arrays.

### 3.5 Gap-filling system (all glyphs from game-icons, rasterised white at 96 px)

| Need (no pack supplies) | Shape | Example glyphs (exist in the collection; checked today) |
|---|---|---|
| Units, all eras | **Military:** heater-shield token. **Civilian:** circle. Fill is the civ primary colour, rim and glyph the civ secondary; diameter 0.42 × hex width; HP bar below; promotion pips; civilian sits small at lower left when sharing a tile | warrior `stone-spear`, archer `bowman`, spearman `spears`, swordsman `swordman`, horseman `horse-head`, knight `mounted-knight`, catapult `catapult`, trebuchet `trebuchet`, crossbow `crossbow`, pikeman `pikeman`, musketman `musket`, cannon `cannon`, cavalry `cavalry`, rifleman `rifle`, machine gun `machine-gun`, tank `tank`, biplane `biplane`, fighter `jet-fighter`, bomber `bomber`, galley `galley`, trireme `trireme`, caravel `caravel`, galleon `galleon`, ironclad `iron-hulled-warship`, battleship `battleship`, submarine `submarine`, carrier `carrier`, settler `flying-flag`, builder `hammer-nails`, trader `caravan`, missionary `scroll-unfurled`, great person `laurel-crown` |
| Districts | District-colour hex plate inset on the base + 1–3 kit props + a glyph medallion above the tile (Civ VI-style district icon) | campus `graduate-cap`, holy site `holy-symbol`/`pagoda`, theatre `theater`, commercial `coins` (+ building_market), harbour `anchor` (+ building_dock), industrial `factory` (+ building_smelter), encampment `barracks-tent` (+ building_wall), aqueduct `aqueduct`, spaceport `rocket` |
| Wonders | Gold hexagon medallion on the tile + a stock prop | `great-pyramid`, `egyptian-pyramids`, `mayan-pyramid`, `greek-temple`, `obelisk`, `egyptian-sphinx`, `lighthouse`, `castle`, `tower-bridge`, `clock-tower`, `pisa-tower` |
| Resources | White circle with a coloured ring (bonus grey, luxury purple, strategic red) | `wheat`, `cow`, `sheep`, `deer`, `banana`, `fishing`, `sperm-whale`, `grapes`, `wine-bottle`, `cotton-flower`, `incense`, `ivory-tusks`, `hot-spices`, `gems`, `gold-bar`, `horseshoe`, `anvil`, `coal-wagon`, `oil-drum`, `radioactive` |
| Yields and stats | Inline SVG sprite in the UI; atlas glyphs on the map | food `wheat`, production `gear-hammer`, gold `coins`, science `atom`, culture `theater`, faith `dove`, housing `family-house`, amenities `sun`, loyalty `crown`, era score `laurels` |
| Techs, policies, beliefs, great people, era screens | Square rounded tile, era or tree colour, glyph | `light-bulb`, `telescope`, `compass`, `steam`, `railway`, `scroll-quill`, `open-book`, `prayer`, `meditation`, `ankh`, `peace-dove` |
| Leader portraits | **Medallion:** civ colours, a helmet or crown glyph (`spartan-helmet`, `centurion-helmet`, `samurai-helmet`, `viking-head`, `queen-crown`, `roman-toga`), leader name and civ emblem. Optional later: public-domain portraits (Wikimedia PD-Art) duotoned to the civ colours at build time, each licence recorded | — |
| Civ colours | 6 civs + barbarians + city-states. Start from Okabe–Ito (#E69F00, #56B4E9, #009E73, #F0E442, #0072B2, #D55E00, #CC79A7; U), each paired with a light or dark secondary. Draw borders with a 1 px dark outline because grass is teal | — |

Consistency rules:
- One glyph library only (no Noun Project mix, which is what made Unciv's 900-line credits).
- White glyph at 60% of the badge.
- No text inside badges.
- Era progression shows through glyph changes, not new art.

### 3.6 Fetch, vendor and build (agent procedure)

1. `vendor/kenney/hexagon-kit-1.0/`: fetch only `Isometric/*_N.png` (63), `Models/GLTF format/*` (for possible re-rendering) and `License.txt` from `https://raw.githubusercontent.com/ETdoFresh/kenney.nl/45df48c4d45f8716216b1a9e22df0b69cd9f5932/kenney_hexagonkit_1/…`. Do the same for `kenney_piratekit_1.1/Isometric/palm_*` and the Kenney audio folders (3.9). CC0 permits the mirror. kenney.nl 403s scripts, so a human may instead drop the official zip into `vendor/`.
2. `vendor/game-icons/`: fetch each needed SVG from `https://raw.githubusercontent.com/game-icons/icons/82d948812bfe3f269ef8f731dcdb07b08160edc4/<author>/<id>.svg`. Resolve the author once from the recursive git tree, because the contents API caps listings at 1,000 entries (lorc). Also fetch `license.txt`.
3. `vendor/unciv-sounds/`, `vendor/music/`: see 3.9.
4. Write `art/manifest.json` (hand-edited data): `{id, src, crop, remap?, anchor, atlas: "map"|"icons"}`. Write `art/sources.json` with one entry per vendored file: `{path, url, author, licence, modified}`.
5. `npm run art` (= `tools/build-art.ts`):
   - sharp crop and palette remap;
   - glyph rasterise (white, 96 px, 2 px dark stroke for the map atlas);
   - maxrects 2048² pages, padding 2, extrude 1, sorted input;
   - write Pixi spritesheet JSON with per-frame anchors to `public/assets/atlas/`;
   - write `public/assets/ui-icons.svg` (symbol sprite);
   - write `src/generated/credits.json` and `CREDITS.md`;
   - write `art/contact-sheet.png` for PR review.
   Commit the outputs. CI runs `art:check`: regenerate, then compare the JSON and manifest hashes.
6. Credits screen (main menu): "Icons by Lorc, Delapouite, … (only authors actually used), game-icons.net, CC BY 3.0, recoloured and rasterised"; "Kevin MacLeod (incompetech.com), CC BY 4.0", per track; CC BY sound authors per file; Kenney and CC0 authors as courtesy. A licence test fails CI if any shipped file lacks a `sources.json` entry or uses an NC/ND/GPL licence.

### 3.7 Rendering budget

| Item | Number |
|---|---|
| Sprites per tile | base 1 + prop or improvement 0–2 + resource 0–1 + units 0–2 (roads, rivers, borders are Graphics) |
| Visible at zoom 0.6, 1920×1080 | about 17 × 23 = 400 tiles → ≤2,400 sprites (cull by 8×8-tile chunk containers) |
| Whole map | Strategic view below zoom 0.3 (4,000 flat polygons, cached as one texture per chunk) |
| Chunk cache size | 8×8 tiles ≈ 1,564 × 640 world px; ≤1,000 px at zoom 0.6, under the 2,048/4,096 texture limits in tech-arch |
| Target | rAF p95 ≤ 16.7 ms on desktop; CI gate 33 ms (tech-arch) |

### 3.8 UI look

- Dark slate panels (#1b2633 background, #2a3a4c raised, #e8eef2 text).
- Accents from the map palette: teal #35dda4 for positive values, orange #f99060 for warnings, gold #f2c14e for culture victory.
- Headings in Cinzel, body in Inter at 14 px; UI scale 75–150% (tech-arch).
- No bitmap UI frames, because the Kenney UI Pack's style clashes with the diorama.

### 3.9 Audio

**Playback engine (`client/audio`):**
- One AudioContext, created lazily and `resume()`d on the first pointer or key event.
- Bus GainNodes: master → music, sfx, ui, ambience. Volumes and mutes are persisted in settings.
- SFX: decoded AudioBuffers, mono 44.1 kHz (176 KB/s decoded); at most 12 voices; 80 ms per-sound cooldown; ±5% random `playbackRate`; batched AI-turn events play at most 3 combat sounds per second.
- Music: one streaming `HTMLAudioElement` through `MediaElementAudioSourceNode` (decoding a track would cost 74 MB); 2 s crossfade; random order without repeats; switch to the war playlist while at war with a major civ.
- `?noaudio=1`, or a headless run, selects `NullAudioEngine`. Unit tests assert the event→sound table through a recording fake.

**Formats:** a one-off `tools/transcode-audio.sh` (ffmpeg on the agent VM) writes **MP3 only**: SFX 96 kbps mono, music 112 kbps stereo with loudness normalised to −16 LUFS. Commit the outputs; CI needs no ffmpeg. Music loads lazily per track.

| Event | Sound (source, licence) |
|---|---|
| Button, tab, toggle | Kenney Interface click / switch / toggle (CC0) |
| Panel open / close; invalid action | Interface open / close; error (CC0) |
| Unit select; move | UI Audio switch; Unciv whoosh (CC0) |
| Melee before / after metal | Unciv nonmetalhit (CC BY 4.0) / metalhit (CC0); Kenney impactMetal_heavy (CC0) |
| Archer; crossbow; catapult; cannon; gunfire; tank | Unciv arrow, crossbow, throw, shipguns, machinegun, tankshot (all CC0) |
| Mounted attack | Unciv horse (CC0) |
| City founded; great person | Unciv chimes; choir (CC0) |
| Policy adopted; gold purchase | Unciv policy; coin (CC0) |
| Tech complete / eureka; era change, golden age | Kenney Music Jingles PIZZI / STEEL (CC0) |
| Wonder complete | "Discovery Hit" 0:15 (incompetech, CC BY 4.0) |
| War declared; notification | Kenney impactBell_heavy; Interface bong (CC0) |
| Victory | "Fanfare for Space" 1:01 (CC BY 4.0) |

**Music playlists** (incompetech, CC BY 4.0; metadata read from `pieces.json`). This is a stand-in for Civ VI's evolving civ themes: the era playlist changes as the player's era advances.

| Era | Tracks (length) |
|---|---|
| Ancient | Ancient Rite (1:53), Desert City (1:29), Lord of the Land (3:06), Eastern Thought (4:22) |
| Classical | Teller of the Tales (3:32), Ishikari Lore (2:44), Angevin (4:41) |
| Medieval | The Britons (5:07), Minstrel Guild (3:06), Village Consort (3:35), Thatched Villagers (4:05) |
| Renaissance | Pippin the Hunchback (3:13), Master of the Feast (3:48), Virtutes Instrumenti (4:22), Procession of the King (3:04) |
| Industrial | Majestic Hills (3:19), Egmont Overture (9:06), Industrial Cinematic (4:04) |
| Modern | Inspired (4:46), Impact Prelude (3:23), Lost Frontier (4:25), Invariance (3:37) |
| War (any era) | Crusade (3:19), Five Armies (2:36), Heroic Age (1:37), Black Vortex (2:50) |

About 89 minutes of music, which is about 75 MB at 112 kbps, streamed on demand.

### 3.10 Fallback art direction

If the 2.5D projection fails the calibration test, or proves too costly, use the **Kenney Hexagon Pack** (CC0) flat top-down instead:
- 120×140 pointy-top hexes; layout size (69.28, 70).
- Generate water, coast, ocean, snow and tundra hexes from its SVG source in the same flat style.
- Hills become rock props, which is weaker against the hill-readability complaint.
- Bonus: era building sets (medieval → mill → modern → sci-fi) for city centres and districts.
- The glyph system and audio are unchanged.

## 4. Open questions and risks

- **Kenney downloads:** kenney.nl blocks scripts (403). The plan relies on a 2020 third-party mirror pinned by commit; it is CC0, but if it disappears a human must supply the zips. It is unknown whether Hexagon Kit 2.0 still ships pre-rendered PNGs (its page lists 70 files against 951 in v1.0).
- **Projection:** the 0.5 vertical factor and the anchors are measured within about ±2 px. A calibration screenshot test must confirm them before map work builds on them. Click picking uses the ground plane, so on tall mountains the clicked tile can be ambiguous.
- **Missing kit terrain** (snow, tundra, jungle, marsh, ocean) depends on palette remaps. Check the result visually in the contact sheet.
- **Industrial and modern visuals** stay medieval apart from props and glyphs. An optional later work package: a three.js re-render tool (GLTF → PNG in headless Chromium at the kit camera) composing Kenney City, Space and Pirate kit models. Do not mix those kits' existing renders: their cameras differ.
- **Licences:** game-icons CC BY 3.0 needs per-author credit, which the build generates. No GPL art (Freeciv, Wesnoth) and no NC material. Scott Buckley and incompetech are CC BY 4.0 per track, so verify each track page at download.
- **Versions:** TypeScript 7 adoption waits for 7.1's API; Preact 11 is two months old; Vite 8.4 is four days old (pin 8.3.8).
- **Not verified:** Pixi sprite throughput (3.7 is an estimate; the nightly performance test decides), Okabe–Ito values, Godot payload size, Unity CI cost.

## 5. Sources

- Stack:
  - https://pixijs.com/8.x/guides/components/renderers ; https://pixijs.com/blog/8.16.0
  - https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/
  - https://docs.godotengine.org/en/4.7/tutorials/export/exporting_for_web.html ; https://docs.godotengine.org/en/4.7/tutorials/editor/command_line_tutorial.html
  - https://raw.githubusercontent.com/phaserjs/phaser/HEAD/changelog/v4/4.0/CHANGELOG-v4.0.0.md ; https://phaser.io/news/2026/04/phaser-4-renderer-faster-cleaner-and-built-for-modern-games
  - https://preactjs.com/guide/v11/upgrade-guide/
  - npm registry (registry.npmjs.org) for every package in 1.2; https://nodejs.org/dist/index.json
  - https://github.com/pixijs/assetpack (docs pipes)
- Comparables:
  - https://github.com/freeciv/freeciv-web (README)
  - https://github.com/yairm210/Unciv (docs/Credits.md, build files, android/assets/sounds)
  - https://github.com/freeciv/freeciv (data/*.tilespec, COPYING)
  - https://github.com/wesnoth/wesnoth (copyrights.csv)
  - GitHub search (hexfolk, hexhold, hex-empire, lorciv)
- Art:
  - https://kenney.nl/assets/hexagon-kit , /hexagon-pack , /board-game-icons , /game-icons , /ui-pack , /medieval-rts , /interface-sounds , /rpg-audio , /impact-sounds , /music-jingles
  - https://github.com/ETdoFresh/kenney.nl (commit 45df48c…)
  - https://www.npmjs.com/package/kenney-hexagon-pack
  - https://game-icons.net/about.html , /faq.html ; https://github.com/game-icons/icons ; https://cdn.jsdelivr.net/npm/@iconify-json/game-icons@1.2.4/
  - https://screamingbrainstudios.itch.io/hex-tiles-realistic ; https://cuddlyclover.itch.io/fantasy-hex-tiles
- Audio:
  - https://incompetech.com/agent-section/ ; https://incompetech.com/music/royalty-free/licenses/ ; https://incompetech.com/music/royalty-free/pieces.json
  - https://scottbuckley.com.au/library/using-this-music
  - https://freepd.com/
  - https://developer.mozilla.org/en-US/docs/Web/Media/Guides/Autoplay ; https://caniuse.com/vorbis
- Feedback:
  - https://forums.civfanatics.com/threads/civ-6s-art-style-do-you-like-it.665096/
  - https://www.gamingonlinux.com/2022/12/unciv-the-open-source-remake-of-civilization-v-is-heading-to-steam/
  - https://pcgamer.com/how-civilization-6s-music-evolves-through-the-eras (headline only)
  - https://forums.civfanatics.com/threads/music-of-civ-vi.570444/ (search summary)
  - `research/player-feedback.md` ; `research/tech-arch.md`
