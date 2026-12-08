# WP-165: Mix game audio and music

| Field | Value |
|---|---|
| Milestone | M4 |
| Lane | F |
| Type / size | audio / M |
| Depends on | [WP-160](WP-160-connect-civilopedia-and-settings.md), [WP-164](WP-164-vendor-and-ship-sound-and-music.md) |
| Unblocks | [WP-195](WP-195-measure-performance-and-release-budgets.md), [WP-196](WP-196-review-screenshot-coverage-and-update-baselines.md) |
| Human checkpoint | PT-4 |
| Owned rules | `ART-850..ART-925` |

## Scope and deliverables

Verify mute and volume persistence, audio-event routing, overlapping cue limits, fade and post-gesture startup before AR-2.

- **Owns in the game repo:** `src/client/audio/**`, `tests/unit/client/audio/**`, `tests/acceptance/wp-165-mix-game-audio-and-music.test.ts`, `docs/progress/log/WP-165.md`.
- **Reads first:** [AGENTS.md](../../AGENTS.md), [docs/progress/STATUS.md](../progress/STATUS.md), [../decisions.md](../../../decisions.md), [../canonical-rulings.md](../../../canonical-rulings.md), [docs/architecture.md](../architecture.md), [docs/design/art-audio.md](../design/art-audio.md).
- **Parallel-safe only if:** the other package is ready, is in another lane, has disjoint paths, and is not editing a contract at the same time.
- **Out of scope:** other packages’ rules or paths, protected changes without approval, and behaviour not yet scheduled. Use the existing contracts rather than inventing transitional APIs.

## Spec, data and interfaces

### 2.12 Audio engine

Canonical input: [art-audio.md](../design/art-audio.md#212-audio-engine).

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

Use the linked source sections for continued rules, constants, tables, exact signatures and fixtures. Architecture Tables 3.1b and 3.6–3.11 govern exported selectors, state, commands, events and round order. For a content package, transcribe the applicable data rows and IDs as written; do not infer or tune missing values.

## Acceptance checks

1. **WP-165-AC1 — Package outcome.** Verify mute and volume persistence, audio-event routing, overlapping cue limits, fade and post-gesture startup before AR-2.
2. **WP-165-AC2 — `ART-850`, `ART-860`, `ART-870`, `ART-880`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Audio settings (ART-870). With `volMusic` 60 and `muteMusic` false the `music` bus gain is 0.36; with `muteMusic` true it is 0; with `volMaster` 80 the `master` gain is 0.64; with no stored settings `volAmbience` reads 60 and Options shows no ambience control (table 3.8 has no `ambience` row).
3. **WP-165-AC3 — `ART-890`, `ART-895`, `ART-900`, `ART-910`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: Pan and off-screen gain (ART-890). With a canvas 1,280 CSS px wide, a sound on a tile at screen x 1,280 pans 0.5, at x 320 pans -0.25 and at x 640 pans 0; a tile whose locator returns `inViewport: false` plays at 50% of its gain; `ui.click` plays centred at full gain.
4. **WP-165-AC4 — `ART-920`, `ART-925`.** Run the linked sections’ checks for these rules. Design fixture to include where applicable: One jingle (ART-925). Given one delivery holding the human's `TechResearched` and then `CivEraEntered`, then `RecordingAudioEngine` records only `jingle.era`; given `jingle.era` playing when a later delivery requests `jingle.tech`, then `jingle.tech` is dropped; given `jingle.tech` playing when the queue emits the start cue of the human's `WonderCompleted`, then `jingle.tech` stops and `stinger.wonder` is recorded.
5. **WP-165-AC5.** Run the package checks twice on the same fixture or input; outputs must agree.
6. **WP-165-AC6.** Exercise one documented invalid input or edge case; reject or handle it as specified without a partial write.

## Verification and handoff

- Run `npm run test:acceptance -- -t WP-165` and, when its browser fixture is available, `npm run e2e -- --grep WP-165`; attach screenshots where visual behaviour changes.
- Run the available milestone checks, then `npm run check:fast` and `npm run check` once the scripts’ owning packages have landed. Do not fake unavailable gates; report them and use the milestone verification scope.
- Map all criteria to acceptance test titles, follow [review and merge rules](../../REVIEW.md), and record outcomes and deviations in `docs/progress/log/WP-165.md`. Record the supplied interfaces and fixture seeds for the packages this unblocks.
- M budget: at most three human-hours, 600 non-generated implementation lines and 15 criteria. Restart at most once; if the package will not fit, or a contract or checkpoint needs approval, stop with `NEEDS HUMAN: <reason>`.
