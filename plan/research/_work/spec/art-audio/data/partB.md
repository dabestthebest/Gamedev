
### 2.11 Animation

- **ART-740** `client/anim` builds the steps of table 3.7 from played events, one builder file per event type in `src/client/anim/steps/` (ARCH Table 3.4). Durations are base milliseconds at speed 1.
- **ART-750** **Speed.** Setting `animSpeed` is 1, 2 or 3 (Normal, Fast, Fastest; default 1). Every duration is `floor(base / (animSpeed x f))`, with `f = AI_ANIM_SPEED` (ARCH constant, 2) for events played during the AI phase and `f = 1` otherwise.
- **ART-760** **Instant and reduced motion.** With `?noanim=1` every step takes 0 ms and no transient effect (damage number, ring, burst) is created. With setting `reduceMotion` (default: the browser's `prefers-reduced-motion: reduce`) moves teleport; lunges, shakes, projectiles, rings, bursts, pulses and slides are skipped; damage and yield numbers appear without moving for `DAMAGE_STATIC_MS`; fades are capped at `REDUCED_FADE_MAX_MS`.
- **ART-770** **Queue.** Steps play one after another in event `seq` order. Each step has a blocking duration (table 3.7) after which the next step starts; its non-blocking remainder (number floats, HP tweens, pulses) keeps playing in the `effects` layer. A step whose tiles are all outside the viewport when it starts takes 0 ms. Esc or Space completes every queued step at once (ARCH-840).
- **ART-780** **Movement.** A unit moving along `path` (n tiles including the start) spends `min(ANIM_MS_PER_TILE, floor(MOVE_STEP_MAX_MS / (n - 1)))` ms per tile, interpolating linearly between surface points (the water and plinth offsets interpolate too). An embarking or disembarking unit changes rim at the tile boundary. During the AI phase only path tiles visible to the human are animated: the badge fades in over `REVEAL_FADE_MS` at the first visible tile and out after the last.
- **ART-790** **Combat.** Melee: the attacker lunges 40% of the way to the defender over `LUNGE_OUT_MS` and returns over `LUNGE_BACK_MS`; impact is at the end of the lunge. Ranged, bombard, city and Encampment strikes: a projectile (`fx/arrow` for Archer, Crossbowman, Quadrireme and city or Encampment strikes before the Renaissance era; `fx/bullet` for Machine Gun; `fx/shot` for every other attacker) flies from the attacker's surface point to the target's over `PROJECTILE_MS`, on an arc of height 25% of the distance for `fx/arrow` and `fx/shot` from units of the Ancient to Medieval eras and straight otherwise; impact is on arrival. At impact: a white flash circle (radius 30 px, `IMPACT_FLASH_MS`), the defender shakes ±`SHAKE_PX` horizontally (3 cycles in `SHAKE_MS`; cities and districts do not shake), damage numbers "-N" in #e03c31 BitmapText rise `DAMAGE_FLOAT_PX` over `DAMAGE_FLOAT_MS` (fading in the last 300 ms) above each side that took damage, and HP bars and city HP tween over `HP_TWEEN_MS`. A killed unit fades and shrinks (alpha 1 to 0, scale 1 to 0.8) over `DEATH_FADE_MS`, starting `DEATH_DELAY_MS` after impact. A melee attacker's advance after a kill is the following `UnitMoved` step.
- **ART-800** **Founding and map changes.** `CityFounded`: a 6 px ring in the owner's primary colour expands from radius 20 to 110 px over `FOUND_RING_MS` while fading out; the city frame fades in over `CITY_FADE_MS`; the new border edges pulse (alpha 0.3 to 1, twice) over `BORDER_PULSE_MS`. Other map steps are in table 3.7.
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
- **ART-970** **Music context**, re-evaluated when a track ends and on every trigger below: on the main menu, setup and loading screens, `menu` (looped); after `GameEnded`, the end track (played once, then silence); otherwise `war` while the human is at war with at least one living major civilization, else the playlist of the human's current era (eras-ages.md). An era change never interrupts a track: the next track comes from the new list. A `WarDeclared` that puts the human at war with a major switches to `war` at once (ART-920 fade); peace never interrupts a war track. Between tracks of a playlist there are `MUSIC_GAP_MS` of silence.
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
| Music | `music/` (git-ignored) | `https://incompetech.com/music/royalty-free/mp3-royaltyfree/<Title>.mp3` | the 30 tracks of table 3.11 | CC-BY-4.0; Kevin MacLeod |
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
| Leader medallion, civilization emblem, city-state type, religion, era | circle | DOM only | owner primary / owner primary / palette primary / religion lens colour (`religion.md` table 3.7) / era colour | owner secondary (6% of diameter) for leader and emblem | owner secondary, palette secondary, #ffffff |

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

