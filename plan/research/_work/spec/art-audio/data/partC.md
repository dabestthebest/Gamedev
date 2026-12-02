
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
| `FOG_UNEXPLORED_COLOUR` | #000000 | colour | fixed | `map.md` table 3.12 |
| `FOG_DIM_ALPHA` | 50 | % | 40 to 60 | `map.md` section 7 |
| `ATLAS_PADDING`, `ATLAS_EXTRUDE` | 2, 1 | px | 2 to 4, 1 to 2 | `engine-art.md` 3.6 |
| `ATLAS_MAX_PAGES` | 4 | 2048² pages | 3 to 4 | ARCH Table 3.16 (96 MB) |
| `MOVE_STEP_MAX_MS` | 1,000 | ms per move step | 600 to 1,500 | design (anti-slog) |
| `LUNGE_OUT_MS`, `LUNGE_BACK_MS` | 150, 150 | ms | 100 to 250 | design |
| `PROJECTILE_MS` | 300 | ms | 200 to 500 | design |
| `IMPACT_FLASH_MS` | 120 | ms | 80 to 200 | design |
| `SHAKE_MS`, `SHAKE_PX` | 180, 6 | ms, px | 120 to 300, 3 to 10 | design |
| `DAMAGE_FLOAT_MS`, `DAMAGE_FLOAT_PX` | 900, 40 | ms, px | 600 to 1,500, 20 to 60 | Civ VI damage numbers |
| `HP_TWEEN_MS` | 300 | ms | 150 to 500 | design |
| `DEATH_DELAY_MS`, `DEATH_FADE_MS` | 150, 400 | ms | 0 to 300, 250 to 600 | design |
| `FOUND_RING_MS`, `CITY_FADE_MS`, `BORDER_PULSE_MS` | 600, 400, 800 | ms | 400 to 1,000 | design |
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
| A city, district, improvement or wonder on hills | Plinth (ART-230); units on it stand 10 px higher |
| Woods with a Lumber Mill; bananas with a Plantation on rainforest | The top slot wins (ART-210); `dirt_lumber` shows trees itself |
| A strategic resource the human cannot see yet | No resource badge (ART-410) |
| A two-tile natural wonder | Both tiles draw their frame; one medallion on the first tile (ART-420) |
| A civilian and a military unit of the same owner share a tile | Civilian small at lower left under the shield (ART-390) |
| More than 5 promotions | 5 pips |
| A placed district or wonder is still being built | Base or plinth only, dashed ring, medallion at 50% (ART-250, ART-255) |
| A pillaged district or improvement | Grey tint and ember mark until repaired (ART-430) |
| A city captured or flipped | Frame, roof-free kit sprite and border colour change when the queue plays the event; ring in the new owner's colour |
| An AI unit moves partly through fog | Only visible tiles animate; fade in and out at the edges (ART-780) |
| The animation queue holds steps when the human acts | Input is never blocked (ARCH-840); the queue keeps playing; Esc or Space completes it |
| The AI phase animates more than `AI_ANIM_BUDGET_MS` | Remaining non-combat steps take 0 ms (ART-810) |
| Sounds requested before the first click or key | Dropped; music starts on the first gesture (ART-860) |
| A sound file fails to decode | Logged to `__game.errors` in debug builds; the sound is silent; the game continues |
| Five AI combats play within one second | Three sounds play, two are dropped (ART-900) |
| Thirteen sounds would overlap | ART-880 voice stealing |
| War declared on the human during an era track | Music fades to the war list within 2 s (ART-970) |
| The human makes peace mid-war-track | The war track finishes; the next comes from the era list |
| The last war ends during the 3 s gap | The next track comes from the era list |
| A music track 404s | Skipped after 1 s; three in a row stop music until the next trigger |
| `?noaudio=1` or headless | `NullAudioEngine`; nothing is fetched |
| A registry ID gains no glyph row | `art:check` fails (ART-350) |
| A glyph name exists in two author folders | `art:check` fails (ART-360) |
| A vendored file changes upstream | SHA-256 mismatch fails `vendor-assets.ts` and `licence:check` L1 |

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
6. **Draw order.** Given tiles (5, 2) and (2, 3), then (5, 2) draws first; given a Woods tile and a Farm on the same row, the column order decides.
7. **Move timing.** Given a 4-tile path at speed 1 outside the AI phase, then the move blocks 360 ms; given a 12-tile path, then 90 ms per tile, 990 ms; given the 4-tile path during the AI phase at speed 3, then `floor(120 / 6) x 3` = 60 ms.
8. **Melee timeline.** Given a melee combat that kills the defender at speed 1, then the sound plays and damage numbers appear at 150 ms, the death fade runs 300 to 700 ms, and the next step starts at 700 ms.
9. **Combat sound.** Given a seen `CombatResolved` with a Crossbowman attacker, then `RecordingAudioEngine` records `sfx.crossbow` at that event's impact cue; given a Renaissance-era city strike, then `sfx.cannon`.
10. **AI cap.** Given five seen combats whose impacts fall at 0, 100, 200, 300 and 400 ms of the AI phase, then three combat sounds are recorded; a sixth at 1,050 ms plays.
11. **Cooldown and voices.** Given two `ui.click` requests 50 ms apart, then one plays; given 12 playing priority-1 sounds and a new priority-2 sound, then the oldest priority-1 sound stops and the new one plays; given 12 priority-3 sounds and a new priority-1 sound, then it is dropped.
12. **Music.** Given the human in the Classical era with a track playing, when `CivEraEntered` (Medieval) arrives, then the track continues and the next track is from `medieval`; when an AI major declares war on the human, then within 2,000 ms a `war` track plays.
13. **Shuffle.** Given `war` with injected random order [Crusade, Five Armies, Heroic Age, Black Vortex] and a refill shuffle starting with Black Vortex, then the second cycle starts with its second track.
14. **Licence check.** Given a `sources.json` entry with licence `CC-BY-NC-4.0`, then `licence:check` fails with `ERROR licence:L2:`; given a file in `vendor/kenney/` with no entry, then `ERROR licence:L1:`.
15. **Credits.** Given the 3.6 tables, then the icon credit names exactly the folders used (Carl Olsen, Caro Asercion, Cathelineau, DarkZaitzev, Delapouite, HeavenlyDog, Lord Berandas, Lorc, Pierre Leducq, Quoting, Sbed, Skoll, Willdabeast as CC BY 3.0; Zeromancer as CC0); replacing `catapult` and `defensive-wall` with Lorc glyphs removes HeavenlyDog.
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
- `art/build-report.json`: keep atlas pages ≤ 3 so a fourth stays free for later content.
