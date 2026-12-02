# Art direction, asset pipeline, animation and audio (ART)

How the game looks and sounds: the art direction of canonical ruling D5, hex geometry and sprite placement, the map element to sprite table, palette remapping, the glyph badge system, owner colours and emblems, vendoring with URLs and licences, the art build tool, credits and the licence check, the calibration test, animations with timings, the audio engine, the event-to-sound table, music and audio formats. Screen layouts, settings screens and notification kinds are `ui-ux.md`'s; render layers, the camera, the animation queue contract and `window.__game` are `architecture.md`'s (ARCH-790 to ARCH-880, Tables 3.13 and 3.15) and are cited, not restated. Content IDs come from `content-registry.md` (REG). This document creates no content IDs: the glyph keys of 3.6.11 and 3.6.12 use a slash (`yield/food`, `ui/capital`), and sound IDs (`ui.click`) use prefixes that REG-040 does not define.

## 1. Purpose and player experience

The map must read at a glance, every piece of content must have one recognisable symbol, animations must explain what happened without slowing a 200-turn game, and the music must carry the sense of history that players single out as Civilization's best feature.

| Player feedback (source) | Answer in this document |
|---|---|
| Civ VI hills are hard to see: "I can't tell if a hill is actually a hill" (CivFanatics art thread, `research/engine-art.md` 2) | Hills use raised kit models; hills under cities, districts and improvements keep a raised plinth (ART-230) |
| Units are "enormous, hulking ... tower over buildings"; districts "look like little playgrounds" (same thread) | Units are flat badges 72 px wide on a 184 px hex (ART-390); districts get a coloured ring and one medallion, not clutter (ART-250) |
| Hidden or unexplained information (`research/tech-arch.md` 2, PC Gamer "14 tiny things") | One glyph per content item (3.6), never colour alone (ART-030); every badge has a tooltip (`ui-ux.md`) |
| Unciv: "I love the game art but the UI is extremely clunky"; its 900 lines of per-icon credits (`research/engine-art.md` 1.3, 2) | One coherent style, one glyph library, generated credits (ART-020, ART-660) |
| Slog and waiting on AI turns ("resolve AI turns in about a second", `research/player-feedback.md`; ruling B12) | AI playback runs at 2x, off-screen and routine steps never block, a per-turn animation budget, the player's first command and Esc or Space flush leftover playback, speed and quick-move settings (ART-750 to ART-810) |
| Civ VI's music "evolves alongside your cities, and it's one of its best features" (PC Gamer) | Era playlists that change as the player's era advances, a war playlist, stingers for milestones (ART-970) |
| Sound spam in long games | Voice limit, per-sound cooldown, an AI-phase combat cap, one sound per event, one jingle at a time, silent district projects, one notification sound per delivery and only for kinds `ui-ux.md` flags (ART-880 to ART-965) |
| Colour-blind players (`ui-ux.md` accessibility) | Okabe–Ito based owner palette, owner emblems on borders and badges (ART-400, ART-450) |

## 2. Rules

### 2.1 Art direction

- **ART-010** The look is "low-poly diorama map, flat-glyph interface" (ruling D5). Map terrain, features, improvements, city centres, districts and wonders are Kenney Hexagon Kit 1.0 isometric `_N` renders (CC0). Everything the kit lacks (units, resources, techs, policies, beliefs, great people, leaders, yields) is a game-icons.net glyph on a badge (2.5). Interface panels are CSS only, with no bitmap frames. Fonts are Cinzel (headings) and Inter (body).
- **ART-020** One glyph library only: every glyph comes from `@iconify-json/game-icons` 1.2.4 (ARCH Table 2.1). No emoji, no other icon set, no hand-drawn or generated images.
- **ART-030** Readability rules: hills always show raised relief (a hill model or a plinth); units are always drawn above terrain (ARCH Table 3.13 layer 5); badges contain no text; colour is never the only cue (each owner, class and state also differs by glyph, shape or emblem).
- **ART-040** Era progression shows through glyph changes, city props (ART-240) and road styles (ART-260), not new terrain art.
- **ART-050** The fallback direction (Kenney Hexagon Pack, flat 120 x 140 hexes, layout size 69.28 x 70, `research/engine-art.md` 3.10) is used only if a planner ADR switches to it after ART-730 fails; this document does not specify it further.
- **ART-060** Interface theme tokens are CSS custom properties in `src/client/ui/theme.css`, one value per token; this rule is the only place their values are set (`ui-ux.md` UI-060 sets none). Surfaces and type: `--bg #1b2633`, `--panel #2a3a4c`, `--text #e8eef2`, `--text-dim #9fb0bf`, `--font-heading "Cinzel"` (weight 600), `--font-body "Inter Variable"` at 14 px. State colours, used in the roles of `ui-ux.md` table 3.13: `--positive #35dda4`, `--negative #D55E00`, `--warning #f99060`, `--info #56B4E9`, `--active #F0E442`, `--done #009E73`, `--gold #f2c14e`; while the `colourBlind` setting is Tritanopia, `--info` is #CC79A7 instead (UI-930). Every state value, the Tritanopia `--info` included, has a WCAG contrast ratio of at least 3:1 against `--panel` (6.65, 3.00, 5.08, 5.03, 8.78, 3.40, 6.92 and 3.79:1 in the order listed); `ui-ux.md` UI-940's CI check computes these ratios from `theme.css`.

### 2.2 Hex geometry and sprite placement

- **ART-100** World units are native render pixels of the kit (ARCH-800). The pointy-top layout is `{ sizeX, sizeY, originX, originY }` from `art/manifest.json` (ART-540): `sizeX = HEX_SIZE_X = 184 / √3`; `sizeY` is the manifest value `HEX_SIZE_Y` (initially 53.1157; calibration may move it within its tuning range, ART-700); `originX = 0` and `originY = 0`, so the world origin is the centre of tile (col 0, row 0). `tileToWorld(col, row) = (originX + sizeX x √3 x (col + (row & 1) / 2), originY + 1.5 x sizeY x row)`, which is ARCH-800's axial forward matrix; with the initial values it is `(184 x col + 92 x (row & 1), 79.6735 x row)`. `client/render/layout.ts` reads all four values from the manifest.
- **ART-110** A tile's world point is the centre of its land top face. Every map frame is the window x in [160, 352), y in [176, 432) of the 512 x 512 render (192 x 256 px), with anchor (95.5, 167) px = (`SPRITE_ANCHOR_X`, `SPRITE_ANCHOR_Y`) = (0.4974, 0.6523). A frame is drawn with its anchor at the world point plus the placement's (dx, dy) and scale (table 3.3).
- **ART-120** Water renders use the same window and anchor, so a water surface lies `WATER_SURFACE_DY` = 16 px below land. The **surface point** of a tile, where units, badges, medallions and banners stand, is the world point plus (0, 16) on coast, ocean and lake tiles (with or without ice), plus (0, -`HILL_PLINTH_PX`) on a tile with a plinth (ART-230), and the world point otherwise. Props of the top slot (table 3.3) on a coast, ocean or lake tile are drawn at their dy + `WATER_SURFACE_DY` (an Offshore Platform's tower, a coastal wonder's gilded tower), except `unit_boat`, whose render already sits at water height (confirmed on the contact sheet, ART-600). Top frames that replace the water base (`building_dock`, natural wonders) use the window and anchor unchanged.
- **ART-130** Draw order in the chunked layers: tiles by ascending row, then ascending column. Within a tile in the `terrain` layer: base slot; feature slot and its props; the river edges this tile draws (ART-270); its road strokes when its top slot is empty (ART-260); top slot and its props in table 3.3 order; its road stubs when its top slot is occupied (ART-260). Each chunk holds, in every chunked layer, one container per tile row it covers. The layer's parent container has `sortableChildren = true` and orders the row containers by `zIndex = row x 1000 + chunkCol` (`chunkCol = floor(col / CHUNK_SIZE)`), so every tile of row r in every chunk draws before any tile of row r + 1, and within a row the chunks draw west to east. Attaching, detaching and culling (ARCH-810) apply to a chunk's row containers together. Picking ignores the surface offset (ARCH-800).
- **ART-140** The strategic view (below `STRATEGIC_ZOOM`, ARCH-810) draws each explored tile's top-face hexagon filled with its terrain colour (table 3.5): hills darken the fill by 18% and add two 3 px chevrons (#0b1118, alpha 40%); mountains are #7d8b8f with a filled #4d5a5e triangle; woods, rainforest, marsh, oasis and floodplains add their `map/` glyph (3.6.11) at 45% of the hex width in #1b2633; ice is #e8f4f8. Borders are 10 px wide; a city is a 70 px circle in its owner's primary colour with the owner emblem in the secondary colour; resources and improvements are not drawn. Fogged tiles are dimmed as ART-290. The minimap and the replay map use this renderer.

### 2.3 Map elements

- **ART-200** Each tile fills three slots from table 3.3: the **base** (terrain and relief), the **feature** and the **top** (improvement, city centre, district, wonder, natural wonder or map object). A slot with no matching row is empty; a row marked "replaces the base" leaves the base slot empty.
- **ART-210** The feature slot is empty whenever the top slot is occupied. The feature remains visible in the tile tooltip.
- **ART-220** A row marked "@terrain" uses the frame variant for the tile's base terrain: `@grassland`, `@plains`, `@desert` (also on floodplains), `@tundra` or `@snow` (table 3.2 terrain remaps).
- **ART-230** **Plinth.** On a tile with relief hills whose top slot is occupied, the base slot draws the flat base frame of the tile's terrain and the top slot and its props draw at dy = -`HILL_PLINTH_PX`, so the tile shows a slab 10 px taller than its neighbours.
- **ART-240** **City centres** (table 3.3) depend on four inputs: the population tier (1 to 4, 5 to 9, 10 or more), capital status, the owner's era (a major's own era; city-states and Free Cities, which have no civ era, use the world era, as TILE-330 does) and walls (any of `bld.ancient_walls`, `bld.medieval_walls` and `bld.renaissance_walls`, or `abl.urban_defenses` known by the owner). Wall props stay while the walls are at 0 HP after `WallsDestroyed`, because the walls still exist and regenerate (units-combat.md). The renderer recomputes a city's frame, redrawing its chunk in the `terrain` and `markers` layers, when the animation queue plays any of: `CityGrew`, `CityStarved`, `ItemProduced` whose item is `unit.settler`, `CitySacked`, `CityFounded`, `CityTransferred`, `CapitalMoved` (the `from` and `to` cities), `CivEraEntered` (every city of that civ), `WorldEraStarted` (every city of a city-state or Free City), `BuildingCompleted` with `bld.ancient_walls`, `bld.medieval_walls` or `bld.renaissance_walls`, and `TechResearched` with `tech.steel` (every city of that civ, which gains `abl.urban_defenses`). ARCH Table 3.13's "Redrawn when" cells of layers 1 and 3 list these events.
- **ART-250** **Districts.** A completed district draws its table 3.3 sprite, a ring in its district colour (table 3.5; 3 px on the top-face hexagon inset 8 px) and its medallion (3.4), both in the `markers` layer. A placed but unfinished district draws only the plinth or base, a dashed ring (`DASH_ON`, `DASH_OFF`) and the medallion at 50% alpha. Unique districts use the sprite and colour of the district they replace and their own glyph. A completed world wonder draws the gilded tower prop and its medallion; a placed, unfinished wonder draws only the base or plinth and the medallion at 50% alpha.
- **ART-260** **Roads** are drawn procedurally per tile in the `terrain` layer at the ART-130 position, so tall sprites of the tiles in front cover them correctly (ARCH Table 3.13 layer 1). A tile with a road or a City Center connects to each neighbour that also has one. Strokes use the tile's surface point (plinth offset included, ART-120) and shared-edge midpoints at land top-face height. With an empty top slot: exactly two connections draw a quadratic Bezier from one shared-edge midpoint to the other with the surface point as control point; one or three to six connections draw a straight segment from the surface point to each shared-edge midpoint; no connection draws a dot at the surface point (a circle as wide as the tier's outer stroke in its outer colour under a circle as wide as its inner stroke in its inner colour; tier 1: one 5 px #c98b5a circle). With an occupied top slot (improvement, City Center, district, wonder or map object), each connection draws a straight stub from the shared-edge midpoint `ROAD_STUB_PCT` of the way toward the surface point, after the top slot and its props, so roads reach the buildings without crossing them; no connection draws nothing. The style (table 3.5) is the human's road tier (`tiles-improvements.md` TILE-330), because tiers belong to the moving civilization, not the tile.
- **ART-270** **Rivers** are drawn in the `terrain` layer (ARCH Table 3.13 layer 1) on the shared edge of two tiles, by whichever of the two draws later under ART-130 (the higher row, or in the same row the higher column), right after that tile's feature slot: between the edge's two corners at land top-face height, a 10 px #3fa9c9 stroke under a 6 px #6fd3f0 stroke, constant width, ending at the corner where the river meets water.
- **ART-280** **Borders.** Every edge between a tile owned by X and a tile not owned by X gets, on X's side, a polyline `BORDER_WIDTH` wide in X's primary colour inset `BORDER_INSET` from the edge, outlined by 1 px #0b1118 at 60% alpha on both sides; it is dashed (`DASH_ON` on, `DASH_OFF` off) while the human has open borders into X. With owner emblems on (ART-400) a 14 px emblem glyph is drawn at the midpoint of each border edge of X whose index k satisfies k mod 3 = 0, indexing X's border edges from 0 in ascending `TileIndex`, then direction. Borders stay in the `ground` layer above all terrain, so they paint over the tall sprites of a tile in front; this is accepted, because borders are an interface overlay that must never be hidden.
- **ART-290** **Fog** (`map.md` MAP-960, table 3.12): an unexplored tile draws nothing in any layer, so the black stage background (`FOG_UNEXPLORED_COLOUR` #000000) shows. A fogged tile is drawn only from data that never changes (terrain, relief, rivers, natural wonder) and from its `Civ.seen` snapshot, never from the live tile, city, district or wonder (fog fairness, MAP-950, ARCH-650): feature, resource, improvement, pillaged, road and owner as stored; a City Center with the population tier of `cityPopulation` (MAP-950) and the props given by `cityCapital`, `cityWalls` and `cityIndustrial`; a district or wonder drawn as completed (ART-250) when `districtComplete` or `wonderComplete` is true and as placed otherwise; camp and village flags; resource badges from `resource` (ART-410). The five booleans are `SeenTile` fields (ARCH Table 3.6), recorded with the rest of the snapshot when the tile leaves a major's visible set (MAP-950): `cityCapital` (the city is its owner's capital), `cityWalls` (ART-240's wall condition holds), `cityIndustrial` (ART-240's owner era is Industrial or Modern), `districtComplete` and `wonderComplete`; each is false where it does not apply. In the `fog` layer a fogged tile draws its top face plus slab (the top-face hexagon with its three lower edges extruded down by `SLAB_PX`) in black at `FOG_DIM_ALPHA`. Parts of tall frames above the top face stay undimmed. Units are never drawn on fogged tiles.

### 2.4 Palette remapping

- **ART-300** A remap recolours a frame at build time. Each pixel with alpha above 0 is converted to HSL; it matches a key of table 3.2 when its hue, saturation and lightness all lie inside that key's ranges (bounds inclusive). The first key of the frame's remap list that matches is applied; unmatched pixels are unchanged; alpha is never changed.
- **ART-310** Applying key K with reference colour (rH, rS, rL) and target (tH, tS, tL): `H' = tH`, `S' = clamp(S x tS / rS, 0, 1)`, `L' = clamp(L + tL - rL, 0, 1)`, converted back to RGB with each channel rounded to the nearest integer (halves up). The reference colour therefore becomes exactly the target, and shading keeps its relative depth.
- **ART-320** The roof key applies to every kit frame (kit roofs are blue, which falsely suggests an owner colour). Every other remap is listed per frame in table 3.3.
- **ART-330** Remaps are unit-tested on colour arrays in Node, without images (section 9, scenarios 2 and 3).

### 2.5 Glyph badges

- **ART-350** Every content ID of the categories `unit`, `gp`, `dist`, `bld`, `won`, `res`, `imp`, `proj`, `abl`, `ded`, `tech`, `ptree`, `pol`, `bel`, `religion`, `civ`, `faction`, `ldr`, `nw` and `era` has a glyph in 3.6 or by these rules: `unit.great_*` uses its `gp` class glyph; `bld.meeting_house`, `bld.wat`, `bld.dar_e_mehr`, `bld.stupa` use their belief's glyph; `pol.<tree>_opener` uses its tree's glyph; `person.*` uses its class's glyph; `cs.*` uses `cstype/<type>`; `uclass.*` uses the glyph of its first unit in REG table 3.5; `abl.<imp>_upgrade` and `abl.<imp>_upgrade_<n>` use the glyph of `imp.<imp>` (`abl.mine_upgrade_1` and `abl.mine_upgrade_2` use mine-wagon); `promo.*` uses `promo/tier1` for slots 1a and 1b, `promo/tier2` for slots 2a and 2b and `promo/tier3` for the capstone (`cap`), by its slot in `units-combat.md` table 3.5; `moment.*` uses `stat/era_score`; `reward.*` uses `imp.tribal_village`'s glyph; `quest.*` uses `stat/envoy`. `ter.*` and `feat.*` are illustrated by their map frames, not glyphs. Any other ID uses `default` on its category's badge (REG-060). `art:check` reads the IDs from the `id` field of every record in `data/rules/*.json` (REG-400 keeps those equal to the registry and to the REG-070 owners' tables) and fails if an ID of the listed categories, or of `person`, `cs`, `uclass`, `promo`, `moment`, `reward` or `quest`, resolves to no glyph. `build-art` computes the rule results from the same files (a promotion's slot, a great person's class, a city-state's type, a unit's class); `art/manifest.json` lists only the rows of 3.6 (ART-540).
- **ART-360** A glyph name is valid only if it exists in exactly one author folder at the pinned game-icons commit (`vendor/game-icons/authors.json`). The 63 names that appear in two folders (for example `castle`, `coins`, `crown`, `sun`, `shield`) are rejected, because the iconify package keeps only one of them and its author could not be credited reliably.
- **ART-370** Within each subsection of 3.6 no glyph appears twice. The same glyph may appear in two subsections (their badge shapes differ). `art:check` assigns each manifest key to its subsection by prefix: 3.6.1 `unit.`; 3.6.2 `gp.`, `dist.`; 3.6.3 `won.`; 3.6.4 `bld.`; 3.6.5 `res.`, `imp.`; 3.6.6 `proj.`, `abl.`, `ded.`; 3.6.7 `tech.`; 3.6.8 `ptree.`, `pol.`; 3.6.9 `bel.`, `religion.`; 3.6.10 `civ.`, `faction.`, `ldr.`, `cstype/`, `nw.`, `era.`; 3.6.11 `yield/`, `stat/`, `order/`, `map/`, `fx/`, `promo/` and the key `default`; 3.6.12 `ui/`, `action/`, `lens/`, `amenity/`, `housing/`, `route/`. A key with any other prefix fails `art:check`.
- **ART-380** A badge is three sprites: shape fill, shape rim and glyph, each a white frame tinted at run time. The glyph is scaled to `GLYPH_FILL_PCT` of the badge width and centred (on the heater shield, at 45% of its height). Badge shapes, sizes and colours are table 3.4.
- **ART-390** **Unit badges.** A military unit's shield and a lone civilian's circle are centred at the surface point plus (0, `UNIT_BADGE_DY`). A civilian sharing a tile with a military unit is drawn at diameter `CIV_BADGE_SHARED_D`, centred at the surface point plus `CIV_SHARED_OFFSET`, under the shield. Below a military shield, an HP bar 60 x 7 px (fill #35dda4 above 66 HP, #f2c14e at 34 to 66, #e03c31 at 33 or less; track #0b1118) is always shown. Promotion pips (8 px #f2c14e dots, 4 px apart, centred on the shield's top edge) show `min(promotions, PROMO_PIPS_MAX)`. A 24 px order icon (circle #1b2633, white glyph from 3.6.11 `order/`) sits at the badge's top-right for the orders fortify, sleep, alert, heal, explore, goto and automate (`UnitOrder` kinds, ARCH Table 3.6; `skip` shows none) and for a Trader on an active route (`order/route`). An embarked unit's rim becomes #3fa9c9 and shows `order/embarked` at the bottom-right. The selected unit gets an ellipse (radii 0.7 `sizeX`, 0.7 `sizeY`, 4 px #ffffff) under its badge, pulsing (ART-840).
- **ART-400** **Owner emblems.** Setting `ownerEmblems` (`ui-ux.md` table 3.14 Display row: Auto, On, Off; default Auto, which means on while the `colourBlind` setting is not Off) adds a 24 px circle with the owner's emblem glyph (owner primary fill, secondary glyph) at each unit badge's top-left and the border emblems of ART-280.
- **ART-410** **Resource badges** stand at the surface point plus `RESOURCE_OFFSET` and are drawn only while the `resourceIcons` setting (ui-ux.md table 3.14, default on) is on, and only for resources visible to the human (`tiles-improvements.md`, reveal techs; on a fogged tile, the snapshot's `resource`, ART-290). The ring colour shows the class (table 3.5).
- **ART-420** **Medallions** stand at the surface point plus `MEDALLION_OFFSET`, clear of the unit badge's corner icons: district and wonder medallions on their tile, a natural wonder's on the first tile of its site only (`map.md` MAP-680 ordering).
- **ART-430** **Map markers**: barbarian camp and tribal village flags at the surface point plus `MEDALLION_OFFSET`; a pillaged improvement or district draws its sprite tinted #808080 plus `map/pillaged` (36 px, tint #e8742a) at `PILLAGE_OFFSET`.
- **ART-440** In the DOM, glyphs come from `public/assets/ui-icons.svg`: one `<symbol>` per distinct glyph name with id `g-<glyph-name>` (glyph names contain only lower-case letters, digits and hyphens, so no key's `/` or `.` reaches an id) and one per badge shape with id `b-<shape>` (`b-shield`, `b-circle`, `b-hexagon`, `b-rounded-square`). The `<Badge key size>` component of `client/ui` resolves `key` to its glyph name through `src/generated/glyphs.json` (ART-560) and composes shape and glyph with the colours of tables 3.4 and 3.5. A category without a table 3.4 row (for example `uclass`, `promo`, `moment`, `reward`, `quest`, `diff`, `mapsize`, `maptype`, `attitude`, `promise`, `casus`) uses the default DOM badge: rounded square (corner radius 20%), fill #55607a, glyph #ffffff. `ui-ux.md` chooses sizes and places.
- **ART-445** **Interface icon assignments.** Every interface icon `ui-ux.md` shows is a 3.6 key (3.6.12 holds the interface-only ones); these icons use keys of other subsections or of ART-350's rules:
  - Top bar (table 3.2): Science, Culture, Gold and Faith use `yield/science`, `yield/culture`, `yield/gold` and `yield/faith`; Trade routes `stat/trade_route`; Influence `stat/envoy`; Era score `stat/era_score`, with the projected-age icon `ui/age_<age>` of the projected age (`ui/age_dark`, `ui/age_normal`, `ui/age_golden` or `ui/age_heroic`, 3.6.12; none in the Modern era, which shows the score alone); each strategic resource its `res.*` key; the Great people button `stat/gp_points`. Reminder row (UI-190): great person recruitable `stat/gp_points`, unspent envoys `stat/envoy`, promotions available `promo/tier1`, idle Traders `unit.trader`.
  - Action bar (table 3.3): each Build improvement button its `imp.*` key; Build road `imp.road`; Pillage `map/pillaged`; Fortify, Sleep, Alert, Heal, Explore and Automate `order/fortify`, `order/sleep`, `order/alert`, `order/heal`, `order/explore` and `order/automate`; Retire shares Activate's `action/activate`. Map controls (UI-180): centre on capital `ui/capital`.
  - City banner (UI-360): capital star `ui/capital`; population `stat/population`; production item its own key, or `yield/production` when the queue is empty; strength `stat/strength`; loyalty `stat/loyalty`; religion symbol `religion.*`; strike ready `ui/strike`; Unrest `amenity/unrest`; city-state type `cstype/<type>`; Free City emblem `faction.free_city`.
  - Card states (table 3.4): known and adopted `ui/done`; current `ui/current`; locked `ui/locked`; boosted `ui/eureka`; policy affordable later `yield/culture`; locked by era `stat/turns`. Diplomacy ribbon and screens: leader medallions `ldr.*`; status icons war, alliance, pact, friendship and denounced `ui/war`, `ui/alliance`, `ui/pact`, `ui/friendship`, `ui/denounced`; the attitude band icons of 3.6.12; the Untrustworthy flag `ui/untrustworthy`; a pending proposal's badge `ui/proposal`; the city-states button `stat/envoy`. Era panel, transition screen and timeline (`eras-ages.md` section 7): every age shown (a civilization's current or resulting age, each timeline age badge) uses `ui/age_<age>` of that age.
  - **Notification cards** (`ui-ux.md` table 3.7): every card shows the key of its Jump target (for a merged card, its first entry's target): `techTree` `yield/science`; `policies` `yield/culture`; `religion`, `pantheon` and `foundReligion` `yield/faith`; `greatPeople` `stat/gp_points`; `trade` `stat/trade_route`; `cityStates` `stat/envoy`; `eras` and the dedication picker `stat/era_score`; `victory` `ui/victory`; `leader` `ui/diplomacy`; `proposal` `ui/proposal`; `reports` (any tab) `ui/reports`; `city` (any tab), a city, a city tile, the capture dialog and the Free City dialog `dist.city_center`; the village dialog `imp.tribal_village`; a unit (unit, first unit, the Builder) that unit type's key (3.6.1, ART-350); a tile, or no target, `ui/warning` when the card takes class A or B and `ui/info` otherwise.

### 2.6 Colours and emblems

- **ART-450** Owner colours are `civilizations.md` table 3.8, indexed by `Civ.colour` (CIV-030). Entries 6 to 13 are kept as given (the retuning permission is not used). Badge fill and borders use the primary; badge rim, glyph and emblem use the secondary.
- **ART-460** Each major civilization and faction has an emblem glyph (3.6.10, IDs `civ.*` and `faction.*`); a city-state's emblem is its type glyph.
- **ART-470** District, era, policy tree, belief class, great-person class, resource class, yield and map stroke colours are table 3.5.

### 2.7 Vendoring, manifest and sources

- **ART-500** Third-party source files live under `vendor/` exactly as table 3.1 lists; nothing else is vendored. `vendor/music/` is listed in `.gitignore` (originals total several hundred MB); every other vendored file is committed.
- **ART-510** `tools/vendor-assets.ts` (run as `npm run vendor`, or `npm run vendor -- --pin`; the `vendor` script of ARCH Table 2.3, `node tools/vendor-assets.ts`) reads `art/sources.json`, downloads each entry whose `path` is missing from its `url`, and fails with `ERROR vendor: <path>: sha256 mismatch` unless the file's SHA-256 equals `sha256`. With `--pin` it writes the computed hash into entries whose `sha256` is `null`. kenney.nl answers scripts with HTTP 403, so Kenney files come from the CC0 mirror pinned in table 3.1; a human may instead copy files from the official zips to the same paths and pin them.
- **ART-520** `art/sources.json` is an array sorted by `path` of `{ path, url, title, author, licence, licenceUrl, origin, originAuthor, modified, sha256 }`: `licence` is an SPDX identifier; `origin` and `originAuthor` name the original work when the file came through Unciv (from Unciv's `docs/Credits.md` at the pinned commit); `modified` is null or a short description ("cropped, recoloured, packed into an atlas"; "trimmed, loudness-normalised and re-encoded as MP3").
- **ART-530** `vendor/game-icons/` holds `license.txt` and `authors.json` = `{ names: { <glyph>: [<folder>, ...] }, folders: { <folder>: { display: <name>, licence: "CC-BY-3.0" | "CC0-1.0" } } }`, generated once by `vendor-assets.ts` from the recursive git tree and `license.txt` at the pinned commit. A folder's `display` is the `license.txt` contributor entry (the text after `- ` up to the first comma or ` - CC0`) whose name, lower-cased with every non-alphanumeric character removed, equals the folder name with every `-` removed (`heavenly-dog` gives HeavenlyDog, `andymeneely` gives Andy Meneely, `viscious-speed` gives Viscious Speed); `lucasms` is mapped explicitly to Lucas. Its `licence` is `CC0-1.0` when the entry ends in ` - CC0` (Viscious Speed, Zeromancer), else `CC-BY-3.0`. A folder that matches no entry (`badges`, `various-artists`) gets no `folders` entry, so licence:check L4 fails if one of its glyphs is used. Glyph SVG bodies are read from `node_modules/@iconify-json/game-icons/icons.json` (viewBox 0 0 512 512).
- **ART-540** `art/manifest.json` (hand-edited, lane G) holds: `layout {sizeX, sizeY, originX, originY}` (ART-100), `crop {x, y, w, h}`, `anchor {x, y}`, `remapKeys` (table 3.2 keys), `remaps` (named remap lists: terrain, feature and special remaps of table 3.2), `frames` (`{ id, src, remap: string[], terrainVariants: boolean }`, one per frame of table 3.3), `glyphs` (key to glyph name for every row of 3.6 only; `build-art` computes the ART-350 rule results), `sounds` (table 3.8 rows) and `music` (table 3.11 rows).

### 2.8 Art build tool

- **ART-560** `npm run art` (`tools/build-art.ts`, ARCH Table 2.3) writes, from the manifest, sources, vendor files, the iconify package and the content IDs of `data/rules/*.json` (ART-350): `public/assets/atlas/map-<n>.png` and `.json` (every map frame); `public/assets/atlas/icons-<n>.png` and `.json` (the badge shape frames below; one frame `g/<glyph-name>` per distinct glyph name that any key uses, rasterised white at `GLYPH_RASTER_PX`; one outlined frame `go/<glyph-name>`, with a 3 px #0b1118 outline, per glyph name used by a `yield/`, `stat/` or `map/` key); `src/generated/glyphs.json` (`{ <key>: <glyph-name> }` for every 3.6 row and every ART-350 rule result, sorted by key; the renderer and `<Badge>` resolve keys through it); `public/assets/ui-icons.svg` (ART-440); `src/generated/credits.json`; `CREDITS.md`; `art/contact-sheet.png`; `art/build-report.json` (frame count, pages, GPU bytes, warnings). Badge shapes are rasterised white at twice their table 3.4 map size, each with a separate rim frame (`<frame>_rim`) whose rim is twice the table 3.4 rim width: `b/shield144` (144 x 166, rim 8 px); `b/circle128`, `b/circle96` and `b/circle88` (rim 8 px), `b/circle80` (rim 6 px) and `b/circle48` (no rim frame); `b/hex112`, `b/hex128` and `b/hex144` (pointy-top hexagons by width, rim 6 px). Each map badge uses the frame of its own map size (shield 72 x 83; circles 64, 48, 44, 40 and 24; hexagons 56, 64 and 72), drawn at scale 0.5 in world units. With 432 distinct glyph names, 26 outlined frames and 17 shape frames (475 frames), the trimmed icon frames are expected to fit one 2048² page (about 91% of its area with padding and extrusion; section 11). It finishes in at most 60 s.
- **ART-570** Map frames: crop (ART-110), remap (ART-300), terrain variants, trim transparent borders, then pack. Glyph and outlined frames are trimmed the same way; shape frames are not. Atlases use maxrects-packer with 2048 x 2048 pages, padding `ATLAS_PADDING`, extrusion `ATLAS_EXTRUDE`, no rotation, input sorted by frame ID. The Pixi spritesheet JSON records each frame's trim (`spriteSourceSize`, and `sourceSize` 192 x 256 for map frames or the raster size for icon frames) and its anchor in source-size space (map frames ART-110; icon frames 0.5, 0.5).
- **ART-580** Output is deterministic: identical inputs give byte-identical JSON, SVG and Markdown (sorted keys, 2-space indent, LF) and PNGs with identical decoded RGBA, written by sharp with `compressionLevel 9`, `adaptiveFiltering false`, `palette false` and no metadata.
- **ART-590** `npm run art:check` rebuilds into a temporary directory and fails, with `ERROR art:<check>: <detail>`, if any output differs (PNGs compared by SHA-256 of decoded RGBA; the contact sheet is review-only and not compared), if ART-350, ART-360 or ART-370 is violated, if a frame's `src` is missing, or if atlas pages exceed `ATLAS_MAX_PAGES` (GPU estimate pages x 2048² x 4 B x 4/3 must stay within ARCH Table 3.16's 96 MB). PNG outputs are compared only on linux-x64, the CI image (sharp 0.35.5 ships the same prebuilt libvips on every linux-x64 machine): committed PNGs must come from a linux-x64 run (CI or an agent's Linux VM), and on any other platform `art:check` prints `WARN art:png-skipped` and runs every other check.
- **ART-600** The contact sheet shows every map frame in a 10-column grid of 200 x 290 px cells, each frame at 100% with its ID below it, for PR review (`.agents/skills/visual-check`).
- **ART-610** `client/boot` loads every atlas page before `__game.ready`; audio loads after the first user gesture (ART-860).

### 2.9 Credits and licence check

- **ART-640** **Asset licences** (files under `vendor/` and `public/assets/`, and every `sources.json` entry): `CC0-1.0`, `CC-BY-3.0`, `CC-BY-4.0`, `OFL-1.1`, `MIT`, `Apache-2.0`. Any NC, ND or SA variant, any GPL, LGPL, AGPL or MPL licence, the Pixabay licence and any unknown licence are forbidden.
- **ART-645** **Software licences** (runtime dependencies, L6): `MIT`, `Apache-2.0`, `ISC`, `BSD-2-Clause`, `BSD-3-Clause`, `0BSD`, `OFL-1.1`, `CC0-1.0`, `CC-BY-3.0`. A runtime dependency is every `packages` entry of `package-lock.json` other than the root that is not marked `"dev": true` (pixi.js 8.23.0 brings `earcut` (ISC), `tiny-lru` and `@webgpu/types` (BSD-3-Clause), `research/_work/engine-art/npm_versions2.txt`). Its licence is the entry's `license` field, read as an SPDX expression: an `OR` expression passes when any alternative is allowed, an `AND` expression when every part is. Any NC, ND or SA variant, any GPL, LGPL, AGPL or MPL licence, and a missing or unknown licence are forbidden.
- **ART-650** `npm run licence:check` (`tools/licence-check.ts`) fails with `ERROR licence:<L>: <path>: <reason>` when: L1, a file under `vendor/` (except `vendor/music/`) has no `sources.json` entry or its SHA-256 differs; L2, an entry lacks a field or has a licence outside ART-640; L3, a file under `public/assets/` is not an output of `art/manifest.json` traceable to at least one entry or glyph; L4, a used glyph's folder has no licence in `authors.json`; L5, `credits.json` omits a CC BY author whose work ships or lists an author whose work does not; L6, a runtime dependency in `package-lock.json` (ART-645) has a licence outside ART-645.
- **ART-660** Credits content, in `ui-ux.md` UI-980's order and with its section names: **Map art**: "Hexagon Kit by Kenney (kenney.nl), CC0". **Icons**: "Icons made by <display names of every folder whose glyphs ship, in case-insensitive code-point order> (game-icons.net), CC BY 3.0, recoloured and rasterised", with CC0 folders named separately. **Music**: per track of table 3.11 (the stinger included), `"<Title>" Kevin MacLeod (incompetech.com)` / `Licensed under Creative Commons: By Attribution 4.0 License` / `http://creativecommons.org/licenses/by/4.0/`. **Sounds**: per CC BY file, `"<origin title>" by <originAuthor> (<origin>), <licence>[, changes were made], trimmed, loudness-normalised and re-encoded as MP3`; then "Kenney (kenney.nl), CC0" and the CC0 origin authors as courtesy. **Fonts**: "Cinzel by Natanael Gama" and "Inter by Rasmus Andersson", SIL Open Font License 1.1. **Code and design**: each runtime dependency (ART-645) with its version and licence.
- **ART-670** `src/generated/credits.json` is `{ version: 1, sections: [{ id, headingKey, lines: [{ text, licence, licenceUrl }] }] }`; `CREDITS.md` renders the same content. The credits screen, reached from the main menu (`ui-ux.md`), shows `credits.json` verbatim.

### 2.10 Calibration test

- **ART-700** `tests/unit/art/calibration.test.ts` measures the vendored `grass_N`, `sand_N`, `dirt_N`, `stone_N` and `water_N` renders with sharp (pixels with alpha of at least 128): centre x = (leftmost + rightmost opaque x) / 2; top vertex y0 = first opaque row; widest row = first row whose opaque span is at least 182 px. It fails unless, for each render, centre x is 255.5 ± `CALIBRATION_TOLERANCE_PX`, y0 + `HEX_SIZE_Y` - 176 is the anchor's 167 (land) or 183 (water) ± the tolerance, the widest row lies 26.6 ± the tolerance below y0, and the widest span is 184 ± the tolerance.
- **ART-710** `tests/e2e/art-calibration.spec.ts` opens `/?fixture=art-calibration&ruleset=fixture&debug=1&noanim=1&noaudio=1` at 1280 x 720 and device pixel ratio 1, sets `__game.setSetting('debugHexOutlines', true)` and `__game.setCamera(3, 2, 1.0)`, and takes the screenshot `art-calibration.png` (ARCH-980 thresholds). The fixture (`tests/fixtures/states/art-calibration.json`, 7 x 5 tiles, all ocean except five flat probe tiles: grassland at (1, 1), plains at (3, 1), desert at (5, 1), tundra at (2, 3), snow at (4, 3), all visible) is probed at `p = __game.hexToScreen(t)` with `v = round(p.y - HEX_SIZE_Y)`: the pixel (p.x, v + 3) must match the tile's top colour (table 3.5 terrain fill, each channel within 24) and (p.x, v - 3) must not.
- **ART-720** With `debugHexOutlines` on, the `overlay` layer draws every tile's top-face hexagon at its world point as a 1 px #ff00ff line.
- **ART-730** No map-rendering work package after the renderer core may merge while ART-700 or ART-710 fails; two consecutive failed fixes go to the human checkpoint, which decides on ART-050.

### 2.11 Animation

- **ART-740** `client/anim` builds the steps of table 3.7 from played events, one builder file per event type in `src/client/anim/steps/` (ARCH Table 3.4). Durations are base milliseconds at speed 1. A step's times (impact, death start, blocking end) are measured from its start.
- **ART-745** **Display state.** Every event the queue plays updates the display state of every unit it names and redraws every city and tile it names (ART-240, ARCH-810), even when its step is instant or the event has no table 3.7 row. A unit's display state is its display tile, position, owner, unit type (glyph), HP, promotion count, order, embarked flag and visibility; the renderer draws units only from it (ARCH-840). HP changes come from the events: `Combatant.hpAfter` (`CombatResolved`), `hp + amount` (`UnitHealed`), `hp + healed` for the pillaging unit (`Pillaged`), `min(100, hp + PROMOTION_HEAL)` (`UnitPromoted`, UNIT-850).
- **ART-750** **Speed.** Setting `animSpeed` is 1, 2 or 3 (shown as 1x, 2x and 3x; default 1). **AI playback** is every event from the human's `EndTurn` up to the human's next `TurnStarted`: the standing moves the controller dispatches just before `EndTurn` (ARCH-510), every AI civilisation's turn and `processRound`. Every time inside a step, its blocking time included, is `floor(base / (animSpeed x f))`, with `f = AI_ANIM_SPEED` (ARCH constant, 2) for steps of AI playback and `f = 1` otherwise; movement floors per tile (ART-780).
- **ART-760** **Instant and reduced motion.** With `?noanim=1` every step is instant (ART-770) and no transient effect (damage or yield number, ring, burst, fade) is created. With setting `reduceMotion` (default: the browser's `prefers-reduced-motion: reduce`) every step is instant; lunges, shakes, impact flashes, projectiles, rings, bursts, pulses and slides are skipped; damage and yield numbers appear without moving for `DAMAGE_STATIC_MS`; fades are capped at `REDUCED_FADE_MAX_MS`; the static numbers and capped fades run without blocking.
- **ART-765** **Quick settings and AI moves shown** (`ui-ux.md` UI-920 and table 3.14). `quickMovement` on: `UnitMoved` and `UnitsSwapped` steps are instant (the badge jumps). `quickCombat` on: `CombatResolved` steps and the `UnitRemoved` (cause `killed`) inside them are instant; damage numbers still float, HP bars still tween and the death fade still plays, all without blocking. `aiMovesShown`, for steps of AI playback: `all visible` changes nothing; `combat only` makes every step instant except `CombatResolved`, `UnitRemoved` (cause `killed`), `WallsDestroyed`, `CityTransferred` and `CityRazed`; `none` makes every step instant and skips the cue-timed sounds (table 3.10 "cue" rows) of those steps, while event-timed rows still play. Events are never removed from the queue: this rule is the "filter" of ARCH-850, so the display state stays exact (ART-745).
- **ART-770** **Queue.** Steps play one after another in event `seq` order. Each step has a blocking time (table 3.7) after which the next step starts; its non-blocking remainder (number floats, HP tweens, pulses, non-blocking glides and fades) keeps playing in the `units` and `effects` layers. An **instant** step blocks 0 ms: its glides, lunges and projectiles are skipped (badges jump to the end state) and every time inside it is 0, while its non-blocking parts still play unless ART-760 removes them. A step whose tiles are all outside the viewport when it starts is instant. A non-blocking visual of a unit completes at once when a later step naming the same unit starts. **Completing** a step jumps every unit and tile it names to the step's end state, emits its `end` cue (ART-830), creates none of its transient effects that have not started and lets started ones finish. Esc and Space complete every queued step (ARCH-840): during the AI phase (`meta.phase = 'ai'`) the key is consumed by this flush (UI-230); in the player phase it keeps its `ui-ux.md` meaning (Esc UI-090, Space UI-780) and also completes the queued steps without being consumed; Space typed into a focused text field does neither.
- **ART-775** **Latency.** (a) When the controller applies a human command in the player phase, every queued step whose event belongs to AI playback (ART-750) is completed (ART-770) first, so the human's command animates at once; steps of the human's own earlier commands in the same player phase keep playing. (b) Steps of `UnitMoved` with cause `route`, `automation` or `goto` (Trader shuttles, rehoming and returns, automated units, standing `goto` moves) and of `UnitRemoved` with cause `eliminated`, `cityLost`, `deficit`, `disbanded`, `consumed` or `expired` block 0 ms; their glides and fades play without blocking, in parallel with the following steps. (c) ART-810's budget covers the whole of AI playback, standing moves and `processRound` events included.
- **ART-780** **Movement.** `UnitMoved.path` is the list of tiles entered, in order; the start is the unit's display tile, so a move has `n = path.length + 1` points and `path.length` segments. An empty path is instant. A segment between two adjacent tiles that are both visible to the human when the step starts **glides** linearly between their surface points (the water and plinth offsets interpolate too) in `perTile = floor(min(ANIM_MS_PER_TILE, floor(MOVE_STEP_MAX_MS / g)) / (animSpeed x f))` ms, where g is the number of gliding segments. A segment between non-adjacent tiles (expulsion UNIT-200, rehoming TRADE-150, a Trader returning home or to its origin, TRADE-440 and TRADE-445) is a **jump**: with `J = floor(REVEAL_FADE_MS / (animSpeed x f))`, the badge fades out at the first tile over `floor(J / 2)` ms and in at the second over the rest of J. A segment with a tile hidden from the human takes 0 ms: the badge fades out over J after its last visible tile and in over J at its next visible tile. The step blocks `perTile x g` plus J for each jump and each fade. An embarking or disembarking unit changes rim at the tile boundary.
- **ART-790** **Combat.** Melee: the attacker lunges `LUNGE_FRACTION_PCT` of the way to the defender over `LUNGE_OUT_MS` and returns over `LUNGE_BACK_MS`; impact is at the end of the lunge. Ranged, bombard, city and Encampment strikes: a projectile (`fx/arrow` for Archer, Crossbowman, Quadrireme and city or Encampment strikes before the Renaissance era; `fx/bullet` for Machine Gun; `fx/shot` for every other attacker) flies from the attacker's surface point to the target's over `PROJECTILE_MS`, on an arc of height `PROJECTILE_ARC_PCT` of the distance for `fx/arrow` and `fx/shot` from units of the Ancient to Medieval eras and straight otherwise; impact is on arrival. At impact: a white flash circle (radius 30 px, `IMPACT_FLASH_MS`), the defender shakes ±`SHAKE_PX` horizontally (3 cycles in `SHAKE_MS`; cities and districts do not shake), damage numbers "-N" (ART-795) in #e03c31 rise `DAMAGE_FLOAT_PX` over `DAMAGE_FLOAT_MS` (fading in the last 300 ms) above each side that took damage, and HP bars and city HP tween over `HP_TWEEN_MS`. A killed unit fades and shrinks (alpha 1 to 0, scale 1 to 0.8) over `DEATH_FADE_MS`, starting `DEATH_DELAY_MS` after impact. A melee attacker's advance after a kill is the following `UnitMoved` step.
- **ART-795** **Floating numbers.** Damage numbers show `Combatant.damage` as "-N" (whole HP). Yield numbers show each non-zero yield of `gained` as "+N" in its yield colour (table 3.5) followed by its outlined glyph (the `go/` frame of `yield/<yield>`, 28 px), stacked upward 30 px apart in `YieldAmounts` order; heal numbers show `UnitHealed.amount` as "+N" in #35dda4. Yields are formatted as D3 displays them: whole numbers, and one decimal when the tenths value is not a multiple of 10 (25 tenths shows "+2.5", 20 tenths "+2"). All are PixiJS `BitmapText` in one bitmap font installed at boot after `document.fonts.load('600 28px "Inter Variable"')` resolves: Inter Variable weight 600, `FLOAT_FONT_PX`, white fill tinted per use, a `FLOAT_STROKE_PX` #0b1118 stroke, characters `0123456789+-.`.
- **ART-800** **Founding and map changes.** `CityFounded`: a 6 px ring in the owner's primary colour expands from radius `FOUND_RING_R0` to `FOUND_RING_R1` over `FOUND_RING_MS` while fading out; the city frame fades in over `CITY_FADE_MS`; the new border edges pulse (alpha 0.3 to 1, twice) over `BORDER_PULSE_MS`. Other map steps are in table 3.7.
- **ART-810** **AI-playback budget.** From the start of AI playback (ART-750) until the queue plays the human's next `TurnStarted`, the played blocking time of every step (after ART-750 scaling, combat included) adds up. Once the total reaches `AI_ANIM_BUDGET_MS`, every further step of that AI playback is instant, except combat steps (`CombatResolved` and the `UnitRemoved` with cause `killed` inside it, ART-830), which play with `f = 2 x AI_ANIM_SPEED`. The total resets when the queue plays the human's `TurnStarted`.
- **ART-820** **Notifications** (`ui-ux.md` places them; levels are UI-690's): a new notification card slides in 24 px from the right while fading in over `NOTIFY_IN_MS`; a dismissed one fades over `NOTIFY_OUT_MS`. A card is **urgent** when its kind's Urgent flag in `ui-ux.md` table 3.7 is "yes", or is "when A" and the card takes class A (by table 3.7's Source column); an urgent card shown at level popup or toast pulses its outline `NOTIFY_URGENT_PULSES` times, `NOTIFY_PULSE_MS` each, when it appears. No other card pulses, whatever its level. Their sounds are ART-965.
- **ART-830** **Cues.** For every event it receives, the `AnimationQueue` emits cues `{ seq, cue }` with `cue` in `start`, `impact` (`CombatResolved` only) and `end`, when the queue reaches the event: `start` when its step starts, `impact` at its impact time, `end` when its blocking time ends. An event with no step, or with an instant step, emits all three at its start. A `UnitRemoved` (cause `killed`) **inside a combat step**, that is, whose unit is a `killed` attacker or defender of the nearest earlier `CombatResolved` of the same command, emits all three at that step's impact + `DEATH_DELAY_MS` (scaled by ART-750; 0 in an instant step), and nothing more when the queue later reaches it. A step completed by ART-770 or ART-775 emits `end` only: its unfired `start` and `impact` cues are never emitted, so their cue-timed sounds are skipped. The app root in `client/ui` passes this cue stream to the audio engine (`audio.attachCueSource`), so `client/audio` never imports `client/anim` (ARCH-090).
- **ART-840** Continuous effects outside the queue: the selection ellipse pulses alpha 0.6 to 1.0 with period `SELECT_PULSE_MS`; under reduced motion it is static at alpha 1.0.

### 2.12 Audio engine

- **ART-850** `client/audio` exports `type MusicContext = { screen: 'menu' | 'game'; era: EraId; atWar: boolean; ended: EventOf<'GameEnded'> | null }` and the interface `AudioEngine { resume(): void; play(id: SoundId, opts?: { tile?: TileIndex }): void; soundFor(e: GameEvent): SoundId | null; setVolume(bus: Bus, v: number): void; setMuted(bus: Bus, m: boolean): void; setMusicContext(ctx: MusicContext): void; handleEvent(e: GameEvent): void; attachCueSource(src: CueSource): void; attachTileLocator(locate: (t: TileIndex) => { x: number; y: number; inViewport: boolean }): void; dispose(): void }` (`SoundId` is the union of table 3.8's IDs, `Bus` of ART-870's buses). Implementations: `WebAudioEngine`; `NullAudioEngine` (`?noaudio=1`, headless runs, ARCH-850); `RecordingAudioEngine` (tests: records `{ id, bus, atMs }` for every sound that starts, and takes an injected `random(): number` in [0, 1) and `now(): number` in ms, which drive rate variation, shuffles, cooldowns, the AI cap, the notification gap and jingle timing). `play` positions a sound through the locator (ART-890); `soundFor` returns the sound that table 3.10 selects for an event, or null (ART-965). `client/boot` attaches the locator, implemented with `client/render`'s camera and `hexToScreen`, because neither `client/audio` nor `client/ui` may import `client/render` (ARCH Table 3.1).
- **ART-860** One `AudioContext` is created and resumed on the first `pointerdown` or `keydown` (autoplay policy). Before that, `play` calls are dropped, not queued. After resuming, every sound of table 3.8 is fetched and decoded into an `AudioBuffer` (about 1.2 MB of MP3), and music is re-evaluated (ART-970), so the menu track starts on the first gesture.
- **ART-870** **Buses.** `master` connects to the destination; `music`, `sfx`, `ui` and `ambience` connect to `master`. A bus gain is `(v / 100)²` for its volume setting v (0 to 100), or 0 while muted. The settings are `ui-ux.md` table 3.14's Audio rows (keys and defaults are that table's; persisted through host settings, ARCH-140): bus `master` reads `volMaster` (default 80) and `muteMaster`, `music` reads `volMusic` (60) and `muteMusic`, `sfx` reads `volSfx` (80) and `muteSfx`, `ui` reads `volUi` (70) and `muteUi`, and `ambience` reads `volAmbience` (60) and `muteAmbience`; every mute is a boolean, default false. Version 1 ships no ambience sound (table 3.8 has no `ambience` row), so `ui-ux.md` hides the `volAmbience` and `muteAmbience` controls while no table 3.8 row uses that bus (table 3.14).
- **ART-880** **Voices.** At most `SFX_VOICES_MAX` sounds play at once on `sfx` and `ui` together. A new sound beyond the limit stops the oldest playing sound of the lowest priority below or equal to its own; if every playing sound has a higher priority, the new sound is dropped. A sound ID that started less than `SFX_COOLDOWN_MS` ago is not restarted. Rows marked "vary" play at `playbackRate = 1 + r x SFX_RATE_VARY_PCT / 100` with r uniform in [-1, 1]. Each sound plays at its `gainDb` (table 3.8).
- **ART-890** **Position.** A sound played with a tile is placed through the tile locator (ART-850): it is panned by `clamp((x - w/2) / (w/2), -1, 1) x PAN_MAX`, with x the tile's screen x and w the canvas width, both in CSS px, and plays at `OFFSCREEN_GAIN_PCT` of its gain when `inViewport` is false. A sound without a tile plays centred at full gain.
- **ART-895** **Positioned sounds.** `handleEvent` passes a tile only for these rows of table 3.10: `UnitMoved`, the last tile of `path`; `CombatResolved`, `defender.tile`; `UnitRemoved`, `tile`; `UnitPromoted` and `UnitUpgraded`, the unit's display tile; `ImprovementBuilt`, `Pillaged`, `CityFounded`, `CityRazed` and `DistrictCompleted`, the event's `tile`; `WallsDestroyed` and `ReligionSpread`, the city's tile. Jingles, the stinger, bells, `sfx.choir`, `sfx.trade` and every `ui.*` sound are never positioned.
- **ART-900** **AI playback.** During AI playback (ART-750) at most `AI_COMBAT_SOUNDS_PER_SECOND` (ARCH constant, 3) combat sounds (table 3.9) start in any sliding 1,000 ms window; extra ones are dropped.
- **ART-910** **Hidden tab.** While the setting `muteWhenHidden` (`ui-ux.md` table 3.14, default on) is on: when `document.hidden` becomes true the master gain ramps to 0 over `HIDDEN_FADE_MS`, the music element pauses and no new sound starts; on return the gain ramps back and the music resumes. While it is off, hiding the tab changes nothing.
- **ART-920** **Music element.** Music streams through one `HTMLAudioElement` (`preload="none"`) connected by a `MediaElementAudioSourceNode` to the `music` bus (ARCH-850). A track change fades the element out over `MUSIC_FADE_OUT_MS`, sets the new source, plays and fades in over `MUSIC_FADE_IN_MS`. Jingles and the wonder stinger are decoded buffers on the `music` bus; while one plays, the music element's gain ramps to `MUSIC_DUCK_PCT` over `DUCK_ATTACK_MS` and back over `DUCK_RELEASE_MS` after it ends.
- **ART-925** **One jingle at a time.** At most one jingle or stinger (the `music`-bus buffers of table 3.8) plays at a time. The event-timed jingle requests of one **delivery** (the events of one applied command, ARCH-510 and ARCH-520) are collected, and only the one of highest class is requested (ties: lowest `seq`). A jingle requested while another plays is dropped unless its class is higher, in which case the playing one stops (ramping to 0 over `DUCK_ATTACK_MS`, music staying ducked) and the new one starts; ties keep the playing one. Classes, high to low: 6 `stinger.wonder`; 5 `jingle.era`, `jingle.world_era`, `jingle.golden`, `jingle.heroic`; 4 `jingle.city_captured`, `jingle.project`; 3 `jingle.natural_wonder`, `jingle.civs_met`, `jingle.quest`, `jingle.village`, `jingle.camp`; 2 `jingle.gp_recruited`, `jingle.gp_activated`; 1 `jingle.tech`, `jingle.eureka`. `SFX_COOLDOWN_MS` applies per ID to jingles too.

### 2.13 Sounds and music

- **ART-930** The sound catalogue is table 3.8. Output files are `public/assets/audio/sfx/<id with "." replaced by "_">.mp3`, `stinger.wonder` included (`sfx/stinger_wonder.mp3`, encoded per table 3.12's music row).
- **ART-940** `handleEvent` plays the sound of the first matching row of table 3.10 for each event, at most one sound per event. "Seen" means the event's `seenBy` contains the human's CivId; rows marked "cue" wait for that event's cue (ART-830), others play when the controller delivers the event. A sound with a tile is positioned by ART-895. Events of a civilization other than the human's play only where the row says so.
- **ART-950** The combat sound is chosen by the attacker (table 3.9).
- **ART-960** Interface sounds (table 3.10, interface block) are triggered by `client/ui` and `client/input` directly, not by game events. One input plays one interface sound: `ui.open`, `ui.close`, `ui.tab`, `ui.toggle`, `ui.select`, `ui.end_turn`, `ui.confirm` or `ui.error` replaces `ui.click`, which plays only for an activation that triggers none of them.
- **ART-965** **Notification sounds** (`client/ui`, `ui-ux.md` UI-690). For each delivery (ART-925), `client/ui` plays at most one notification sound, chosen from the notification cards the delivery posts. A card **counts** only when all of these hold: (1) its kind's Sound flag in `ui-ux.md` table 3.7 is "yes", or is "when A" and the card takes class A (by table 3.7's Source column); (2) it is shown at level popup or toast (levels log and off never sound); (3) none of its source events has a table 3.10 sound (`audio.soundFor(e)` is null for each), nor has the generic event emitted with one of them for the same change (ARCH Table 3.10's note: the `CityTransferred` emitted with a `CityRevolted` or `FreeCityJoined` of the same city, the `CityRemoved` emitted with a `CityRazed`), so one change never sounds twice. A UI-730 derived alert's source events are the events it fires for; cards whose Source is "check" or "blocker" have no source event and pass (3). The sound is `ui.alert` if any counting card is at level popup, else `ui.notify` if any counting card is at level toast, else none. Kinds whose Sound flag is "no" (every info and log kind, and `unitsNeedOrders`) never sound at any level, and neither do advisor warnings (`ui-ux.md` table 3.8) or lesson cards. No notification sound starts within `NOTIFY_SOUND_GAP_MS` of the previous one. Notification sounds are not positioned.
- **ART-970** **Music context.** `client/ui` calls `setMusicContext` whenever a field of `MusicContext` (ART-850) changes: `screen` is `'menu'` on the main menu, setup and loading screens and `'game'` otherwise; `era` is the human's current era (eras-ages.md); `atWar` is true while the human is at war with at least one living major civilization; `ended` is the `GameEnded` event while `meta.phase` is `'ended'` and null otherwise, so `GameContinued` sets it back to null. The wanted list is `menu` (looped) when `screen` is `'menu'`; else, while `ended` is set, its end track (table 3.11, chosen by `humanResult`, then `type`), played once and followed by silence; else `war` when `atWar`; else the playlist of `era`. Music is re-evaluated when a track ends (the next track of a playlist follows after `MUSIC_GAP_MS` of silence), when the `AudioContext` resumes (ART-860) and on every context change. A change of `screen`, `ended` becoming set, and `atWar` becoming true switch at once (ART-920 fade). An `era` change and `atWar` becoming false never interrupt a track: the next track comes from the new list. When `ended` becomes null (`GameContinued`), the era or war list starts after `MUSIC_GAP_MS` if no track is playing; a still-playing end track finishes first.
- **ART-980** **Order.** Each playlist plays from a shuffle bag: the tracks in random order (client randomness, not the game RNG); when the bag is empty it is refilled and reshuffled, and if its first track equals the last one played, the first two swap. A track that fails to load is skipped after `MUSIC_FAIL_SKIP_MS`; after `MUSIC_FAIL_MAX` consecutive failures music stops until the next trigger (ART-970). Each playlist keeps its own bag across switches (to `war` and back, or to an end track and back), so a switch neither restarts nor reshuffles it.
- **ART-990** **Formats and loading.** All audio ships as MP3 (Ogg Vorbis is only partly supported in Safari before 18.4), encoded by `tools/transcode-audio.ts` (run as `npm run audio`; the `audio` script of ARCH Table 2.3, `node tools/transcode-audio.ts`; it calls ffmpeg, which only the machine running it needs) to table 3.12, from `vendor/` sources. Outputs are committed normally, without Git LFS (the music of table 3.11, stinger included, is about 73 MB at 96 kbps; ruling F3); CI never runs ffmpeg. Music tracks load when first played; every table 3.8 row is fetched and decoded after the first gesture (ART-860).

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
| District medallion | pointy-top hexagon | 56 wide | district colour | #1b2633 (3) | #ffffff (#1b2633 on fills marked "dark" in 3.5) |
| World wonder medallion | pointy-top hexagon | 64 wide | #f2c14e | #7a5a10 (3) | #1b2633 |
| Natural wonder medallion | pointy-top hexagon | 72 wide | #2f6f5e | #f2c14e (3) | #f2c14e |
| Barbarian camp flag / tribal village flag | circle | 40 | #1b1b1b / #f4e3c1 | #e03c31 / #8c5a3c (3) | #e03c31 / #8c5a3c |
| Order icon, owner emblem tab | circle | 24 | #1b2633 / owner primary | none | #ffffff / owner secondary |
| Tech, policy, belief, building, improvement, project, ability, dedication, great-person portrait | rounded square, corner radius 20% | DOM only | era / tree / belief class / district / #8c6d4f / district or #f2c14e for victory projects / era / #8c6d4f / class colour | none | #ffffff (#1b2633 on fills marked "dark" in 3.5) |
| Leader medallion / civilization emblem / city-state type / religion / era | circle | DOM only | owner primary / owner primary / palette primary / religion lens colour (`religion.md` table 3.7) / era colour | owner secondary, 6% of the diameter / same / none / none / none | owner secondary / owner secondary / palette secondary / whichever of #ffffff and #1b2633 has the higher WCAG contrast ratio with the fill (#1b2633 on Buddhism, Hinduism, Islam and Taoism) / #ffffff |

### 3.5 Colours

| Item | Colours |
|---|---|
| Districts | City Center #8a8f98; Campus #3f7fd1; Holy Site #d9c36a (dark); Encampment #b03a2e; Theater Square #8e5bb5; Commercial Hub #e0a526 (dark); Harbor #2a8fb8; Entertainment Complex #59a84b (dark); Industrial Zone #d9772b; Aqueduct #6fb3c9 (dark); uniques as the district they replace |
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
| `order/heal` | health-normal | `order/goto` | footprint | `order/automate` | auto-repair |
| `order/embarked` | paper-boat | `order/route` | crossroad | `map/woods` | pine-tree |
| `map/rainforest` | palm-tree | `map/marsh` | reed | `map/oasis` | oasis |
| `map/floodplains` | high-grass | `map/pillaged` | burning-embers | `fx/arrow` | plain-arrow |
| `fx/shot` | cannon-ball | `fx/bullet` | bullets | `default` | flying-flag |
| `promo/tier1` | rank-1 | `promo/tier2` | rank-2 | `promo/tier3` | rank-3 |
| `fx/sparkle` | sparkles |  |  |  |  |

**3.6.12 Interface keys** (`ui-ux.md` uses these, the other 3.6 keys and ART-445's assignments for every interface icon it shows; an icon it needs that has none is added here in the same change). The tables below form one subsection: ART-370 applies across all of them, so no glyph appears twice in 3.6.12. A glyph that also appears in another subsection (`village`, `old-wagon`) is allowed by ART-370 and names the same concept there.

General:

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `ui/capital` | round-star | `ui/locked` | padlock | `ui/eureka` | lightning-helix |
| `ui/done` | check-mark | `ui/warning` | hazard-sign | `ui/info` | info |
| `ui/close` | cancel | `ui/kill` | skull-crossed-bones | `ui/may_kill` | skull-crack |
| `ui/no_kill` | heart-shield | `ui/current` | gears | `ui/damaged` | broken-shield |
| `ui/strike` | on-target | `ui/victory` | trophy-cup | `ui/aura` | aura |
| `ui/advisor` | owl | `ui/lesson` | light-bulb |  |  |

Unit actions (`ui-ux.md` table 3.3; the other actions use ART-445's keys):

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `action/move` | walk | `action/swap` | back-forth | `action/attack` | piercing-sword |
| `action/found_city` | village | `action/remove_feature` | axe-in-stump | `action/harvest` | sickle |
| `action/repair` | monkey-wrench | `action/choose_route` | direction-signs | `action/spread_religion` | prayer-beads |
| `action/activate` | power-button | `action/skip` | fast-forward-button | `action/promote` | upgrade |
| `action/upgrade` | armor-upgrade | `action/clear_order` | broom | `action/delete` | trash-can |
| `action/undo` | anticlockwise-rotation | `action/go_nearest` | position-marker |  |  |

Map controls (UI-180) and lens bar (UI-790, table 3.10):

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `ui/zoom_in` | expand | `ui/zoom_out` | contract | `ui/centre_selection` | convergence-target |
| `ui/prev_unit` | player-previous | `ui/next_unit` | player-next | `ui/cursor` | arrow-cursor |
| `ui/hide_hud` | invisible | `ui/strategic_view` | treasure-map | `lens/settler` | old-wagon |
| `lens/adjacency` | honeycomb | `lens/resources` | crystal-cluster | `lens/builder` | hammer-nails |
| `lens/borders` | palisade | `lens/trade` | caravan | `lens/religion` | holy-symbol |
| `lens/loyalty` | crowned-heart | `lens/yields` | cornucopia | `lens/resource_icons` | gold-nuggets |
| `lens/grid` | hexes |  |  |  |  |

Top bar (`ui-ux.md` table 3.2):

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `ui/diplomacy` | discussion | `ui/reports` | checklist | `ui/log` | notebook |
| `ui/civilopedia` | bookmarklet | `ui/menu` | hamburger-menu | `ui/luxuries` | gems |
| `ui/turn` | sands-of-time | `ui/victory_domination` | hill-conquest | `ui/victory_science` | space-shuttle |
| `ui/victory_culture` | laurels-trophy |  |  |  |  |

Ages (`eras-ages.md` section 7: the top bar's projected-age icon, `ui-ux.md` table 3.2 item 7; the era panel, the transition screen and the timeline's age badges):

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `ui/age_dark` | eclipse | `ui/age_normal` | sun-cloud | `ui/age_golden` | sun-radiations |
| `ui/age_heroic` | shining-sword |  |  |  |  |

Diplomacy (UI-200, UI-620, UI-630; attitude bands of `diplomacy.md` table 3.1):

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `ui/war` | crossed-swords | `ui/alliance` | shaking-hands | `ui/pact` | bordered-shield |
| `ui/friendship` | three-friends | `ui/denounced` | thumb-down | `ui/untrustworthy` | backstab |
| `ui/proposal` | scroll-quill | `ui/hostile` | enrage | `ui/band_unfriendly` | angry-eyes |
| `ui/band_neutral` | shrug | `ui/friendly` | thumb-up | `ui/band_close` | heart-wings |

City banner (UI-360; `cities.md` tables 3.5 and 3.6; `loyalty.md` section 7) and trade routes (`trade.md` table 3.2):

| ID | Glyph | ID | Glyph | ID | Glyph |
|---|---|---|---|---|---|
| `ui/occupied` | manacles | `ui/besieged` | siege-tower | `ui/cannot_revolt` | locked-heart |
| `ui/quest` | tied-scroll | `amenity/ecstatic` | party-popper | `amenity/happy` | cheerful |
| `amenity/content` | meditation | `amenity/displeased` | worried-eyes | `amenity/unhappy` | despair |
| `amenity/unrest` | pitchfork | `housing/ok` | house | `housing/slowed` | snail |
| `housing/stopped` | halt | `route/domestic` | huts-village | `route/international` | world |
| `route/city_state` | tower-flag | `route/sea` | cargo-ship |  |  |

Meanings: `ui/no_kill` is the outcome "cannot kill" beside `ui/kill` ("kills") and `ui/may_kill` ("may kill") (UI-310, UI-330); `ui/current` is the tech card's current-research gear (table 3.4); `ui/aura` marks each unit receiving a Great General or Admiral aura (`great-people.md` section 7); `ui/advisor` and `ui/lesson` head advisor-warning and lesson cards (UI-720, UI-890). `lens/resource_icons` is the Q toggle, `lens/yields` the Y toggle and `lens/grid` the G toggle; `ui/strategic_view` is the Backslash toggle; `ui/hide_hud` serves both "Hide interface" and "Show interface" (UI-220). The four age keys follow `eras-ages.md`'s ages Dark, Normal, Golden and Heroic. The five attitude bands are, from Hostile to Close, `ui/hostile`, `ui/band_unfriendly`, `ui/band_neutral`, `ui/friendly`, `ui/band_close`. The amenity keys follow `cities.md` table 3.6's six levels and the housing keys its table 3.5's three rows ("Housing ok", "Growth slowed", "Growth stopped"). `route/sea` marks a route whose path uses water (TRADE-520), beside its kind's key.


### 3.7 Animation steps

Base durations at speed 1 (ART-750); a duration written with constants is that formula, with its initial value in parentheses. "Blocks" is the time before the next queued step starts; the rest of the step plays on without blocking. ART-760, ART-765, ART-770, ART-775 and ART-810 make steps instant. An event with no row, or with "none", has no step, but still updates the display state (ART-745) and emits its cues (ART-830).

| Event (ARCH Table 3.10) | Step | Blocks (ms) | Visual |
|---|---|---|---|
| `UnitMoved` | move | ART-780 (`perTile x g` plus jumps and fades) | badge glides between surface points |
| `UnitsSwapped` | swap | `ANIM_MS_PER_TILE` (120) | both badges glide one tile at once |
| `UnitCreated`, cause other than `upgraded` | pop | 200 | badge scales 0 to 1 |
| `UnitCreated`, cause `upgraded` | none | — | the `UnitUpgraded` step shows the change (UNIT-910) |
| `UnitRemoved`, cause `killed` | death | 0 inside a combat step (ART-830); else `DEATH_FADE_MS` (400) | ART-790 |
| `UnitRemoved`, cause `eliminated`, `cityLost`, `deficit`, `disbanded`, `consumed` or `expired` | fade | 0 (ART-775) | alpha 1 to 0 over 300, without blocking |
| `UnitRemoved`, other causes | fade | 300 | alpha 1 to 0 |
| `UnitCaptured` | recolour | 250 | fill and rim cross-fade to the new owner |
| `UnitHealed` | heal | 0 | HP bar tweens to `hp + amount` over `HP_TWEEN_MS`; "+N" (`amount`) rises in #35dda4 like a damage number (ART-795) |
| `UnitPromoted` | promote | 0 | pips update; HP bar tweens to `min(100, hp + PROMOTION_HEAL)` over `HP_TWEEN_MS`; order icon cleared |
| `UnitUpgraded` | upgrade | 200 | glyph cross-fades from the `from` type to the `to` type; order icon cleared |
| `UnitOrderChanged` | order | 0 | order icon updates (ART-390) |
| `CombatResolved`, `melee` | lunge | `LUNGE_OUT_MS + LUNGE_BACK_MS` (300); if a unit dies, `LUNGE_OUT_MS + DEATH_DELAY_MS + DEATH_FADE_MS` (700) | ART-790; impact at `LUNGE_OUT_MS` |
| `CombatResolved`, other kinds | projectile | `PROJECTILE_MS + DEATH_DELAY_MS` (450); if a unit dies, `PROJECTILE_MS + DEATH_DELAY_MS + DEATH_FADE_MS` (850) | ART-790; impact at `PROJECTILE_MS` |
| `WallsDestroyed` | dust | 400 | 8 #bdb3a0 particles from radius 0 to 50 px, fading |
| `CityFounded` | found | `FOUND_RING_MS` (600) | ART-800 |
| `CityTransferred`, `CityRevolted`, `FreeCityJoined` | ring | `FOUND_RING_MS` (600) | ring as `CityFounded` in the new owner's primary colour; frame and banner change at start |
| `CityTransferred` after a `CityRevolted` or `FreeCityJoined` for the same city in the same command | none | — | the earlier ring shows it; its cues are emitted with that step's cues |
| `CityRazed` | raze | 600 | city frame fades out; dust as `WallsDestroyed` |
| `TileClaimed` | flash | 0 | new border edges fade from #ffffff to the owner colour over 500 |
| `ImprovementBuilt` | build | 300 | frame fades in; dust puff of 4 particles |
| `FeatureRemoved`, `ResourceHarvested` | clear | 300 | feature fades out; `gained` rises as "+N" numbers (ART-795) |
| `Pillaged` | pillage | 300 | tint to #808080 and the ember mark fade in; the pillaging unit's HP bar tweens to `hp + healed` over `HP_TWEEN_MS` |
| `DistrictCaptured` | pillage | 300 | the Encampment's tint and ember mark fade in as for `Pillaged`; its owner does not change (DIST-660) |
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

Paths are under `vendor/`. Priority 3 is highest; priorities rule the `sfx` and `ui` voices (ART-880). Jingles (`jingle.*`, `stinger.*`) use the `music` bus, duck music (ART-920) and play one at a time by class (ART-925). Every row's output is `public/assets/audio/sfx/<id>.mp3` (ART-930).

| Sound ID | Source file | Licence (author) | Bus | Pri | Vary | Gain dB |
|---|---|---|---|---|---|---|
| `ui.click` | `kenney/interface-sounds/Audio/click_002.ogg` | CC0 (Kenney) | ui | 1 | no | -6 |
| `ui.toggle` | `kenney/interface-sounds/Audio/toggle_002.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.tab` | `kenney/interface-sounds/Audio/switch_002.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.open` / `ui.close` | `kenney/interface-sounds/Audio/open_002.ogg` / `close_002.ogg` | CC0 | ui | 1 | no | -6 |
| `ui.error` | `kenney/interface-sounds/Audio/error_004.ogg` | CC0 | ui | 2 | no | -6 |
| `ui.confirm` / `ui.peace` | `kenney/interface-sounds/Audio/confirmation_002.ogg` / `confirmation_003.ogg` | CC0 | ui | 2 | no | -6 |
| `ui.notify` | `kenney/interface-sounds/Audio/bong_001.ogg` | CC0 | ui | 2 | no | 0 |
| `ui.alert` | `kenney/interface-sounds/Audio/question_002.ogg` | CC0 | ui | 2 | no | 0 |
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

"Human" is the human's CivId; "seen" as ART-940. Timing: "event" plays when the controller delivers the event; "cue" waits for the event's cue (ART-830; skipped when the step is completed early); "input" is ART-960; "notification" is ART-965. Positions: ART-895.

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
| `ProjectCompleted` | civ is the human and `project` is a victory project (`projects.json` kind `'victory'`: `proj.launch_booster`, `proj.launch_guidance`, `proj.launch_capsule`, `proj.utopia`) | `jingle.project` | event |
| `WonderCompleted` | civ is the human | `stinger.wonder` | cue start |
| `TechResearched` / `EurekaTriggered` | civ is the human | `jingle.tech` / `jingle.eureka` | event |
| `CivEraEntered` | civ is the human | `jingle.era` | event |
| `WorldEraStarted` | always | `jingle.world_era` | event |
| `AgeStarted` | civ is the human; age golden / heroic / dark (normal: none) | `jingle.golden` / `jingle.heroic` / `sfx.bell_dark` | event |
| `PolicyAdopted` | civ is the human | `ui.policy` | event |
| `PantheonFounded` | civ is the human | `sfx.choir` | event |
| `ReligionFounded` | civ is the human | `sfx.choir` | event |
| `ReligionSpread` | seen | `sfx.religion_spread` | cue start |
| `GreatPersonRecruited` / `GreatPersonActivated` | civ is the human | `jingle.gp_recruited` / `jingle.gp_activated` | event / cue start |
| `TradeRouteStarted` | owner is the human | `sfx.trade` | event |
| `EnvoysSent` / `QuestCompleted` | civ is the human | `ui.envoy` / `jingle.quest` | event |
| `CivsMet` | `a` or `b` is the human | `jingle.civs_met` | event |
| `WarDeclared` | the human is aggressor, target or in `joined` | `sfx.bell_war` (music: ART-970) | event |
| `PeaceMade` | `a` or `b` is the human | `ui.peace` | event |
| `CampDestroyed` / `VillageEntered` / `NaturalWonderDiscovered` | by or for the human | `jingle.camp` / `jingle.village` / `jingle.natural_wonder` | cue start |
| `VictoryWarning` / `CivEliminated` | always | `sfx.bell_warning` / `sfx.bell_eliminated` | event |
| `SpaceComponentLost` | civ is the human | `sfx.bell_loss` | event |
| `GameEnded` | always | no sound; the end track starts through `MusicContext.ended` (3.11, ART-970) | — |
| Interface: button or menu item activated, when no row below applies (ART-960) | — | `ui.click` | input |
| Interface: command rejected by `validateCommand`, or a disabled button clicked | — | `ui.error` | input |
| Interface: screen or modal opened / closed; tab changed; toggle changed | — | `ui.open` / `ui.close`; `ui.tab`; `ui.toggle` | input |
| Interface: a unit becomes the selection; End Turn pressed; deal accepted or dialog confirmed | — | `ui.select`; `ui.end_turn`; `ui.confirm` | input |
| Notification: a delivery posts a counting card (ART-965: table 3.7 Sound flag set, no event sound) at level popup | ART-965 | `ui.alert` | notification |
| Notification: a delivery posts a counting card at level toast and none at popup | ART-965 | `ui.notify` | notification |

No other event plays a sound. Another civilization's wonder, religion or war sounds only through ART-965, per `ui-ux.md` table 3.7's Sound column and level (a rival's `religionFounded` popup plays `ui.alert`; `worldNews`, Sound no, never sounds). District projects (kind `'district'`, which restart by themselves, DIST-610) play no sound when they complete. `VictoryAchieved` plays nothing, because the end track follows on `GameEnded` (ARCH Table 3.10 gives it no S consumer).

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
| End tracks, by `GameEnded.humanResult`, then `type` | `victory` with `science`: Fanfare for Space (1:01); `victory` with `domination` or `culture`: Egmont Overture Finale (1:44); `defeat`, `eliminated` or `retired`, any type (an AI's science victory is a `defeat`, VIC-700): News of Sorrow (0:53) | 3:38 |
| Stinger | Discovery Hit (0:15), as `stinger.wonder`, output `public/assets/audio/sfx/stinger_wonder.mp3` (ART-930), not under `music/` | 0:15 |

### 3.12 Audio formats

| Class | Encoding | Loudness and editing |
|---|---|---|
| `ui.*`, `sfx.*` | MP3 CBR 96 kbps, mono, 44,100 Hz | leading silence below -50 dBFS removed; trailing silence below -50 dBFS removed after 100 ms; sample peak normalised to -3.0 dBFS |
| `jingle.*` | MP3 CBR 112 kbps, stereo, 44,100 Hz | integrated loudness -16 LUFS, true peak -1.5 dBTP |
| Music and `stinger.wonder` | MP3 CBR 96 kbps, stereo, 44,100 Hz (ruling F3) | two-pass ffmpeg `loudnorm` (I -16, TP -1.5, LRA 11, `linear=true`) |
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
| `ROAD_STUB_PCT` | 50 | % of the edge-midpoint-to-surface-point distance | 30 to 70 | design (roads meet buildings, ART-260) |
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
| `FLOAT_FONT_PX`, `FLOAT_STROKE_PX` | 28, 3 | px | 22 to 36, 2 to 4 | design (legible over any terrain at zoom 1) |
| `HP_TWEEN_MS` | 300 | ms | 150 to 500 | design |
| `DEATH_DELAY_MS`, `DEATH_FADE_MS` | 150, 400 | ms | 0 to 300, 250 to 600 | design |
| `FOUND_RING_MS`, `CITY_FADE_MS`, `BORDER_PULSE_MS` | 600, 400, 800 | ms | 400 to 1,000 | design |
| `FOUND_RING_R0`, `FOUND_RING_R1` | 20, 110 | px | 10 to 40, 80 to 140 | design |
| `REVEAL_FADE_MS` | 250 | ms | 0 to 500 | design |
| `SELECT_PULSE_MS` | 1,200 | ms period | 800 to 2,000 | design |
| `NOTIFY_IN_MS`, `NOTIFY_OUT_MS` | 200, 300 | ms | 100 to 400 | design |
| `NOTIFY_URGENT_PULSES`, `NOTIFY_PULSE_MS` | 2, 500 | count, ms | 1 to 3, 300 to 800 | design |
| `DAMAGE_STATIC_MS`, `REDUCED_FADE_MAX_MS` | 600, 200 | ms | 400 to 1,000, 0 to 300 | WCAG reduced motion |
| `AI_ANIM_BUDGET_MS` | 4,000 | played ms per AI playback (ART-810) | 2,000 to 8,000 | ruling B12, `player-feedback.md` row 1; section 11 |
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

ARCH owns `ANIM_MS_PER_TILE` (120), `AI_ANIM_SPEED` (2), `AI_COMBAT_SOUNDS_PER_SECOND` (3), `STRATEGIC_ZOOM`, `DEFAULT_ZOOM`, `ZOOM_MIN`, `ZOOM_MAX` and `CHUNK_SIZE` (8); units-combat.md owns `PROMOTION_HEAL` (50, ART-745); this document uses them unchanged.

## 5. Edge cases

| Situation | Outcome |
|---|---|
| A unit stands on Great Barrier Reef or Crater Lake | Water tiles: surface point +16 (ART-120) |
| Woods with a Lumber Mill; bananas with a Plantation on rainforest | The top slot wins (ART-210); `dirt_lumber` shows trees itself |
| A two-tile natural wonder | Both tiles draw their frame; one medallion, on the first tile (ART-420) |
| A city captured or flipped | Frame and border colour change when the queue plays the event; a ring in the new owner's colour (table 3.7) |
| A city revolts to a Free City, or a Free City joins a civilization | One ring, from `CityRevolted` or `FreeCityJoined`; the following `CityTransferred` has no step and sounds with that ring (table 3.7) |
| An Encampment is captured (`DistrictCaptured`) | It is drawn pillaged; owner, ring and medallion colour stay (table 3.7, DIST-660) |
| Walls at 0 HP after `WallsDestroyed` | The wall props stay until the walls are gone (ART-240) |
| A road tile with no road neighbour | A dot at the surface point; nothing on a tile whose top slot is occupied (ART-260) |
| The human acts while steps are queued | Input is never blocked (ARCH-840); the first human command completes every leftover AI-playback step (ART-775); the human's own steps keep playing; Esc or Space completes every queued step (ART-770) |
| A combat step is completed before its impact (Esc, Space or ART-775) | Its combat and death sounds never play; HP bars and badges jump to the end state; no damage number appears (ART-770, ART-830) |
| A Trader is rehomed or returns home far away | Its one-tile path is a jump (fade out, fade in), and it blocks nothing (ART-775, ART-780) |
| `aiMovesShown` is `none` and an AI declares war on the human | Every AI-playback step is instant and cue-timed sounds are skipped; `sfx.bell_war` (event-timed) still plays and the music switches to `war` (ART-765, ART-970) |
| The tab is hidden during the AI phase | Steps take 0 ms (ARCH section 5); with `muteWhenHidden` on no sound starts (ART-910); the turn summary still lists the events |
| A sound file fails to decode | Logged to `__game.errors` in debug builds; that sound is silent; nothing else changes |
| War declared on the human during an era track | Fade to the `war` list within 2 s (ART-970) |
| The last war ends during the gap between tracks | The next track comes from the era list |
| `GameContinued` after a victory | If the end track has finished, the era or war list starts after `MUSIC_GAP_MS`; if it is still playing, it finishes first (ART-970) |
| An AI wins by science | `GameEnded {humanResult: 'defeat', type: 'science'}` plays News of Sorrow, not Fanfare for Space (table 3.11) |
| Several jingles in one command (tech, era, world era) | Only the highest class plays (ART-925) |
| A district project completes and restarts (DIST-610) | No sound; only victory projects play `jingle.project` (table 3.10) |
| An info kind (`cityGrew`, `techResearched`) is set to popup in Options | It shows as a popup but plays no notification sound and does not pulse: its table 3.7 Sound and Urgent flags are "no" (ART-965, ART-820) |
| A Sound = yes card whose source event already played a table 3.10 sound (`warDeclaredOnYou` with `sfx.bell_war`, `cityLost` with `sfx.bell_loss`, `spaceComponentLost` with `sfx.bell_loss`) | No notification sound for it; other counting cards of the same delivery still sound (ART-965) |
| Another civilization completes a wonder, founds a religion or declares war on a third | No event sound (table 3.10); its card sounds only by ART-965, following `ui-ux.md` table 3.7's Sound column and the kind's level: a `religionFounded` popup plays `ui.alert`, a `wonderCompleted` card only when it takes class A, and `worldNews` (Sound no) never |
| A vendored file changes upstream | SHA-256 mismatch fails `npm run vendor` and `licence:check` L1 |
| A new registry ID without a glyph row | `art:check` fails (ART-350) until a row is added here and in `art/manifest.json` |
| A glyph from a folder with no licence entry (`badges`, `various-artists`) | `licence:check` fails with L4 (ART-530) |
| `art:check` on macOS or Windows | PNG comparison is skipped with `WARN art:png-skipped`; every other check runs (ART-590) |

## 6. Interactions

- **architecture.md:** ARCH-790 to ARCH-880 (renderer, layout, chunks, camera, animation queue, AI-phase presentation, audio, URL options), Tables 3.1 (imports: the tile locator is wired by `client/boot`), 3.13 (layers), 3.15 (`hexToScreen`, `setSetting`, `setCamera`), 3.16 (GPU, start-up), 3.17 (CI `build` job runs `licence:check` and `art:check`), Table 2.3 (`art`, `art:check`, `licence:check`, `vendor` for ART-510 and `audio` for ART-990), Table 3.6 (`SeenTile` with the five ART-290 booleans), Table 3.10 (the A and S consumers this document reads, `UnitMoved.path` as the tiles entered, excluding the start, ART-780; `VictoryAchieved` has no S consumer), Table 3.13 (rivers and roads in layer 1 `terrain`, ART-260 and ART-270; its "Redrawn when" cells list ART-240's events and `DistrictCaptured`), ARCH-810 (one container per tile row, ART-130), ARCH-840 and ARCH-850 (instant steps stay in the queue, ART-765 and ART-770; AI playback as ART-750 defines it; ART-775), lanes E, F, G, H (Table 3.2).
- **content-registry.md:** REG-060 (art keyed by ID), REG-400 (`data/rules` IDs equal the registry), every table of section 3 (glyph completeness, ART-350).
- **civilizations.md:** CIV-030 and table 3.8 (owner colours), CIV-820 (emblems).
- **city-states.md:** table 3.1 colour keys and glyphs (flask, lyre, temple, coins, crossed swords, gear).
- **religion.md:** table 3.7 lens colours for religion badges and spread rings.
- **map.md:** MAP-950 (snapshots), MAP-960 and table 3.12 (fog), MAP-680 (natural wonder first tile), its `SeenTile` fields `resource` and `cityPopulation` (ART-290).
- **tiles-improvements.md:** table 3.2 (feature validity), TILE-330 and table 3.8 (road tiers; the world era for city-states and Free Cities).
- **units-combat.md:** unit classes, promotion slots (table 3.5), `CombatResolved` kinds, wall rules, UNIT-200 (expulsion), UNIT-580 (advance), UNIT-850 and `PROMOTION_HEAL`, UNIT-910 (upgrade events).
- **trade.md:** TRADE-150, TRADE-440, TRADE-445 and TRADE-600 (`UnitMoved` cause `route`, tiles entered).
- **districts-buildings-wonders.md:** DIST-660 (`DistrictCaptured` pillages an Encampment).
- **eras-ages.md:** the human's era (playlists, city props), the world era, ages (jingles; the `ui/age_*` icons of section 7's top bar, era panel, transition screen and timeline, ART-445), era-score icon `laurels`.
- **loyalty.md** section 7: the banner's loyalty icon is `stat/loyalty` (`crowned-heart`); "Cannot revolt" is `ui/cannot_revolt` and the occupied badge `ui/occupied` (3.6.12).
- **cities.md:** tables 3.5 and 3.6 (the `housing/` and `amenity/` keys of 3.6.12). **diplomacy.md:** table 3.1 (the five attitude-band keys). **great-people.md:** section 7 (the aura icon `ui/aura`). **trade.md:** table 3.2 (the `route/` keys).
- **districts-buildings-wonders.md and victory-flow.md:** `projects.json` kinds `'district'` (DIST-610, silent) and `'victory'` (table 3.7, `jingle.project`; table 3.10).
- **ui-ux.md:** screens; settings of table 3.14 (`animSpeed`, `quickMovement`, `quickCombat`, `aiMovesShown`, `reduceMotion`, `colourBlind`, `ownerEmblems`, `resourceIcons`, `volMaster` to `volAmbience`, `muteMaster` to `muteAmbience`, `muteWhenHidden`); UI-090, UI-230 and UI-780 (Esc and Space); UI-690 levels and table 3.7's class, Sound and Urgent columns (notification sounds ART-965: `ui.alert` at popup, `ui.notify` at toast, as UI-690 and scenario 24 say; pulses ART-820); UI-310's outcome icons `ui/kill`, `ui/may_kill` and `ui/no_kill` (3.6.12); table 3.13 state-token roles (UI-060; values in ART-060; UI-940's contrast check); every interface icon (3.6.12, ART-445); the credits screen (UI-980); badge sizes.
- **victory-flow.md:** VIC-420, VIC-440 and VIC-455 (domination, science and culture; no conquest victory), VIC-550 (`SpaceComponentLost`), VIC-700 and VIC-710 (`GameEnded.humanResult`), VIC-730 (`GameContinued`), VIC-370 (elimination removes units).
- **testing-balance.md:** includes `art-calibration.png` and the ART screenshots in the visual suite.

## 7. Player-facing information

- Badges carry no text. The only numbers this system draws are the transient floats: damage numbers show `Combatant.damage` ("-N"), yield numbers show each non-zero yield of `gained` formatted as D3 displays yields (whole numbers, one decimal when fractional: 25 tenths shows "+2.5"), heal numbers show `UnitHealed.amount` (ART-795). They vanish within `DAMAGE_FLOAT_MS` (or `DAMAGE_STATIC_MS`) and are exempt from the tooltip rule; the resulting HP shows on HP-bar hover (UI-930) and yields in `ui-ux.md`'s panels, with tooltips. Every badge's tooltip (name, and the Civilopedia link) is `ui-ux.md`'s.
- Settings exposed by `ui-ux.md` table 3.14: animation speed (1x, 2x, 3x), quick movement, quick combat, AI moves shown, reduce motion, owner emblems (Auto, On, Off), resource icons, master, music, sound-effect and interface volumes with mutes (ambience hidden while unused), mute when hidden.
- Notification cards show the glyph of their jump target (ART-445); urgent cards pulse (ART-820); one notification sound per delivery at most (ART-965).
- The credits screen lists `credits.json` (ART-660) in UI-980's section order.

## 8. AI hooks

None. The AI never reads art or audio, and no rule depends on presentation.

## 9. Test scenarios

1. **Layout.** Given the manifest layout, when `tileToWorld(3, 2)` and `tileToWorld(0, 1)` are computed, then they are (552.0, 159.35) and (92.0, 79.67) ± 0.01, and a frame placed at (552.0, 159.35) has its top-left at (456.5, -7.65).
2. **Remap reference.** Given the pixel #38e9ad and the remap `@plains`, when ART-310 runs, then the output is #b8d96a; given #34d8a0, then #accb63 (each channel ± 1).
3. **Remap key bounds.** Given the stone pixel #c2e5eb and the remap `@plains` (grass key only), then it is unchanged; given #97ffff and `ocean`, then #3fa9c9.
4. **Plinth.** Given a Mine on plains hills at world point (0, 0), when the tile renders, then the base slot draws the flat `grass@plains` frame at (0, 0) and the `building_mine@plains` frame at (0, -10), and a Warrior there has its badge centre at (0, -40).
5. **Water offset.** Given a Legion of Rome (colour 5) on land, then its shield is filled #7B3294 with rim and glyph `roman-shield` in #F0E442; when it embarks onto the coast tile (1, 1) at world point (276, 79.67), then its shield is centred at (276, 65.67) and its rim becomes #3fa9c9 with the `order/embarked` icon.
6. **Draw order.** Given tiles (5, 2) and (2, 3), then (5, 2) draws first; given (4, 3) and (5, 3), then (4, 3) draws first; within a woods-on-hills tile the `grass_hill` base draws before its two tree props.
7. **Move timing (ART-750, ART-780).** Given a move entering 3 adjacent visible tiles (`n` = 4) at speed 1 outside AI playback, then `perTile = min(120, floor(1000 / 3))` = 120 and the move blocks 360 ms; given a move entering 11 tiles, then `perTile = floor(1000 / 11)` = 90 and it blocks 990 ms; given the 3-tile move during AI playback at speed 3, then `perTile = floor(120 / 6)` = 20 and it blocks 60 ms; given the 11-tile move during AI playback at speed 2, then `perTile = floor(90 / 4)` = 22 and it blocks 242 ms (flooring per tile, not `floor(990 / 4)` = 247).
8. **Melee timeline (ART-790, ART-830).** Given a melee combat that kills the defender at speed 1 in the player phase, then the attacker's `sfx.melee_*` sound (table 3.9) is recorded and damage numbers appear at 150 ms, `sfx.unit_death` is recorded at 300 ms (impact + `DEATH_DELAY_MS`, the cue of the `UnitRemoved` inside the combat step), the death fade runs 300 to 700 ms, and the next step starts at 700 ms; the `UnitRemoved` adds no time when the queue reaches it.
9. **Combat sound.** Given a seen `CombatResolved` with a Crossbowman attacker, then `RecordingAudioEngine` records `sfx.crossbow` at that event's impact cue; given a Renaissance-era city strike, then `sfx.cannon`.
10. **AI cap.** Given five seen combats whose impacts fall at 0, 100, 200, 300 and 400 ms of AI playback, then three combat sounds are recorded; a sixth at 1,050 ms plays.
11. **Cooldown and voices.** Given two `ui.click` requests 50 ms apart, then one plays; given 12 playing priority-1 sounds and a new priority-2 sound, then the oldest priority-1 sound stops and the new one plays; given 12 priority-3 sounds and a new priority-1 sound, then it is dropped.
12. **Music (ART-970).** Given the human in the Classical era with a `classical` track playing, when `client/ui` sets the context's `era` to `era.medieval` (after `CivEraEntered`), then the track continues and the next track, 3,000 ms after it ends, is from `medieval`; when `atWar` becomes true (an AI major declared war on the human), then the track fades out over 1,000 ms and a `war` track starts at 1,000 ms; when `atWar` becomes false, the `war` track plays on and the next track is from `medieval`.
13. **Shuffle.** Given `war` with injected random order [Crusade, Five Armies, Heroic Age, Black Vortex] and a refill shuffle starting with Black Vortex, then the second cycle starts with its second track.
14. **Licence check.** Given a `sources.json` entry with licence `CC-BY-NC-4.0`, then `licence:check` fails with `ERROR licence:L2:`; given a file in `vendor/kenney/` with no entry, then `ERROR licence:L1:`.
15. **Credits.** Given the 3.6 tables, then the icon credit names exactly the folders used (Carl Olsen, Caro Asercion, Cathelineau, DarkZaitzev, Delapouite, HeavenlyDog, Lorc, Lord Berandas, Pierre Leducq, Quoting, Sbed, Skoll, Willdabeast as CC BY 3.0; Zeromancer as CC0); replacing `catapult` and `defensive-wall` with Lorc glyphs removes HeavenlyDog.
16. **Glyph validity.** Given `unit.warrior` mapped to `castle`, then `art:check` fails with ART-360; given `res.salt` mapped to `wheat` (already `res.wheat`), then it fails with ART-370.
17. **Calibration.** Given the vendored `grass_N.png`, then centre x 255.5, top vertex 290, widest row 316 with span 184, and 290 + 53.12 - 176 = 167.12 matches the anchor within 2 px.
18. **Fog.** Given an unexplored tile, then no sprite of it exists in any layer; given a fogged Farm, then its snapshot frame is drawn with a black 50% top-face and slab polygon over it and no unit badge.
19. **Upgrade abilities (ART-350).** Given `abl.mine_upgrade_2` and `abl.farm_upgrade` in `data/rules/abilities.json` and no 3.6.6 row for either, then `src/generated/glyphs.json` maps them to mine-wagon (`imp.mine`) and plow (`imp.farm`) and `art:check` passes; 3.6.5 is unchanged, so ART-370 still holds.
20. **Promotion tiers (ART-350).** `promo.battlecry` (slot 1a) resolves to `promo/tier1` (rank-1), `promo.square` (2a) to `promo/tier2` (rank-2) and `promo.elite_guard` (cap) to `promo/tier3` (rank-3).
21. **Software licences (ART-645).** Given `package-lock.json` whose runtime entry `node_modules/earcut` has `license` ISC, L6 passes; given a runtime entry with `license` GPL-3.0, `licence:check` fails with `ERROR licence:L6:`; given the same entry marked `"dev": true`, L6 passes; given `license` `(MIT OR GPL-3.0)`, L6 passes.
22. **Chunk seam (ART-130).** With `CHUNK_SIZE` 8, tile (8, 2) (chunk column 1, row container `zIndex` 2001) draws before its south-west neighbour (7, 3) (chunk column 0, `zIndex` 3000), and (7, 2) (`zIndex` 2000) draws before (8, 2).
23. **Pan and off-screen gain (ART-890).** With a canvas 1,280 CSS px wide, a sound on a tile at screen x 1,280 pans 0.5, at x 320 pans -0.25 and at x 640 pans 0; a tile whose locator returns `inViewport: false` plays at 50% of its gain; `ui.click` plays centred at full gain.
24. **Reduced motion (ART-760).** With `reduceMotion` on, a melee kill at speed 1 blocks 0 ms (the next step starts at once); there is no lunge, shake or flash; the "-N" numbers stand still for 600 ms; the death fade lasts 200 ms; `sfx.melee_*` and `sfx.unit_death` are both recorded at 0 ms.
25. **End tracks (ART-970, table 3.11).** Given `ended` = `GameEnded {winner: 1, type: 'science', humanResult: 'defeat'}`, then the current track fades out over 1,000 ms and News of Sorrow plays once; `{winner: 0, type: 'domination', humanResult: 'victory'}` plays Egmont Overture Finale; `{winner: 0, type: 'science', humanResult: 'victory'}` plays Fanfare for Space; `{winner: null, type: null, humanResult: 'retired'}` plays News of Sorrow. When the end track has finished and `ended` becomes null (`GameContinued`), the era track starts 3,000 ms later.
26. **One jingle (ART-925).** Given one delivery holding the human's `TechResearched` and then `CivEraEntered`, then `RecordingAudioEngine` records only `jingle.era`; given `jingle.era` playing when a later delivery requests `jingle.tech`, then `jingle.tech` is dropped; given `jingle.tech` playing when the queue emits the start cue of the human's `WonderCompleted`, then `jingle.tech` stops and `stinger.wonder` is recorded.
27. **Fogged city (ART-290).** Given the human's snapshot of B's non-capital city taken at population 4 (`cityPopulation` 4; `cityCapital`, `cityWalls` and `cityIndustrial` false) and B's city growing to 6 while fogged, then the human's view still draws `building_village` with no `unit_house` prop; when a human unit sees the tile again, the entry is deleted and `building_house` with the (`unit_house`, -46, +14) prop is drawn.
28. **AI budget (ART-810).** Given `AI_ANIM_BUDGET_MS` 4,000, speed 1 and 50 AI-playback `UnitMoved` steps of AI units, each entering 3 adjacent tiles that are on screen and visible together with the start, then each blocks `floor(120 / 2) x 3` = 180 ms; steps 1 to 23 play (23 x 180 = 4,140 ms; the total reaches 4,000 during step 23) and steps 24 to 50 block 0 ms; a later on-screen melee kill in the same AI playback blocks `floor(700 / 4)` = 175 ms, with its impact at `floor(150 / 4)` = 37 ms.
29. **Trader shuttles (ART-775).** Given 8 seen human Trader shuttles in `processRound` (`UnitMoved` cause `route`, 5 adjacent visible tiles entered each), then they block 0 ms in total and the next step starts at once; each badge glides its 5 tiles over `floor(120 / 2) x 5` = 300 ms in parallel; no move sound plays (table 3.10 covers causes `order` and `goto` only).
30. **First command flushes (ART-775).** Given 12 AI-playback steps still queued when the human's turn starts, when the human applies `MoveUnit`, then the 12 steps complete at once (each emits only its `end` cue, so none of their start or impact sounds play) and the human's move step starts immediately; a second human `MoveUnit` 100 ms later waits until the first move's step has blocked its full time.
31. **Path semantics (ART-780).** Given an expelled Warrior (`UnitMoved` cause `expelled`, `path` [t]) whose display tile is 3 tiles from t, at speed 1 in the player phase, then the badge fades out over 125 ms and in at t over 125 ms, and the step blocks 250 ms; a `UnitMoved` with an empty `path` blocks 0 ms; an advance (cause `advance`, one adjacent tile) blocks 120 ms.
32. **Display state (ART-745).** Given the human's Swordsman at display HP 60 upgraded to a Man-at-Arms, then `UnitUpgraded` plays a 200 ms step in which swordman cross-fades to visored-helm, and the following `UnitCreated` (cause `upgraded`) has no step; given `UnitHealed {amount: 10}` for that unit during AI playback at speed 1, the HP bar tweens to 70 over `floor(300 / 2)` = 150 ms and "+10" rises in #35dda4 while the next step starts at once; given `UnitPromoted` for it at display HP 70, the HP bar tweens to 100 and one pip is added; given `UnitOrderChanged {order: 'fortify'}`, the `order/fortify` icon appears.
33. **Notification sounds and pulses (ART-965, ART-820).** Given a delivery with `WarDeclared {target: <human>}` (table 3.10: `sfx.bell_war`) whose `warDeclaredOnYou` card is a popup, then only `sfx.bell_war` is recorded and the card pulses twice, 500 ms each (Urgent yes). Given a delivery with an own `LoyaltyWarning` (no table 3.10 row; `loyaltyWarning` Sound yes, Urgent no) shown as a popup, then `ui.alert` is recorded and the card does not pulse; with `notif.loyaltyWarning` = `toast`, the same delivery records `ui.notify`; with `notif.loyaltyWarning` = `log`, nothing. Given a delivery with `CityGrew` at level toast, then nothing is recorded (`cityGrew` Sound no), and with `notif.cityGrew` = `popup` still nothing, and the card does not pulse. Given a delivery posting a `loyaltyWarning` popup and a `cityStarved` toast (`notif.cityStarved` = `toast`), then only `ui.alert`. Given `DealEnded {cause: 'broken'}` involving the human (`dealEnded` takes class A, popup), then `ui.alert`; `DealEnded {cause: 'expired'}` (class I, toast) records nothing. Given a delivery with `SpaceComponentLost` with `civ` the human (class A, popup), then only `sfx.bell_loss` is recorded (table 3.10, so the card does not count) and its card pulses; with another civ (class I), nothing is recorded and the card does not pulse. Given a delivery with a seen `WarDeclared` between two AI civilizations (no table 3.10 sound; a `worldNews` log entry, Sound no), then nothing is recorded. Given a delivery with another civilization's `ReligionFounded` (no table 3.10 sound; `religionFounded` class A, Sound yes, popup), then `ui.alert` is recorded; with `notif.religionFounded` = `toast`, `ui.notify`; with `notif.religionFounded` = `log`, nothing. Given a delivery with another civilization's `WonderCompleted`, then `ui.alert` is recorded when the human had a site for that wonder (`wonderCompleted` class A, popup, Sound "when A") and nothing otherwise (class I, toast). Given a counting toast delivered 500 ms after a notification sound, then nothing.
34. **AI moves shown (ART-765).** With `aiMovesShown` = `combat only`, an AI `UnitMoved` step blocks 0 ms (the badge jumps) and an AI melee `CombatResolved` without a kill blocks `floor(300 / 2)` = 150 ms; with `none` that combat blocks 0 ms and no combat sound is recorded, while a `WarDeclared` on the human still records `sfx.bell_war`.
35. **Revolt (table 3.7).** Given the human's city revolting in `processRound` at speed 1 (`CityRevolted`, then `CityTransferred` to a Free City in the same command), then one ring plays, blocking `floor(600 / 2)` = 300 ms, and `sfx.bell_loss` is recorded at its start; the `cityRevolted` card (Sound yes) records no notification sound, because its generic `CityTransferred` has a table 3.10 sound (ART-965).
36. **Yield floats (ART-795).** Given `FeatureRemoved` with `gained` production 25 tenths and every other yield 0, then one number "+2.5" in #d9772b followed by the outlined production glyph rises; given food 20 and production 10 tenths, "+2" (food) and "+1" (production) rise stacked 30 px apart, food lowest.
37. **Badge contrast (table 3.4, table 3.5).** `religion.buddhism` (#F2C14E) gets a #1b2633 glyph (9.12:1, against 1.68:1 for white); `religion.christianity` (#8E6BBF) gets #ffffff (4.20:1); the `dist.entertainment_complex` medallion glyph is #1b2633 (5.20:1).
38. **Water props (ART-120).** Given an Offshore Platform on an ocean tile at world point (0, 0), its (`unit_wallTower`, `oil`) prop is drawn with its anchor at (0, 16); Fishing Boats' `unit_boat` prop is drawn at (0, 0).
39. **City frame triggers (ART-240).** Given a non-capital city at population 5 (`building_house` with `unit_house`) of a Classical-era major, when `ItemProduced` (`unit.settler`) leaves it at population 4 and the queue plays that event, then its chunk redraws and the tile shows `building_village` with no prop; given a city-state's city, when `WorldEraStarted` (`era.industrial`) is played, the (`unit_tower`, `industrial`) prop appears; after `WallsDestroyed`, the two wall-tower props remain.
40. **Esc and Space (ART-770).** During the AI phase with 5 steps queued, Esc completes them and the game menu does not open; in the player phase with the city screen open and 2 of the human's steps queued, Esc closes the screen and completes the steps; Space typed into the rename field completes nothing.
41. **Roads (ART-260).** Given a tier-2 road tile with no road neighbour and an empty top slot, then a 9 px #b96948 circle under a 6 px #e8875a circle is drawn at the surface point; given a Farm tile with roads to its east and west neighbours, then two stubs run from those shared-edge midpoints 50% of the way toward the surface point, drawn after the farm frame; a hill city's stubs aim at the surface point 10 px above the world point.
42. **Border emblems (ART-280).** Given X's border edges indexed 0 to 7 in ascending `TileIndex`, then direction, with `ownerEmblems` On, then emblems are drawn on edges 0, 3 and 6.
43. **Interface keys (3.6.12).** `ui/capital` resolves to round-star and `order/heal` to health-normal, both single-folder names (Delapouite, Sbed); `action/swap` resolves to back-forth (Lorc), `housing/stopped` to halt (Skoll), `ui/age_golden` to sun-radiations (Lorc), `ui/age_normal` to sun-cloud (Delapouite), and `lens/settler` to old-wagon, the `unit.settler` glyph, which ART-370 allows because 3.6.1 is another subsection; mapping `lens/grid` to honeycomb (already `lens/adjacency`) fails `art:check` with ART-370, although the two keys sit in different tables of 3.6.12; the folder list of scenario 15 is unchanged.
44. **Project jingles (table 3.10).** Given the human's city completes `proj.campus_research_grants` (which then restarts, DIST-610), then `RecordingAudioEngine` records nothing for its `ProjectCompleted`; given the human completes `proj.launch_booster`, then `jingle.project` is recorded; given another civilization completes `proj.launch_booster`, then nothing (its `spaceComponentBuilt` card is info, Sound no).
45. **State tokens (ART-060, UI-940).** Read from `theme.css`, each of `--positive`, `--negative`, `--warning`, `--info`, `--active`, `--done` and `--gold`, and `--info`'s Tritanopia value #CC79A7, has a WCAG contrast ratio of at least 3:1 against `--panel` #2a3a4c (`--negative` #D55E00: 3.00:1); with `--negative` set to #e03c31 (2.69:1) the check fails.
46. **Interface icon assignments (ART-445).** A `techResearched` card shows atom (`yield/science`); a `loyaltyWarning` card (jump `city` Loyalty) shows village (`dist.city_center`); a `unitLost` card (jump tile, class A) shows hazard-sign (`ui/warning`) and a `discovery` card (jump tile, class I) shows info (`ui/info`); a `promotionAvailable` card for a Swordsman shows swordman; the action bar's Pillage button shows burning-embers (`map/pillaged`) and its Fortify button checked-shield (`order/fortify`); with the human's projected age Dark in the Medieval era, the top bar's Era score item shows laurels (`stat/era_score`) and eclipse (`ui/age_dark`), and in the Modern era laurels only; a timeline Heroic age badge shows shining-sword (`ui/age_heroic`); the diplomacy ribbon's city-states button shows envelope (`stat/envoy`).
47. **Audio settings (ART-870).** With `volMusic` 60 and `muteMusic` false the `music` bus gain is 0.36; with `muteMusic` true it is 0; with `volMaster` 80 the `master` gain is 0.64; with no stored settings `volAmbience` reads 60 and Options shows no ambience control (table 3.8 has no `ambience` row).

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
- **Music:** era playlists from `engine-art.md` 3.9 (verified in `pieces.json`); menu, end tracks and their lengths chosen from the same catalogue (Reign, Fanfare for Space, Egmont Overture Finale, News of Sorrow). Era-driven change mirrors Civ VI's evolving themes; the war list follows Civ V and VI war music. Music totals 101:45 (6,105 s x 96 kbps, about 73 MB, ruling F3), committed without Git LFS and streamed per track.
- **Timings:** `ANIM_MS_PER_TILE` and AI 2x from `tech-arch.md` 3.7; the per-step cap, off-screen skipping and the AI budget answer the slog complaint (`player-feedback.md`, ruling B12). Combat, found and swap durations are formulas of their constants (table 3.7), so tuning one constant keeps the table consistent; movement floors per tile so every tile of a glide takes the same time.
- **AI-playback budget (`AI_ANIM_BUDGET_MS` 4,000):** `player-feedback.md` recommendation 1 asks to "resolve AI turns in about a second, with no blocking animation" and rates AI move animations negative ("cut or show only visible moves, fast"); ruling B12 caps AI computation at 2 s. Input is never blocked (ARCH-840) and the first human command completes leftover playback (ART-775), so the budget bounds what a watching player waits, not what the game waits. 4,000 played ms x 200 turns is 13.3 minutes, 11 to 15% of decision 4's 90 to 120 minute game (8,000 ms would be 27 minutes). At AI speed 2, 4,000 ms show about 22 three-tile moves. Combat keeps playing past the budget at 4x, so attacks on the human stay legible. Routine moves (Trader shuttles, automation, standing `goto`) and mass removals (elimination, lost cities) never block (ART-775), because they carry no decision for the player.
- **Settings and notifications:** quick movement, quick combat and AI moves shown are `ui-ux.md`'s (UI-920), made instant rather than filtered so the display state never diverges (ART-765). Only kinds whose `ui-ux.md` table 3.7 Sound flag is set can sound (ART-965), and only those whose Urgent flag is set pulse (ART-820): info kinds come at about 6 toasts per turn (`ui-ux.md` section 12) and their important events already have table 3.10 sounds, so a sound or pulse per info card would bring back the spam that section 1 answers. A popup plays `ui.alert`, Kenney's `question_002.ogg` (CC0), chosen to be distinct from a toast's `ui.notify` bong, because a popup asks for a decision. Table 3.10 gives sounds only to the human's own wonders, religions and wars: a rival's has no event sound, so whether its card sounds is left to table 3.7's Sound column and the player's level for that kind (ruling E11), and a war seen between two AIs (`worldNews`, a log kind) stays silent.
- **State tokens (ART-060):** `ui-ux.md` section 6's requested values (Okabe–Ito vermilion #D55E00 for `--negative`, because the map's #e03c31 is only 2.69:1 on `--panel`; `--warning`, `--info` and its Tritanopia value, `--active`, `--done`) plus the game's existing gain green #35dda4 (HP bars, heal numbers) and gold #f2c14e; ratios computed with `research/_work/spec/art-audio/scripts/tokens.py`.
- **Jingle classes (ART-925):** ranked by rarity and weight: the wonder stinger (a few per game, the player's own achievement) over era and age changes over captures and victory projects over discoveries over great people over the frequent tech and eureka jingles; one at a time answers the sound-spam complaint of section 1. `jingle.project` is limited to victory projects (four per civilization, plus a rebuild for each component lost with its city, VIC-550): the five district projects restart by themselves (DIST-610) and complete every few turns all game, so a class-4 jingle that ducks the music on each would be that spam again.
- **Glyph keys and atlas:** every 3.6.12 interface key (96: the first 16 plus 80 for `ui-ux.md`'s action bar, map controls, lens bar, top bar, ages, diplomacy, banners, card states, outcomes, routes, aura, advisor and lessons) and `order/heal` were checked to exist in exactly one folder of the pinned game-icons tree and in the iconify package (`research/_work/spec/art-audio/scripts/glyphs.py`; output in `data/interface_keys_check.txt`, and for the four age keys, eclipse, sun-cloud, sun-radiations and shining-sword, in `research/_work/followup/scratch/age_keys_check.txt`), and `scripts/count_glyphs.py` confirms no subsection repeats a glyph. Every added glyph is by Delapouite, Lorc, Skoll or Lord Berandas, already credited, so the folder list of scenario 15 does not change. Glyphs were chosen to carry no text (ART-030; `stop-sign` was rejected for housing for that reason). One atlas frame per distinct glyph name (432 names for 458 table keys; rule-derived keys reuse table glyphs) keeps the icons to one page: trimmed at 96 px, with padding and extrusion, the 475 icon frames fill 91% of a 2048² page and a simple shelf packer fits them in one page (78% at 88 px; `scripts/atlas_estimate.py`, rerun with the age keys: `research/_work/followup/scratch/atlas_estimate_96_round2.txt` and `_88_round2.txt`).
- **Licences:** pixi.js 8.23.0's runtime dependencies (`research/_work/engine-art/npm_versions2.txt`) carry ISC and BSD licences, permissive software licences that the asset list did not need; ART-645 admits them and keeps every copyleft and non-commercial licence out.
- **Road and river drawing:** kit buildings are full-tile renders, so a road drawn under them would vanish and a road drawn over them would cross them; stubs that stop halfway read as roads entering a town or field, as in Civ VI. Drawing rivers and roads per tile in the `terrain` layer lets tall sprites in front cover them (ART-130).
- **Contrast:** WCAG relative-luminance ratios computed for every badge fill (`research/_work/spec/art-audio/scripts/contrast.py`); every white-glyph fill other than the Entertainment Complex and the bright religion colours reaches 3:1 (City Center 3.25, Industrial Zone 3.17, Tradition 3.24).

## 12. Tuning notes

- Nightly performance spec: watch `__game.perf.sprites` (≤ 2,400) and frame p95; if exceeded, merge badge rim and fill into one frame first.
- Contact sheet review at the first human checkpoint: remap targets (plains, tundra, marsh, rainforest), `HILL_PLINTH_PX` and prop offsets are the first values to move.
- Playtests: if AI turns feel slow, lower `AI_ANIM_BUDGET_MS` (toward 2,000) before changing `AI_ANIM_SPEED`; if players miss what happened between turns, raise it toward 8,000 first; if combat outcomes are missed, raise `DAMAGE_FLOAT_MS`.
- Audio: if players mute music, try a `volMusic` default of 50 (a `ui-ux.md` table 3.14 change) and `MUSIC_GAP_MS` 6,000; if notification sounds annoy, raise `NOTIFY_SOUND_GAP_MS` first, then ask `ui-ux.md` to clear the Sound flag of the noisiest table 3.7 kinds.
- `art/build-report.json`: the expected total is 3 pages (2 map, 1 icons). The icon page is about 91% full at `GLYPH_RASTER_PX` 96 (section 11), so further glyph keys may overflow it. If the total exceeds 3 (the icons need a second page), lower `GLYPH_RASTER_PX` to 88 (about 78% full) before accepting a fourth page; `ATLAS_MAX_PAGES` (4) is the hard limit that fails `art:check`.
